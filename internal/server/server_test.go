package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/stuffbucket/kao/internal/config"
)

func newTestServer(t *testing.T) *httptest.Server {
	t.Helper()
	tmp := t.TempDir()
	config.TestSetPath(tmp + "/config.json")
	config.Load()

	webFS := fstest.MapFS{
		"index.html":  {Data: []byte("<html>kao</html>")},
		"styles.css":  {Data: []byte("body{}")},
		"favicon.ico": {Data: []byte("icon")},
	}
	return httptest.NewServer(NewMux(webFS))
}

func TestAPIKaomojiRandom(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/kaomoji")
	if err != nil {
		t.Fatalf("GET /api/kaomoji: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var body map[string]any
	json.NewDecoder(resp.Body).Decode(&body)
	if _, ok := body["face"]; !ok {
		t.Error("response missing face key")
	}
}

func TestAPIKaomojiByMood(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/kaomoji?mood=delight")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var body map[string]any
	json.NewDecoder(resp.Body).Decode(&body)
	if body["mood"] != "Delight" {
		t.Errorf("mood = %v, want Delight", body["mood"])
	}
}

func TestAPIKaomojiUnknownMood(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/kaomoji?mood=nonexistent")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 400 {
		t.Errorf("status = %d, want 400", resp.StatusCode)
	}
}

func TestAPIKaomojiAll(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/kaomoji/all")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	var body struct {
		Faces []map[string]string `json:"faces"`
	}
	json.NewDecoder(resp.Body).Decode(&body)
	if len(body.Faces) != 12 {
		t.Errorf("faces count = %d, want 12", len(body.Faces))
	}
}

func TestAPIConfig(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/config")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var body map[string]any
	json.NewDecoder(resp.Body).Decode(&body)
	if _, ok := body["config"]; !ok {
		t.Error("response missing config key")
	}
}

func TestAPIPutConfig(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	payload := `{"port": 5555, "locations": [{"id":"local","displayName":"Test","type":"local","collections":["/tmp/test"]}]}`
	req, _ := http.NewRequest("PUT", srv.URL+"/api/config", strings.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	cfg := config.Get()
	if cfg.Port != 5555 {
		t.Errorf("config port = %d, want 5555", cfg.Port)
	}
}

func TestAPIStar(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	payload := `{"path": "/tmp/myproject", "star": true}`
	req, _ := http.NewRequest("PUT", srv.URL+"/api/star", strings.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	cfg := config.Get()
	found := false
	for _, s := range cfg.Starred {
		if s == "/tmp/myproject" {
			found = true
		}
	}
	if !found {
		t.Error("expected /tmp/myproject in starred")
	}

	// Unstar
	payload = `{"path": "/tmp/myproject", "star": false}`
	req, _ = http.NewRequest("PUT", srv.URL+"/api/star", strings.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	resp2, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp2.Body.Close()
	cfg = config.Get()
	for _, s := range cfg.Starred {
		if s == "/tmp/myproject" {
			t.Error("expected /tmp/myproject removed from starred")
		}
	}
}

func TestAPIPutConfigBadJSON(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	req, _ := http.NewRequest("PUT", srv.URL+"/api/config", strings.NewReader("{bad}"))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 400 {
		t.Errorf("status = %d, want 400", resp.StatusCode)
	}
}

func TestAPIProjects(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/projects")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var body map[string]any
	json.NewDecoder(resp.Body).Decode(&body)
	if _, ok := body["projects"]; !ok {
		t.Error("response missing projects key")
	}
}

func TestStaticFileServing(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("GET / status = %d, want 200", resp.StatusCode)
	}
	ct := resp.Header.Get("Content-Type")
	if !strings.Contains(ct, "text/html") {
		t.Errorf("Content-Type = %q, want text/html", ct)
	}
}

func TestStaticFile404(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/nonexistent.txt")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 404 {
		t.Errorf("status = %d, want 404", resp.StatusCode)
	}
}

func TestWriteJSONContentType(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/kaomoji")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	ct := resp.Header.Get("Content-Type")
	if !strings.Contains(ct, "application/json") {
		t.Errorf("Content-Type = %q, want application/json", ct)
	}
}

func TestParseRemoteURL(t *testing.T) {
	tests := []struct {
		raw      string
		wantHost string
		wantUser string
		wantRepo string
	}{
		{"git@github.com:user/repo.git", "github.com", "user", "repo"},
		{"git@github.com:org/repo", "github.com", "org", "repo"},
		{"git@gitlab.com:team/project.git", "gitlab.com", "team", "project"},
		{"https://github.com/user/repo.git", "github.com", "user", "repo"},
		{"https://github.com/org/repo", "github.com", "org", "repo"},
		{"http://gitlab.com/team/project.git", "gitlab.com", "team", "project"},
		{"https://github.com/user", "github.com", "user", ""},
		{"", "", "", ""},
	}
	for _, tt := range tests {
		host, user, repo := parseRemoteURL(tt.raw)
		if host != tt.wantHost || user != tt.wantUser || repo != tt.wantRepo {
			t.Errorf("parseRemoteURL(%q) = (%q, %q, %q), want (%q, %q, %q)",
				tt.raw, host, user, repo, tt.wantHost, tt.wantUser, tt.wantRepo)
		}
	}
}

func TestIsPathAllowed(t *testing.T) {
	cols := []string{"/home/user/projects", "/opt/code"}

	tests := []struct {
		path string
		want bool
	}{
		{"/home/user/projects/foo", true},
		{"/home/user/projects", true},
		{"/opt/code/bar/baz", true},
		{"/opt/code", true},
		{"/home/user", false},
		{"/etc/passwd", false},
		{"/home/user/projectsevil", false}, // prefix attack
		{"", false},
	}
	for _, tt := range tests {
		got := isPathAllowed(tt.path, cols)
		if got != tt.want {
			t.Errorf("isPathAllowed(%q) = %v, want %v", tt.path, got, tt.want)
		}
	}
}

func TestAPIProjectsTree(t *testing.T) {
	// Create a temp project directory with files
	root := t.TempDir()
	projDir := filepath.Join(root, "myproj")
	os.MkdirAll(filepath.Join(projDir, "src"), 0o755)
	os.WriteFile(filepath.Join(projDir, "main.go"), []byte("package main"), 0o644)
	os.WriteFile(filepath.Join(projDir, "src", "lib.go"), []byte("package src"), 0o644)

	tmp := t.TempDir()
	config.TestSetPath(filepath.Join(tmp, "config.json"))
	cfg := config.Config{
		Port:      3945,
		Locations: []config.Location{{ID: "local", DisplayName: "Test", Type: "local", Collections: []string{root}}},
	}
	config.Save(cfg)

	webFS := fstest.MapFS{"index.html": {Data: []byte("<html></html>")}}
	srv := httptest.NewServer(NewMux(webFS))
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/projects/tree?path=" + projDir)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var body struct {
		Path    string `json:"path"`
		Entries []struct {
			Name  string `json:"name"`
			IsDir bool   `json:"isDir"`
		} `json:"entries"`
	}
	json.NewDecoder(resp.Body).Decode(&body)
	if len(body.Entries) != 2 {
		t.Fatalf("entries = %d, want 2 (src dir + main.go)", len(body.Entries))
	}
	// Dirs sort before files
	if !body.Entries[0].IsDir || body.Entries[0].Name != "src" {
		t.Errorf("first entry: %+v, want src dir", body.Entries[0])
	}
}

