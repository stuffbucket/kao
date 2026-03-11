package server

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"log"
	"mime"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"time"

	"github.com/alecthomas/chroma/v2"
	chromahtml "github.com/alecthomas/chroma/v2/formatters/html"
	"github.com/alecthomas/chroma/v2/lexers"
	"github.com/alecthomas/chroma/v2/styles"
	"github.com/gorilla/websocket"
	"github.com/yuin/goldmark"
	highlighting "github.com/yuin/goldmark-highlighting/v2"
	"github.com/yuin/goldmark/extension"
	"github.com/yuin/goldmark/renderer/html"

	"github.com/stuffbucket/kao/internal/config"
	"github.com/stuffbucket/kao/internal/kaomoji"
	"github.com/stuffbucket/kao/internal/projects"
	"github.com/stuffbucket/kao/internal/terminal"
)

var md = goldmark.New(
	goldmark.WithExtensions(
		extension.GFM,
		highlighting.NewHighlighting(
			highlighting.WithStyle("github"),
		),
	),
	goldmark.WithRendererOptions(
		html.WithUnsafe(), // allow raw HTML in markdown
	),
)

var wsUpgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		// Only allow connections from localhost.
		host := r.Host
		if h, _, err := net.SplitHostPort(host); err == nil {
			host = h
		}
		return host == "127.0.0.1" || host == "localhost" || host == "::1"
	},
}

// TermMgr is the shared terminal session manager.
var TermMgr = terminal.NewManager()

