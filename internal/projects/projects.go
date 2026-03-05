package projects

import (
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

// Project represents a discovered project directory.
type Project struct {
	Name        string  `json:"name"`
	Path        string  `json:"path"`
	ModifiedAt  string  `json:"modifiedAt"`
	ModifiedAgo string  `json:"modifiedAgo"`
	HasGit      bool    `json:"hasGit"`
	Language    *string `json:"language"`
}

var extMap = map[string]string{
	".swift": "Swift",
	".ts":    "TypeScript",
	".tsx":   "TypeScript",
	".js":    "JavaScript",
	".jsx":   "JavaScript",
	".py":    "Python",
	".rs":    "Rust",
	".go":    "Go",
	".rb":    "Ruby",
	".java":  "Java",
	".kt":    "Kotlin",
	".c":     "C",
	".cpp":   "C++",
	".cs":    "C#",
	".zig":   "Zig",
	".lua":   "Lua",
	".sh":    "Shell",
}

var markerFiles = map[string]string{
	"Package.swift":  "Swift",
	"Cargo.toml":     "Rust",
	"go.mod":         "Go",
	"package.json":   "JavaScript",
	"pyproject.toml": "Python",
	"setup.py":       "Python",
	"Gemfile":        "Ruby",
	"Makefile":       "Make",
}

func guessLanguage(dir string) *string {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil
	}
	for _, e := range entries {
		ext := filepath.Ext(e.Name())
		if lang, ok := extMap[ext]; ok {
			return &lang
		}
	}
	for _, e := range entries {
		if lang, ok := markerFiles[e.Name()]; ok {
			return &lang
		}
	}
	return nil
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
			projects = append(projects, Project{
				Name:        e.Name(),
				Path:        fullPath,
				ModifiedAt:  fi.ModTime().UTC().Format(time.RFC3339),
				ModifiedAgo: relativeTime(fi.ModTime()),
				HasGit:      gitErr == nil,
				Language:    guessLanguage(fullPath),
			})
		}
	}

	sort.Slice(projects, func(i, j int) bool {
		return projects[i].ModifiedAt > projects[j].ModifiedAt
	})
	return projects
}