func TestAPIProjectsTreeForbidden(t *testing.T) {
	tmp := t.TempDir()
	config.TestSetPath(filepath.Join(tmp, "config.json"))
	cfg := config.Config{
		Port:      3945,
		Locations: []config.Location{{ID: "local", DisplayName: "Test", Type: "local", Collections: []string{"/opt/allowed"}}},
	}
	config.Save(cfg)

	webFS := fstest.MapFS{"index.html": {Data: []byte("<html></html>")}}
	srv := httptest.NewServer(NewMux(webFS))
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/projects/tree?path=/etc")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 403 {
		t.Errorf("status = %d, want 403 for forbidden path", resp.StatusCode)
	}
}

func TestAPIProjectsReadme(t *testing.T) {
	root := t.TempDir()
	projDir := filepath.Join(root, "myproj")
	os.MkdirAll(projDir, 0o755)
	os.WriteFile(filepath.Join(projDir, "README.md"), []byte("# Hello\n\nWorld"), 0o644)

	tmp := t.TempDir()
	config.TestSetPath(filepath.Join(tmp, "config.json"))
	cfg := config.Config{
		Port:      3945,
		Locations: []config.Location{{ID: "local", DisplayName: "Test", Type: "local", Collections: []string{root}}},
	}
	config.Save(cfg)

	webFS := fstest.MapFS{"index.html": {Data: []byte("<html></html>")}}
	srv := httptest.NewServer(NewMux(webFS))
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/projects/readme?path=" + projDir)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var body map[string]any
	json.NewDecoder(resp.Body).Decode(&body)
	if body["found"] != true {
		t.Error("expected found=true")
	}
	htmlStr, _ := body["html"].(string)
	if !strings.Contains(htmlStr, "<h1>Hello</h1>") {
		t.Errorf("html = %q, want to contain <h1>Hello</h1>", htmlStr)
	}
}