// NewMux creates the HTTP handler with all routes. Exported for testing.
func NewMux(webFS fs.FS) *http.ServeMux {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/projects", func(w http.ResponseWriter, r *http.Request) {
		cfg := config.Get()
		collections := cfg.AllCollections()
		p := projects.Scan(collections)
		writeJSON(w, map[string]any{
			"collections": collections,
			"locations":   cfg.Locations,
			"starred":     cfg.Starred,
			"projects":    p,
		})
	})

	mux.HandleFunc("GET /api/config", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, map[string]any{"configPath": config.Path(), "config": config.Get()})
	})

	mux.HandleFunc("PUT /api/config", func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB
		var body struct {
			Port      *int              `json:"port"`
			Locations []config.Location `json:"locations"`
			Starred   []string          `json:"starred"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		cfg := config.Get()
		if body.Port != nil {
			cfg.Port = *body.Port
		}
		if body.Locations != nil {
			cfg.Locations = body.Locations
		}
		if body.Starred != nil {
			cfg.Starred = body.Starred
		}
		if err := config.Save(cfg); err != nil {
			http.Error(w, "failed to save config", http.StatusInternalServerError)
			return
		}
		writeJSON(w, map[string]any{"configPath": config.Path(), "config": config.Get()})
	})

	mux.HandleFunc("PUT /api/star", func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB
		var body struct {
			Path string `json:"path"`
			Star bool   `json:"star"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Path == "" {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		cfg := config.Get()
		starred := make(map[string]bool, len(cfg.Starred))
		for _, s := range cfg.Starred {
			starred[s] = true
		}
		if body.Star {
			starred[body.Path] = true
		} else {
			delete(starred, body.Path)
		}
		cfg.Starred = make([]string, 0, len(starred))
		for s := range starred {
			cfg.Starred = append(cfg.Starred, s)
		}
		sort.Strings(cfg.Starred)
		if err := config.Save(cfg); err != nil {
			http.Error(w, "failed to save", http.StatusInternalServerError)
			return
		}
		writeJSON(w, map[string]any{"starred": cfg.Starred})
	})

	mux.HandleFunc("POST /api/accounts/discover", func(w http.ResponseWriter, r *http.Request) {
		cfg := config.Get()
		p := projects.Scan(cfg.AllCollections())

		seen := map[string]bool{}
		var accounts []config.Account

		// Add existing saved accounts
		for _, a := range cfg.Accounts {
			key := a.Email + "|" + a.Host + "|" + a.User
			if !seen[key] {
				seen[key] = true
				accounts = append(accounts, a)
			}
		}

		// Extract accounts from git repos
		for _, proj := range p {
			if proj.Git == nil {
				continue
			}
			gi := proj.Git
			if gi.Email != "" {
				key := gi.Email + "||"
				if !seen[key] {
					seen[key] = true
					accounts = append(accounts, config.Account{
						Name:   gi.User,
						Email:  gi.Email,
						Source: "git-config",
					})
				}
			}
			for _, remote := range gi.Remotes {
				host, user, _ := parseRemoteURL(remote.URL)
				if host != "" && user != "" {
					key := "|" + host + "|" + user
					if !seen[key] {
						seen[key] = true
						accounts = append(accounts, config.Account{
							Name:   user,
							Host:   host,
							User:   user,
							Source: "git-remote",
						})
					}
				}
			}
		}

		// Try gh auth status --active with JSON output for structured parsing.
		ghOut, err := exec.Command("gh", "auth", "status", "--active", "--json", "user,host").CombinedOutput()
		if err == nil {
			var ghStatus struct {
				User string `json:"user"`
				Host string `json:"host"`
			}
			if json.Unmarshal(ghOut, &ghStatus) == nil && ghStatus.Host != "" && ghStatus.User != "" {
				key := "|" + ghStatus.Host + "|" + ghStatus.User
				if !seen[key] {
					seen[key] = true
					accounts = append(accounts, config.Account{
						Name:   ghStatus.User,
						Host:   ghStatus.Host,
						User:   ghStatus.User,
						Source: "gh-cli",
					})
				}
			}
		}

		cfg.Accounts = accounts
		_ = config.Save(cfg)
		writeJSON(w, map[string]any{"accounts": accounts})
	})

	mux.HandleFunc("GET /api/projects/tree", func(w http.ResponseWriter, r *http.Request) {
		reqPath := r.URL.Query().Get("path")
		if reqPath == "" {
			http.Error(w, "path required", http.StatusBadRequest)
			return
		}
		cfg := config.Get()
		if !isPathAllowed(reqPath, cfg.AllCollections()) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		entries, err := os.ReadDir(reqPath)
		if err != nil {
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		type entry struct {
			Name  string `json:"name"`
			IsDir bool   `json:"isDir"`
			Size  int64  `json:"size,omitempty"`
		}
		var result []entry
		for _, e := range entries {
			info, err := e.Info()
			if err != nil {
				continue
			}
			ent := entry{Name: e.Name(), IsDir: e.IsDir()}
			if !e.IsDir() {
				ent.Size = info.Size()
			}
			result = append(result, ent)
		}
		sort.Slice(result, func(i, j int) bool {
			if result[i].IsDir != result[j].IsDir {
				return result[i].IsDir
			}
			return result[i].Name < result[j].Name
		})
		writeJSON(w, map[string]any{"path": reqPath, "entries": result})
	})

	mux.HandleFunc("GET /api/projects/readme", func(w http.ResponseWriter, r *http.Request) {
		reqPath := r.URL.Query().Get("path")
		if reqPath == "" {
			http.Error(w, "path required", http.StatusBadRequest)
			return
		}
		cfg := config.Get()
		if !isPathAllowed(reqPath, cfg.AllCollections()) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		for _, name := range []string{"README.md", "README", "readme.md", "README.txt"} {
			full := filepath.Join(reqPath, name)
			info, err := os.Stat(full)
			if err != nil || info.Size() > 128*1024 {
				continue
			}
			data, err := os.ReadFile(full)
			if err == nil {
				result := map[string]any{"found": true, "name": name, "content": string(data)}
				// Render markdown for .md files
				if strings.HasSuffix(strings.ToLower(name), ".md") {
					var buf bytes.Buffer
					if err := md.Convert(data, &buf); err == nil {
						result["html"] = buf.String()
					}
				}
				writeJSON(w, result)
				return
			}
		}
		writeJSON(w, map[string]any{"found": false})
	})

	// Serve file content with optional syntax highlighting
	mux.HandleFunc("GET /api/projects/file", func(w http.ResponseWriter, r *http.Request) {
		reqPath := r.URL.Query().Get("path")
		if reqPath == "" {
			http.Error(w, "path required", http.StatusBadRequest)
			return
		}
		cfg := config.Get()
		if !isPathAllowed(reqPath, cfg.AllCollections()) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		info, err := os.Stat(reqPath)
		if err != nil || info.IsDir() {
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		if info.Size() > 512*1024 { // 512KB limit
			writeJSON(w, map[string]any{"truncated": true, "content": "", "html": ""})
			return
		}
		data, err := os.ReadFile(reqPath)
		if err != nil {
			http.Error(w, "read error", http.StatusInternalServerError)
			return
		}
		content := string(data)
		result := map[string]any{"content": content, "html": ""}

		// Syntax highlight using Chroma
		lexer := lexers.Match(filepath.Base(reqPath))
		if lexer == nil {
			lexer = lexers.Fallback
		}
		lexer = chroma.Coalesce(lexer)
		style := styles.Get("github")
		formatter := chromahtml.New(
			chromahtml.WithClasses(true),
			chromahtml.WithLineNumbers(true),
			chromahtml.TabWidth(4),
		)
		iterator, err := lexer.Tokenise(nil, content)
		if err == nil {
			var buf bytes.Buffer
			if err := formatter.Format(&buf, style, iterator); err == nil {
				result["html"] = buf.String()
			}
		}
		result["language"] = lexer.Config().Name

		writeJSON(w, result)
	})

	// Serve images from project directories for README rendering
	mux.HandleFunc("GET /api/projects/image", func(w http.ResponseWriter, r *http.Request) {
		projPath := r.URL.Query().Get("project")
		imgPath := r.URL.Query().Get("path")
		if projPath == "" || imgPath == "" {
			http.Error(w, "project and path required", http.StatusBadRequest)
			return
		}
		cfg := config.Get()
		if !isPathAllowed(projPath, cfg.AllCollections()) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		// Resolve and validate the image path is within the project
		full := filepath.Join(projPath, filepath.FromSlash(imgPath))
		full = filepath.Clean(full)
		if !strings.HasPrefix(full, filepath.Clean(projPath)+string(filepath.Separator)) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		ct := mime.TypeByExtension(filepath.Ext(full))
		if ct == "" || !strings.HasPrefix(ct, "image/") {
			http.Error(w, "not an image", http.StatusBadRequest)
			return
		}

		// Try local file first
		if _, err := os.Stat(full); err == nil {
			http.ServeFile(w, r, full)
			return
		}

		// Try cached remote image
		cacheKey := cacheKeyFor(projPath, imgPath)
		cachePath := filepath.Join(imageCacheDir(), cacheKey+filepath.Ext(imgPath))
		if data, err := os.ReadFile(cachePath); err == nil {
			w.Header().Set("Content-Type", ct)
			w.Write(data)
			return
		}

		// Fetch from remote if project has a git remote
		gi := projects.ReadGitInfo(projPath)
		if gi == nil || len(gi.Remotes) == 0 {
			http.NotFound(w, r)
			return
		}
		branch := gi.Branch
		if branch == "" {
			branch = "main"
		}
		rawURL := buildRawImageURL(gi.Remotes[0].URL, branch, imgPath)
		if rawURL == "" {
			http.NotFound(w, r)
			return
		}
		data, err := fetchRemoteImage(rawURL)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		// Cache for next time
		_ = os.MkdirAll(filepath.Dir(cachePath), 0o755)
		_ = os.WriteFile(cachePath, data, 0o644)

		w.Header().Set("Content-Type", ct)
		w.Write(data)
	})

	mux.HandleFunc("GET /api/projects/git", func(w http.ResponseWriter, r *http.Request) {
		reqPath := r.URL.Query().Get("path")
		if reqPath == "" {
			http.Error(w, "path required", http.StatusBadRequest)
			return
		}
		cfg := config.Get()
		if !isPathAllowed(reqPath, cfg.AllCollections()) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		writeJSON(w, projects.ReadGitStatus(reqPath))
	})

	mux.HandleFunc("POST /api/projects/git/init", func(w http.ResponseWriter, r *http.Request) {
		reqPath := r.URL.Query().Get("path")
		if reqPath == "" {
			http.Error(w, "path required", http.StatusBadRequest)
			return
		}
		cfg := config.Get()
		if !isPathAllowed(reqPath, cfg.AllCollections()) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		if fi, err := os.Stat(reqPath); err != nil || !fi.IsDir() {
			http.Error(w, "not a directory", http.StatusBadRequest)
			return
		}
		if err := projects.InitGit(reqPath); err != nil {
			http.Error(w, "git init failed: "+err.Error(), http.StatusInternalServerError)
			return
		}
		writeJSON(w, projects.ReadGitStatus(reqPath))
	})

	mux.HandleFunc("GET /api/kaomoji", func(w http.ResponseWriter, r *http.Request) {
		mood := r.URL.Query().Get("mood")
		if mood != "" {
			for _, m := range kaomoji.AllMoods() {
				if strings.EqualFold(m.String(), mood) {
					writeJSON(w, map[string]any{"face": kaomoji.ForMood(m), "mood": m.String()})
					return
				}
			}
			http.Error(w, "unknown mood", http.StatusBadRequest)
			return
		}
		writeJSON(w, map[string]any{"face": kaomoji.Random()})
	})

	mux.HandleFunc("GET /api/kaomoji/all", func(w http.ResponseWriter, r *http.Request) {
		faces := make([]map[string]string, len(kaomoji.Canon))
		for i, f := range kaomoji.Canon {
			faces[i] = map[string]string{
				"mood":     f.Mood.String(),
				"primary":  f.Primary,
				"fallback": f.Fallback,
			}
		}
		writeJSON(w, map[string]any{"faces": faces})
	})

	// WebSocket terminal endpoint.
	mux.HandleFunc("GET /api/terminal", func(w http.ResponseWriter, r *http.Request) {
		dir := r.URL.Query().Get("dir")
		if dir == "" {
			http.Error(w, "missing dir param", http.StatusBadRequest)
			return
		}
		cfg := config.Get()
		if !isPathAllowed(dir, cfg.AllCollections()) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		if fi, err := os.Stat(dir); err != nil || !fi.IsDir() {
			http.Error(w, "not a directory", http.StatusBadRequest)
			return
		}

		conn, err := wsUpgrader.Upgrade(w, r, nil)
		if err != nil {
			log.Printf("WebSocket upgrade failed: %v", err)
			return
		}

		sess, err := TermMgr.Get(dir)
		if err != nil {
			log.Printf("Terminal session failed for %s: %v", dir, err)
			_ = conn.WriteMessage(websocket.TextMessage, []byte("Failed to start terminal: "+err.Error()))
			_ = conn.Close()
			return
		}

		done := make(chan struct{}, 2)

		// PTY → WebSocket
		go func() {
			buf := make([]byte, 4096)
			for {
				n, err := sess.Read(buf)
				if n > 0 {
					if werr := conn.WriteMessage(websocket.BinaryMessage, buf[:n]); werr != nil {
						break
					}
				}
				if err != nil {
					break
				}
			}
			done <- struct{}{}
		}()

		// WebSocket → PTY
		go func() {
			for {
				msgType, msg, err := conn.ReadMessage()
				if err != nil {
					break
				}
				// Resize control: 0x01 prefix + JSON payload (sent as binary or text)
				if len(msg) > 0 && msg[0] == 0x01 {
					var size struct {
						Cols uint16 `json:"cols"`
						Rows uint16 `json:"rows"`
					}
					if json.Unmarshal(msg[1:], &size) == nil && size.Cols > 0 && size.Rows > 0 {
						_ = sess.Resize(size.Rows, size.Cols)
					}
					continue
				}
				if msgType == websocket.TextMessage || msgType == websocket.BinaryMessage {
					_, _ = sess.Write(msg)
				}
			}
			done <- struct{}{}
		}()

		// Wait for either direction to end.
		select {
		case <-done:
		case <-sess.Done():
		}
		_ = conn.Close()
	})

	mux.HandleFunc("POST /api/open", func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
		var body struct {
			Path   string `json:"path"`
			Target string `json:"target"` // "finder" (default), "editor", "terminal"
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Path == "" {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		cfg := config.Get()
		if !isPathAllowed(body.Path, cfg.AllCollections()) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		// Validate the path exists and is a directory before shelling out
		if fi, err := os.Stat(body.Path); err != nil || !fi.IsDir() {
			http.Error(w, "not a directory", http.StatusBadRequest)
			return
		}
		var cmd *exec.Cmd
		switch body.Target {
		case "editor":
			cmd = exec.Command("code", body.Path)
		case "terminal":
			switch runtime.GOOS {
			case "darwin":
				cmd = exec.Command("open", "-a", "Terminal", body.Path)
			case "linux":
				type termDef struct {
					bin  string
					args []string
				}
				terms := []termDef{
					{"gnome-terminal", []string{"--working-directory=" + body.Path}},
					{"konsole", []string{"--workdir", body.Path}},
					{"xfce4-terminal", []string{"--default-working-directory", body.Path}},
				}
				for _, t := range terms {
					if _, err := exec.LookPath(t.bin); err == nil {
						cmd = exec.Command(t.bin, t.args...)
						break
					}
				}
				if cmd == nil {
					http.Error(w, "no supported terminal emulator found", http.StatusInternalServerError)
					return
				}
			default:
				cmd = exec.Command("cmd", "/c", "start", "cmd", "/k", "cd", "/d", body.Path)
			}
		default: // "finder" or empty
			switch runtime.GOOS {
			case "darwin":
				cmd = exec.Command("open", body.Path)
			case "linux":
				cmd = exec.Command("xdg-open", body.Path)
			default:
				cmd = exec.Command("explorer", body.Path)
			}
		}
		if err := cmd.Start(); err != nil {
			http.Error(w, "failed to open", http.StatusInternalServerError)
			return
		}
		writeJSON(w, map[string]any{"ok": true})
	})

	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path
		if path == "/" {
			path = "/index.html"
		}
		path = strings.TrimPrefix(path, "/")

		data, err := fs.ReadFile(webFS, path)
		if err != nil {
			http.NotFound(w, r)
			return
		}

		ct := mime.TypeByExtension(filepath.Ext(path))
		if ct == "" {
			ct = "application/octet-stream"
		}
		w.Header().Set("Content-Type", ct)
		w.Write(data)
	})

	return mux
}

// Start launches the HTTP server. webFS is the embedded web/public filesystem.
func Start(webFS fs.FS, ready chan<- string) {
	mux := NewMux(webFS)

	cfg := config.Get()
	addr := fmt.Sprintf("127.0.0.1:%d", cfg.Port)

	ln, err := net.Listen("tcp", addr)
	if err != nil {
		log.Printf("Port %d in use, trying next available...", cfg.Port)
		ln, err = net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			log.Fatalf("Failed to start server: %v", err)
		}
	}

	actual := ln.Addr().String()
	log.Printf("Kao server listening on http://%s", actual)

	if ready != nil {
		ready <- actual
	}

	if err := http.Serve(ln, mux); err != nil {
		log.Fatalf("Server error: %v", err)
	}
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}

