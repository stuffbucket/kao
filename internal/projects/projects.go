package projects

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

// GitRemote represents a named git remote.
type GitRemote struct {
	Name string `json:"name"`
	URL  string `json:"url"`
}

// GitInfo holds git metadata extracted from a project's repo.
type GitInfo struct {
	Branch  string      `json:"branch"`
	Remotes []GitRemote `json:"remotes"`
	User    string      `json:"user,omitempty"`
	Email   string      `json:"email,omitempty"`
}

// Project represents a discovered project directory.
type Project struct {
	Name        string   `json:"name"`
	Path        string   `json:"path"`
	ModifiedAt  string   `json:"modifiedAt"`
	ModifiedAgo string   `json:"modifiedAgo"`
	HasGit      bool     `json:"hasGit"`
	Language    *string  `json:"language"`
	Git         *GitInfo `json:"git,omitempty"`
	Agents      []string `json:"agents,omitempty"`
}

var extMap = map[string]string{
	".swift":  "Swift",
	".ts":     "TypeScript",
	".tsx":    "TypeScript",
	".js":     "JavaScript",
	".jsx":    "JavaScript",
	".mjs":    "JavaScript",
	".cjs":    "JavaScript",
	".py":     "Python",
	".pyi":    "Python",
	".rs":     "Rust",
	".go":     "Go",
	".rb":     "Ruby",
	".java":   "Java",
	".kt":     "Kotlin",
	".kts":    "Kotlin",
	".c":      "C",
	".h":      "C",
	".cpp":    "C++",
	".cc":     "C++",
	".cxx":    "C++",
	".hpp":    "C++",
	".cs":     "C#",
	".zig":    "Zig",
	".lua":    "Lua",
	".sh":     "Shell",
	".bash":   "Shell",
	".zsh":    "Shell",
	".fish":   "Shell",
	".php":    "PHP",
	".r":      "R",
	".R":      "R",
	".scala":  "Scala",
	".clj":    "Clojure",
	".ex":     "Elixir",
	".exs":    "Elixir",
	".erl":    "Erlang",
	".hs":     "Haskell",
	".ml":     "OCaml",
	".nim":    "Nim",
	".dart":   "Dart",
	".vue":    "Vue",
	".svelte": "Svelte",
	".tf":     "Terraform",
	".hcl":    "HCL",
	".sql":    "SQL",
	".proto":  "Protobuf",
	".pl":     "Perl",
	".m":      "Objective-C",
}

var markerFiles = map[string]string{
	"Package.swift":    "Swift",
	"Cargo.toml":       "Rust",
	"go.mod":           "Go",
	"package.json":     "JavaScript",
	"tsconfig.json":    "TypeScript",
	"pyproject.toml":   "Python",
	"setup.py":         "Python",
	"requirements.txt": "Python",
	"Gemfile":          "Ruby",
	"Makefile":         "Make",
	"CMakeLists.txt":   "C++",
	"build.gradle":     "Java",
	"build.gradle.kts": "Kotlin",
	"pom.xml":          "Java",
	"mix.exs":          "Elixir",
	"Dockerfile":       "Docker",
	"composer.json":    "PHP",
	"pubspec.yaml":     "Dart",
	"dune-project":     "OCaml",
	"stack.yaml":       "Haskell",
	"*.cabal":          "Haskell",
	"Project.toml":     "Julia",
	"build.zig":        "Zig",
	"Rakefile":         "Ruby",
	"flake.nix":        "Nix",
	"main.tf":          "Terraform",
}

func guessLanguage(dir string) *string {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil
	}
	// Marker files are authoritative — check them first
	for _, e := range entries {
		if lang, ok := markerFiles[e.Name()]; ok {
			return &lang
		}
	}
	for _, e := range entries {
		ext := filepath.Ext(e.Name())
		if lang, ok := extMap[ext]; ok {
			return &lang
		}
	}
	return nil
}

// gitCmd runs a git command in the given directory and returns trimmed stdout.
func gitCmd(dir string, args ...string) string {
	cmd := exec.Command("git", args...)
	cmd.Dir = dir
	out, err := cmd.Output()
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(out))
}

// ReadGitInfo extracts git metadata from a repo directory.
func ReadGitInfo(dir string) *GitInfo {
	if _, err := os.Stat(filepath.Join(dir, ".git")); err != nil {
		return nil
	}
	info := &GitInfo{}

	// Current branch
	info.Branch = gitCmd(dir, "rev-parse", "--abbrev-ref", "HEAD")

	// Remotes
	remoteOut := gitCmd(dir, "remote", "-v")
	seen := map[string]bool{}
	for _, line := range strings.Split(remoteOut, "\n") {
		parts := strings.Fields(line)
		if len(parts) >= 2 && strings.HasSuffix(line, "(fetch)") {
			name := parts[0]
			if !seen[name] {
				seen[name] = true
				info.Remotes = append(info.Remotes, GitRemote{Name: name, URL: parts[1]})
			}
		}
	}

	// Local user config
	info.User = gitCmd(dir, "config", "--local", "user.name")
	info.Email = gitCmd(dir, "config", "--local", "user.email")

	// Fall back to global if local is empty
	if info.User == "" {
		info.User = gitCmd(dir, "config", "user.name")
	}
	if info.Email == "" {
		info.Email = gitCmd(dir, "config", "user.email")
	}

	return info
}