func TestAPIProjectsImagePathTraversal(t *testing.T) {
	root := t.TempDir()
	projDir := filepath.Join(root, "myproj")
	os.MkdirAll(projDir, 0o755)
	os.WriteFile(filepath.Join(projDir, "logo.png"), []byte("fake-png"), 0o644)
	// Secret file outside project
	os.WriteFile(filepath.Join(root, "secret.txt"), []byte("secret"), 0o644)

	tmp := t.TempDir()
	config.TestSetPath(filepath.Join(tmp, "config.json"))
	cfg := config.Config{
		Port:      3945,
		Locations: []config.Location{{ID: "local", DisplayName: "Test", Type: "local", Collections: []string{root}}},
	}
	config.Save(cfg)

	webFS := fstest.MapFS{"index.html": {Data: []byte("<html></html>")}}
	srv := httptest.NewServer(NewMux(webFS))
	defer srv.Close()

	// Valid image request
	resp, err := http.Get(srv.URL + "/api/projects/image?project=" + projDir + "&path=logo.png")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != 200 {
		t.Errorf("valid image: status = %d, want 200", resp.StatusCode)
	}

	// Path traversal attempt
	resp, err = http.Get(srv.URL + "/api/projects/image?project=" + projDir + "&path=../secret.txt")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode == 200 {
		t.Error("path traversal: should not return 200")
	}

	// Non-image file
	resp, err = http.Get(srv.URL + "/api/projects/image?project=" + projDir + "&path=../secret.txt")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode == 200 {
		t.Error("non-image file should be rejected")
	}
}

func TestBuildRawImageURL(t *testing.T) {
	tests := []struct {
		remote string
		branch string
		path   string
		want   string
	}{
		{
			"git@github.com:user/repo.git", "main", "docs/screenshot.png",
			"https://raw.githubusercontent.com/user/repo/main/docs/screenshot.png",
		},
		{
			"https://github.com/org/project.git", "develop", "images/logo.svg",
			"https://raw.githubusercontent.com/org/project/develop/images/logo.svg",
		},
		{
			"git@gitlab.com:team/proj.git", "main", "img/demo.png",
			"https://gitlab.com/team/proj/-/raw/main/img/demo.png",
		},
		{
			"https://bitbucket.org/user/repo.git", "master", "docs/arch.png",
			"https://bitbucket.org/user/repo/raw/master/docs/arch.png",
		},
		{"git@private.host:user/repo.git", "main", "img.png", ""},
		{"", "main", "img.png", ""},
	}
	for _, tt := range tests {
		got := buildRawImageURL(tt.remote, tt.branch, tt.path)
		if got != tt.want {
			t.Errorf("buildRawImageURL(%q, %q, %q) = %q, want %q",
				tt.remote, tt.branch, tt.path, got, tt.want)
		}
	}
}

func TestCacheKeyDeterministic(t *testing.T) {
	k1 := cacheKeyFor("/projects/foo", "docs/img.png")
	k2 := cacheKeyFor("/projects/foo", "docs/img.png")
	if k1 != k2 {
		t.Errorf("cacheKeyFor not deterministic: %q != %q", k1, k2)
	}
	k3 := cacheKeyFor("/projects/bar", "docs/img.png")
	if k1 == k3 {
		t.Error("different projects should produce different cache keys")
	}
}

func TestAPIProjectsFile(t *testing.T) {
	root := t.TempDir()
	projDir := filepath.Join(root, "myproj")
	os.MkdirAll(projDir, 0o755)
	os.WriteFile(filepath.Join(projDir, "main.go"), []byte("package main\n\nfunc main() {}\n"), 0o644)

	tmp := t.TempDir()
	config.TestSetPath(filepath.Join(tmp, "config.json"))
	cfg := config.Config{
		Port:      3945,
		Locations: []config.Location{{ID: "local", DisplayName: "Test", Type: "local", Collections: []string{root}}},
	}
	config.Save(cfg)

	webFS := fstest.MapFS{"index.html": {Data: []byte("<html></html>")}}
	srv := httptest.NewServer(NewMux(webFS))
	defer srv.Close()

	filePath := filepath.Join(projDir, "main.go")
	resp, err := http.Get(srv.URL + "/api/projects/file?path=" + filePath)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var body map[string]any
	json.NewDecoder(resp.Body).Decode(&body)
	content, _ := body["content"].(string)
	if !strings.Contains(content, "package main") {
		t.Errorf("content = %q, expected to contain 'package main'", content)
	}
	htmlStr, _ := body["html"].(string)
	if htmlStr == "" {
		t.Error("expected non-empty html with syntax highlighting")
	}
	lang, _ := body["language"].(string)
	if lang != "Go" {
		t.Errorf("language = %q, want Go", lang)
	}
}

func TestAPIProjectsFileForbidden(t *testing.T) {
	tmp := t.TempDir()
	config.TestSetPath(filepath.Join(tmp, "config.json"))
	cfg := config.Config{
		Port:      3945,
		Locations: []config.Location{{ID: "local", DisplayName: "Test", Type: "local", Collections: []string{"/opt/allowed"}}},
	}
	config.Save(cfg)

	webFS := fstest.MapFS{"index.html": {Data: []byte("<html></html>")}}
	srv := httptest.NewServer(NewMux(webFS))
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/projects/file?path=/etc/passwd")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != 403 {
		t.Errorf("status = %d, want 403", resp.StatusCode)
	}
}