func imageCacheDir() string {
	dir, err := os.UserCacheDir()
	if err != nil {
		dir = os.TempDir()
	}
	return filepath.Join(dir, "kao", "images")
}

func cacheKeyFor(project, imgPath string) string {
	h := sha256.Sum256([]byte(project + "\x00" + imgPath))
	return hex.EncodeToString(h[:16])
}

// buildRawImageURL converts a git remote URL to a raw content URL for fetching images.
// Supports github.com, gitlab.com, and bitbucket.org.
func buildRawImageURL(remoteURL, branch, path string) string {
	host, user, repo := parseRemoteURL(remoteURL)
	if host == "" || user == "" || repo == "" {
		return ""
	}

	path = strings.TrimPrefix(path, "/")
	eu := url.PathEscape(user)
	er := url.PathEscape(repo)
	eb := url.PathEscape(branch)
	parts := strings.Split(path, "/")
	for i, s := range parts {
		parts[i] = url.PathEscape(s)
	}
	ep := strings.Join(parts, "/")

	switch {
	case strings.Contains(host, "github.com"):
		return fmt.Sprintf("https://raw.githubusercontent.com/%s/%s/%s/%s", eu, er, eb, ep)
	case strings.Contains(host, "gitlab.com"):
		return fmt.Sprintf("https://gitlab.com/%s/%s/-/raw/%s/%s", eu, er, eb, ep)
	case strings.Contains(host, "bitbucket.org"):
		return fmt.Sprintf("https://bitbucket.org/%s/%s/raw/%s/%s", eu, er, eb, ep)
	default:
		return ""
	}
}