// GitFileChange represents a single changed file in git status.
type GitFileChange struct {
	Path   string `json:"path"`
	Status string `json:"status"` // "M", "A", "D", "R", "?", etc.
}

// GitStatus holds the full source control state for a project.
type GitStatus struct {
	HasGit    bool            `json:"hasGit"`
	Branch    string          `json:"branch,omitempty"`
	Remotes   []GitRemote     `json:"remotes,omitempty"`
	Ahead     int             `json:"ahead"`
	Behind    int             `json:"behind"`
	Staged    []GitFileChange `json:"staged"`
	Modified  []GitFileChange `json:"modified"`
	Untracked []GitFileChange `json:"untracked"`
}

// ReadGitStatus returns a comprehensive git status for a directory.
func ReadGitStatus(dir string) *GitStatus {
	if _, err := os.Stat(filepath.Join(dir, ".git")); err != nil {
		return &GitStatus{HasGit: false}
	}
	info := ReadGitInfo(dir)
	gs := &GitStatus{
		HasGit:    true,
		Staged:    []GitFileChange{},
		Modified:  []GitFileChange{},
		Untracked: []GitFileChange{},
	}
	if info != nil {
		gs.Branch = info.Branch
		gs.Remotes = info.Remotes
	}

	// Ahead/behind counts
	ab := gitCmd(dir, "rev-list", "--left-right", "--count", "HEAD...@{upstream}")
	if ab != "" {
		parts := strings.Fields(ab)
		if len(parts) == 2 {
			_, _ = fmt.Sscanf(parts[0], "%d", &gs.Ahead)
			_, _ = fmt.Sscanf(parts[1], "%d", &gs.Behind)
		}
	}

	// Porcelain status for staged / modified / untracked
	out := gitCmd(dir, "status", "--porcelain", "-z")
	if out == "" {
		return gs
	}
	entries := strings.Split(out, "\000")
	for _, e := range entries {
		if len(e) < 3 {
			continue
		}
		x, y := e[0], e[1]
		path := e[3:]
		if x == '?' {
			gs.Untracked = append(gs.Untracked, GitFileChange{Path: path, Status: "?"})
		} else {
			if x != ' ' && x != '?' {
				gs.Staged = append(gs.Staged, GitFileChange{Path: path, Status: string(x)})
			}
			if y != ' ' && y != '?' {
				gs.Modified = append(gs.Modified, GitFileChange{Path: path, Status: string(y)})
			}
		}
	}

	return gs
}

// InitGit initializes a new git repository in the given directory.
func InitGit(dir string) error {
	cmd := exec.Command("git", "init")
	cmd.Dir = dir
	return cmd.Run()
}

func relativeTime(t time.Time) string {
	d := time.Since(t)
	switch {
	case d < time.Minute:
		return "just now"
	case d < time.Hour:
		return fmt.Sprintf("%dm ago", int(d.Minutes()))
	case d < 24*time.Hour:
		return fmt.Sprintf("%dh ago", int(d.Hours()))
	case d < 30*24*time.Hour:
		return fmt.Sprintf("%dd ago", int(d.Hours()/24))
	case d < 365*24*time.Hour:
		return fmt.Sprintf("%dmo ago", int(d.Hours()/(24*30)))
	default:
		return fmt.Sprintf("%dy ago", int(d.Hours()/(24*365)))
	}
}

// Scan reads all collections and returns projects sorted by modification time.
func Scan(collections []string) []Project {
	var projects []Project

	for _, root := range collections {
		info, err := os.Stat(root)
		if err != nil || !info.IsDir() {
			continue
		}
		entries, err := os.ReadDir(root)
		if err != nil {
			continue
		}
		for _, e := range entries {
			if !e.IsDir() || strings.HasPrefix(e.Name(), ".") {
				continue
			}
			fullPath := filepath.Join(root, e.Name())
			fi, err := e.Info()
			if err != nil {
				continue
			}
			gitDir := filepath.Join(fullPath, ".git")
			_, gitErr := os.Stat(gitDir)
			hasGit := gitErr == nil
			var gitInfo *GitInfo
			if hasGit {
				gitInfo = ReadGitInfo(fullPath)
			}
			projects = append(projects, Project{
				Name:        e.Name(),
				Path:        fullPath,
				ModifiedAt:  fi.ModTime().UTC().Format(time.RFC3339),
				ModifiedAgo: relativeTime(fi.ModTime()),
				HasGit:      hasGit,
				Language:    guessLanguage(fullPath),
				Git:         gitInfo,
				Agents:      detectAgents(fullPath),
			})
		}
	}

	sort.Slice(projects, func(i, j int) bool {
		return projects[i].ModifiedAt > projects[j].ModifiedAt
	})
	return projects
}

// detectAgents checks for agent configuration markers in a project directory.
func detectAgents(dir string) []string {
	type probe struct {
		agent string
		paths []string // relative paths; first match wins for that agent
	}
	probes := []probe{
		{"copilot", []string{
			".github/copilot-instructions.md",
			".github/copilot-setup-steps.yml",
			".copilotignore",
		}},
		{"claude", []string{
			".claude",
			"CLAUDE.md",
		}},
		{"openai", []string{
			"AGENTS.md",
			".codex",
			"codex.md",
		}},
		{"figma", []string{
			".figma",
		}},
	}
	var found []string
	for _, p := range probes {
		for _, rel := range p.paths {
			if _, err := os.Stat(filepath.Join(dir, rel)); err == nil {
				found = append(found, p.agent)
				break
			}
		}
	}
	return found
}
