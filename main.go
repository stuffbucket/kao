package main

import (
	"embed"
	"io/fs"
	"log"

	"github.com/stuffbucket/kao/internal/config"
	"github.com/stuffbucket/kao/internal/server"
	"github.com/stuffbucket/kao/internal/tray"
)

var version = "dev"

//go:embed web/public/*
var webAssets embed.FS

func main() {
	log.SetFlags(log.Ltime)
	log.Printf("Kao %s starting", version)

	if _, err := config.Load(); err != nil {
		log.Fatalf("Failed to load config: %v", err)
	}
	log.Printf("Config loaded from %s", config.Path())

	publicFS, err := fs.Sub(webAssets, "web/public")
	if err != nil {
		log.Fatalf("Failed to create sub-filesystem: %v", err)
	}

	ready := make(chan string, 1)
	go server.Start(publicFS, ready)
	addr := <-ready

	tray.Run(addr)

	// Tray exited — clean up terminal sessions.
	server.TermMgr.CloseAll()
}