var remoteImageClient = &http.Client{
	Timeout: 10 * time.Second,
	CheckRedirect: func(_ *http.Request, via []*http.Request) error {
		if len(via) >= 5 {
			return fmt.Errorf("stopped after 5 redirects")
		}
		return nil
	},
}

const maxRemoteImageSize = 10 << 20 // 10 MB

func fetchRemoteImage(url string) ([]byte, error) {
	resp, err := remoteImageClient.Get(url)
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("status %d", resp.StatusCode)
	}
	ct := resp.Header.Get("Content-Type")
	if !strings.HasPrefix(ct, "image/") {
		return nil, fmt.Errorf("not an image: %s", ct)
	}
	return io.ReadAll(io.LimitReader(resp.Body, maxRemoteImageSize))
}

func isPathAllowed(p string, collections []string) bool {
	clean := filepath.Clean(p)
	for _, col := range collections {
		colClean := filepath.Clean(col)
		if clean == colClean || strings.HasPrefix(clean, colClean+string(filepath.Separator)) {
			return true
		}
	}
	return false
}

// parseRemoteURL extracts host, user/org, and repo from a git remote URL.
// Supports SSH (git@github.com:user/repo.git) and HTTPS (https://github.com/user/repo.git).
func parseRemoteURL(raw string) (host, user, repo string) {
	// SSH: git@github.com:user/repo.git
	if strings.Contains(raw, "@") && strings.Contains(raw, ":") {
		at := strings.Index(raw, "@")
		colon := strings.Index(raw[at:], ":") + at
		host = raw[at+1 : colon]
		path := raw[colon+1:]
		path = strings.TrimSuffix(path, ".git")
		if idx := strings.Index(path, "/"); idx >= 0 {
			user = path[:idx]
			repo = path[idx+1:]
		}
		return
	}
	// HTTPS: https://github.com/user/repo.git
	raw = strings.TrimPrefix(raw, "https://")
	raw = strings.TrimPrefix(raw, "http://")
	parts := strings.SplitN(raw, "/", 4)
	if len(parts) >= 2 {
		host = parts[0]
		user = parts[1]
	}
	if len(parts) >= 3 {
		repo = strings.TrimSuffix(parts[2], ".git")
	}
	return
}
