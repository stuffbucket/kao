package server

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"log"
	"mime"
	"net"
	"net/http"
	"path/filepath"
	"strings"

	"github.com/stuffbucket/kao/internal/config"
	"github.com/stuffbucket/kao/internal/kaomoji"
	"github.com/stuffbucket/kao/internal/projects"
)

// NewMux creates the HTTP handler with all routes. Exported for testing.
func NewMux(webFS fs.FS) *http.ServeMux {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/projects", func(w http.ResponseWriter, r *http.Request) {
		cfg := config.Get()
		p := projects.Scan(cfg.Collections)
		writeJSON(w, map[string]any{"collections": cfg.Collections, "projects": p})
	})

	mux.HandleFunc("GET /api/config", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, map[string]any{"configPath": config.Path(), "config": config.Get()})
	})

	mux.HandleFunc("PUT /api/config", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Port        *int     `json:"port"`
			Collections []string `json:"collections"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		cfg := config.Get()
		if body.Port != nil {
			cfg.Port = *body.Port
		}
		if body.Collections != nil {
			cfg.Collections = body.Collections
		}
		if err := config.Save(cfg); err != nil {
			http.Error(w, "failed to save config", http.StatusInternalServerError)
			return
		}
		writeJSON(w, map[string]any{"configPath": config.Path(), "config": config.Get()})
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
	json.NewEncoder(w).Encode(v)
}
