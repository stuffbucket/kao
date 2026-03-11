SHELL := /bin/bash

.DEFAULT_GOAL := help

APP_NAME := Kao
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null | sed 's/^v//' || echo "dev")
BINARY   := kao

# Signing identities (auto-detected from keychain)
APP_SIGN_ID ?= $(shell \
	security find-identity -v -p codesigning | grep -o '"Developer ID Application:[^"]*"' | \
	head -1 | tr -d '"')
PKG_SIGN_ID ?= $(shell security find-identity -v | grep -o '"Developer ID Installer:[^"]*"' | \
	head -1 | tr -d '"')

.PHONY: help setup lint fmt test cover build run sign dmg pkg install uninstall release build-linux build-windows build-all clean

help: ## Show available targets
	@awk 'BEGIN {FS = ":.*## "}; /^[a-zA-Z0-9_.-]+:.*## / {printf "  %-12s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

setup: ## First-time setup (git hooks + go deps)
	@echo "Setting up development environment..."
	@git config core.hooksPath .githooks
	@chmod +x .githooks/*
	@go mod tidy
	@echo "Done — pre-commit hook active, Go deps installed"

lint: ## Run code quality checks (fmt + vet + tests + golangci-lint)
	@./.githooks/pre-commit

fmt: ## Format all Go source files
	@gofmt -w .
	@echo "Formatted"

test: ## Run tests with race detector
	@go test -race -count=1 ./internal/...

cover: ## Run tests and show coverage summary
	@go test -race -count=1 -coverprofile=coverage.out ./internal/...
	@go tool cover -func=coverage.out | tail -1
	@go tool cover -html=coverage.out -o coverage.html
	@echo "Coverage report: coverage.html"

build: ## Build the Go binary
	@echo "Building $(BINARY)..."
	@go build -ldflags="-s -w -X main.version=$(VERSION)" -o dist/$(BINARY) .
	@echo "Built: dist/$(BINARY)"

run: build ## Build and run
	@dist/$(BINARY)

sign: build ## Build signed macOS app bundle
	@test -n "$(APP_SIGN_ID)" || { echo "No Developer ID Application certificate found in keychain"; exit 1; }
	@echo "Creating app bundle..."
	@mkdir -p "dist/$(APP_NAME).app/Contents/MacOS"
	@mkdir -p "dist/$(APP_NAME).app/Contents/Resources"
	@cp dist/$(BINARY) "dist/$(APP_NAME).app/Contents/MacOS/$(BINARY)"
	@cp app/Info.plist "dist/$(APP_NAME).app/Contents/Info.plist"
	@test -f app/app.icns && cp app/app.icns "dist/$(APP_NAME).app/Contents/Resources/" || true
	@echo "Signing with: $(APP_SIGN_ID)"
	@codesign --force --deep --sign "$(APP_SIGN_ID)" \
		--entitlements app/app.entitlements \
		--options runtime \
		"dist/$(APP_NAME).app"
	@echo "Signed: dist/$(APP_NAME).app"

dmg: sign ## Build signed DMG
	@echo "Creating DMG..."
	@if command -v create-dmg &>/dev/null; then \
		create-dmg \
			--volname "$(APP_NAME)" \
			--window-pos 200 120 \
			--window-size 600 400 \
			--icon-size 100 \
			--icon "$(APP_NAME).app" 150 190 \
			--app-drop-link 450 190 \
			"dist/$(APP_NAME)-$(VERSION).dmg" \
			"dist/$(APP_NAME).app"; \
	else \
		hdiutil create -volname "$(APP_NAME)" -srcfolder "dist/$(APP_NAME).app" \
			-ov -format UDZO "dist/$(APP_NAME)-$(VERSION).dmg"; \
	fi
	@echo "DMG ready: dist/$(APP_NAME)-$(VERSION).dmg"

pkg: sign ## Build signed pkg installer
	@test -n "$(PKG_SIGN_ID)" || { echo "No Developer ID Installer certificate found in keychain"; exit 1; }
	@echo "Creating pkg with: $(PKG_SIGN_ID)"
	@pkgbuild \
		--root "dist/$(APP_NAME).app" \
		--identifier "com.stuffbucket.kao" \
		--version "$(VERSION)" \
		--install-location "/Applications/$(APP_NAME).app" \
		--sign "$(PKG_SIGN_ID)" \
		"dist/$(APP_NAME)-$(VERSION).pkg"
	@echo "PKG ready: dist/$(APP_NAME)-$(VERSION).pkg"

install: build ## Build and install to /Applications
	@echo "Creating app bundle..."
	@mkdir -p "dist/$(APP_NAME).app/Contents/MacOS"
	@cp dist/$(BINARY) "dist/$(APP_NAME).app/Contents/MacOS/$(BINARY)"
	@cp app/Info.plist "dist/$(APP_NAME).app/Contents/Info.plist"
	@echo "Installing to /Applications..."
	@cp -R "dist/$(APP_NAME).app" /Applications/
	@echo "Installed to /Applications"

uninstall: ## Remove from /Applications
	@rm -rf '/Applications/$(APP_NAME).app'
	@echo "Uninstalled"

release: ## Create a release (push a tag: make release TAG=v0.1.0)
	@test -n "$(TAG)" || { echo "Usage: make release TAG=v0.1.0"; exit 1; }
	@echo "Creating release $(TAG)..."
	@git tag -a $(TAG) -m "Release $(TAG)" 2>/dev/null || true
	@git push origin $(TAG)
	@echo "Tag $(TAG) pushed — CI will build, sign, notarize, and publish."

build-linux: ## Build for Linux (requires gtk3 + appindicator headers)
	@echo "Building $(BINARY) for Linux..."
	@CGO_ENABLED=1 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w -X main.version=$(VERSION)" \
		-o dist/$(BINARY)-linux-amd64 .
	@echo "Built: dist/$(BINARY)-linux-amd64"

build-windows: ## Build for Windows (requires mingw-w64)
	@echo "Building $(BINARY) for Windows..."
	@CGO_ENABLED=1 GOOS=windows GOARCH=amd64 CC=x86_64-w64-mingw32-gcc \
		go build -ldflags="-s -w -H windowsgui -X main.version=$(VERSION)" \
		-o dist/$(BINARY)-windows-amd64.exe .
	@echo "Built: dist/$(BINARY)-windows-amd64.exe"

build-all: ## Build for all platforms (native build recommended per-platform)
	@echo "Building for all platforms..."
	@GOOS=darwin GOARCH=arm64 CGO_ENABLED=1 go build -ldflags="-s -w -X main.version=$(VERSION)" \
		-o dist/$(BINARY)-darwin-arm64 .
	@GOOS=darwin GOARCH=amd64 CGO_ENABLED=1 go build -ldflags="-s -w -X main.version=$(VERSION)" \
		-o dist/$(BINARY)-darwin-amd64 .
	@echo "Built macOS targets in dist/"
	@echo "Note: Linux and Windows targets require native builds or cross-toolchains."
	@echo "  Linux:   sudo apt install libgtk-3-dev libayatana-appindicator3-dev gcc"
	@echo "  Windows: install mingw-w64 and run: make build-windows"

clean: ## Clean build artifacts
	@rm -rf dist
	@rm -f checksums.txt
	@echo "Cleaned"
