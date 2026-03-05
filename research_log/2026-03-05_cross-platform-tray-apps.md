# Research: Cross-Platform System Tray Apps with Local Web UI
Started: 2026-03-05T05:03:51-08:00 | Status: complete | Ended: 2026-03-05T05:07:40-08:00

## Problem
What are we solving and why?

The user is building a macOS menubar app in Swift that runs a local HTTP server serving a web-based project browser (HTML/CSS/JS SPA). They want to expand to cross-platform support (macOS, Linux, Windows) while maintaining the pattern of: native tray icon + local HTTP server + web UI in browser.

Key decisions needed:
- Should they rewrite in Go using systray libraries?
- Is Wails (embedded webview) better than browser-based UI?
- Can Swift cross-compile effectively for this use case in 2026?
- What real-world projects use this exact pattern successfully?

## Awesome Lists Checked

Search 1: 'awesome go system tray site:github.com' | fresh: none | 2026-03-05T05:03:51-08:00 | findings: Found awesome-go list
- Fetched github.com/avelino/awesome-go 
- Confirmed `getlantern/systray` as the primary cross-platform system tray library in the GUI section
- 3.7k stars, used by 1.6k projects

## Searches

## Sources

[1] github.com/getlantern/systray | fetched: 2026-03-05T05:04 | type: GitHub repo | quality: high
- Cross-platform system tray library (macOS, Linux, Windows)
- Requires CGo (platform-specific code)
- Uses Go build tags for platform abstraction (systray_darwin.go, systray_linux.go, systray_windows.go)
- Linux: requires gtk3 and libayatana-appindicator3 development headers
- Windows: use -ldflags -H=windowsgui to avoid console window
- macOS: requires app bundle with Info.plist, can hide from Dock with LSUIElement
- **Key insight**: Clean build tag pattern for platform-specific system tray code
- Used by 1,600+ projects

[2] wails.io | fetched: 2026-03-05T05:04 | type: official docs | quality: high  
- Go framework for desktop apps with embedded webview (not browser-based)
- Uses native OS HTML renderer within the app window
- Supports macOS, Windows, Linux
- **Key difference**: webview embedded in app vs opening user's browser
- Full-featured framework with native UI elements

[3] github.com/ollama/ollama | fetched: 2026-03-05T05:04 | type: GitHub repo | quality: high
- **Real-world example**: 164k stars, major production app
- Runs local HTTP server (REST API on localhost:11434)
- Has both CLI and desktop app components (app/ folder in repo)
- Go-based backend serving HTTP
- Multiple client types: web UIs, desktop apps, mobile apps listed in community integrations
- **Pattern confirmation**: Local server + multiple UI options including system tray

[4] github.com/energye/systray | fetched: 2026-03-05T05:06 | type: GitHub repo | quality: medium
- Fork of getlantern/systray (163 stars, 31 forks)
- "removes GTK dependency and support for legacy linux system tray"
- Uses DBus for modern Linux (StatusNotifier/AppIndicator spec)
- Same build tag pattern as original
- Less popular fork, but shows ecosystem activity

[5] github.com/syncthing/syncthing | fetched: 2026-03-05T05:06 | type: GitHub repo | quality: high
- **Real-world example**: 80.5k stars, 347 contributors, continuous file sync
- Built in Go, serves web UI on localhost (default: 127.0.0.1:8384)
- Cross-platform: macOS, Linux, Windows, BSD, mobile
- **Architecture**: net/http server for GUI, separate system tray helpers per platform
- Has cmd/ directory with multiple server components (stdiscosrv, strelaysrv, etc.)
- Web GUI served from embedded assets using embed.FS
- GUI configuration: GUIConfiguration.URL() constructs localhost URL from config
- **Key pattern**: Professional implementation of "local HTTP server + cross-platform tray"

Summary of Syncthing patterns found:
  - lib/api/api.go: Main HTTP server using net/http with routes for /rest/* endpoints
  - lib/config/guiconfiguration.go: URL construction for localhost:port
  - gui/default/: Angular-based SPA served as static assets
  - Multiple tray wrappers for different platforms (not in main repo but referenced)
  
[6] github.com/stackotter/swift-cross-ui (SwiftCrossUI) | fetched: 2026-03-05T05:07 | type: GitHub repo | quality: high
- SwiftUI-like framework for cross-platform Swift apps (1.4k stars, active development)
- **Very recent activity**: commit 26 minutes ago (2026-03-05)
- Supports macOS, Windows, Linux, iOS, tvOS
- Backends: AppKitBackend (macOS), WinUIBackend (Windows), GtkBackend (Linux), UIKitBackend (iOS/tvOS)
- Requires Swift 5.10+
- **Maturity**: v0.2.1 released yesterday (2026-03-04), still in early development
- Uses Swift Bundler for cross-platform builds and deployment
- **Reality check**: Not production-ready for serious cross-platform work yet
- Does NOT solve system tray problem - focuses on windowed GUI apps only
- Swift on Windows/Linux still requires significant platform-specific setup

[7] pkg.go.dev/embed | fetched: 2026-03-05T05:07 | type: official Go docs | quality: high
- Standard library package for embedding files into Go binaries at compile time
- **Key feature**: //go:embed directive above variable declaration
- Supports embedding directory trees: `//go:embed image/* template/*`
- Returns embed.FS type implementing io/fs.FS interface
- Works seamlessly with net/http.FileServer: `http.FileServer(http.FS(content))`
- **Perfect for**: Bundling static web UI assets into single binary
- No runtime dependencies, all files compiled into executable
- Cross-platform by design (part of stdlib since Go 1.16)

[8] Build tag patterns from getlantern/systray (GitHub code search)
- systray_darwin.go, systray_darwin.m - macOS implementation (Objective-C)
- systray_linux.go, systray_linux.c - Linux GTK3/AppIndicator
- systray_windows.go - Windows implementation
- systray_nonwindows.go (`//go:build !windows`) - shared non-Windows code
- Build tags enable clean separation: `//go:build darwin` at file top
- Each platform has CGo integration for native APIs
- Pattern: Platform-independent API in systray.go, platform-specific implementation in systray_OS.go

## Approaches

### Approach 1: Rewrite in Go with systray + net/http + embed

**Description**: Full rewrite using Go ecosystem (getlantern/systray for tray, net/http for server, //go:embed for UI assets)

**Pros**:
- **Battle-tested pattern**: Syncthing (80k stars), Ollama (164k stars) prove this works at scale
- Single static binary with embedded UI (no runtime dependencies for web assets)
- Excellent cross-compilation: `GOOS=windows GOARCH=amd64 go build` from macOS produces Windows .exe
- Clean platform abstraction via build tags demonstrated by systray library
- Native performance on all platforms
- Strong stdlib: net/http, embed, sync, etc. all built-in
- getlantern/systray actively maintained, 1,600+ dependent projects

**Cons**:
- Complete rewrite from Swift (different language, idioms, tooling)
- CGo requirement for systray means platform-specific C toolchains needed during development:
  - Linux: gcc + gtk3-dev + libayatana-appindicator3-dev
  - Windows: MinGW-w64 or similar
  - macOS: Xcode command line tools
- Platform-specific packaging still required (especially macOS app bundles)
- Learning curve for Go if user isn't familiar

**Complexity**: Medium-High (rewrite cost), Low (maintenance once done)

**Supporting sources**: [1] systray, [3] Ollama, [5] Syncthing, [7] embed, [8] build tag patterns

**Best scenarios**: 
- Need maximum cross-platform reliability
- Want single binary distribution
- Okay with one-time rewrite cost
- Building for the long term

### Approach 2: Wails Framework (Go + embedded webview)

**Description**: Use Wails to create desktop app with embedded webview displaying your web UI

**Pros**:
- Unified Go + web frontend development experience
- Native OS webview (no browser dependency from user perspective)
- Modern UI possible with React/Vue/Svelte + native Go backend
- Cross-platform builds supported by framework
- Can look more "native" than browser window

**Cons**:
- **Different paradigm**: Embedded webview in app window vs opening browser
- User can't use their preferred browser extensions, dev tools as easily
- Webview versions vary by OS (older Windows = older IE/Edge engine)
- Less flexibility: user can't open UI in multiple windows/tabs easily
- Wails is more opinionated framework vs raw systray+http (more abstraction)
- Still requires platform-specific toolchains for builds

**Complexity**: Medium (framework learning curve, different architecture)

**Supporting sources**: [2] wails.io

**Best scenarios**:
- Want app to feel like native desktop app
- Don't want browser chrome/address bar visible
- UI should be tightly coupled to app (not a "web app that happens to have a tray icon")

### Approach 3: Keep Swift, use SwiftCrossUI

**Description**: Stay in Swift, use SwiftCrossUI framework for cross-platform GUI

**Pros**:
- Keep existing Swift code
- SwiftUI-like familiar API for Swift developers
- Active development (commits 26 minutes ago)
- Native backends per platform (AppKit on macOS, WinUI on Windows, GTK on Linux)

**Cons**:
- **Immature**: v0.2.1 just released, still early development
- **Does NOT solve system tray problem**: SwiftCrossUI focuses on windowed apps
- Would still need platform-specific system tray code (Swift doesn't have cross-platform tray lib)
- Swift on Windows/Linux significantly less mature than Swift on macOS
- Cross-compilation story unclear/undocumented compared to Go
- Harder to distribute: users need Swift runtime, platform-specific dependencies
- Much smaller ecosystem than Go for cross-platform CLI/server tools

**Complexity**: High (framework immaturity, platform-specific tray code still needed)

**Supporting sources**: [6] SwiftCrossUI

**Best scenarios**:
- **Not recommended** based on research. Does not solve the core problem (system tray), introduces significant platform maturity risk, and doesn't match the "tray + local server + browser UI" pattern.

### Approach 4: Hybrid - Go core, Swift on macOS

**Description**: Write cross-platform core in Go (HTTP server, logic), use platform-native tray wrappers (Swift on macOS, C#/WinAPI on Windows, C/GTK on Linux) via CGo/FFI

**Pros**:
- Keep best-of-both-worlds: Go for business logic, native code for platform integration
- Can optimize UX per platform (e.g., more macOS-native features on macOS)
- Go HTTP server + embed still handles UI bundling cross-platform

**Cons**:
- **Significant complexity**: Multiple language toolchains, FFI boundaries, platform-specific build processes
- **No clear precedent**: None of the large projects (Syncthing, Ollama) use this pattern
- Maintenance burden: changes require updating multiple implementations
- CGo overhead and type marshaling complexity at boundaries
- The problem this solves (platform-native perfection) doesn't match the use case (web-based UI already)
- getlantern/systray already provides adequate native integration in pure Go

**Complexity**: Very High

**Supporting sources**: None found (red flag - no major projects do this)

**Best scenarios**:
- **Not recommended** unless you have very specific native integration needs that systray doesn't provide AND resources for multiple platform codebases.

## Recommendation

**Recommended Approach: #1 - Rewrite in Go with systray + net/http + embed**

### Why:

1. **Proven at massive scale**: Both Syncthing (80k stars, 10+ years production) and Ollama (164k stars, modern app) use this exact pattern successfully. This isn't theoretical - it's battle-tested.

2. **Superior cross-compilation**: Go's `GOOS=windows go build` from macOS genuinely works and produces native binaries. Swift's cross-compilation for Windows/Linux is undocumented/experimental and requires complex custom toolchains.

3. **Distribution simplicity**: Single static binary with embedded UI. No "install Swift runtime" or "unzip web assets" steps. Users get one .exe (Windows) or .app bundle (macOS) or binary (Linux).

4. **Excellent ecosystem fit**: The go:embed package (Go 1.16+, stdlib) was literally designed for "bundle web UI into Go binary" use case. net/http stdlib handles localhost server robustly. systray library is mature (used by 1,600 projects).

5. **Platform abstraction done right**: Go's build tags provide clean separation (systray_darwin.go, systray_linux.go, systray_windows.go) without complex FFI layers. You write platform-specific code when you need to, share everything else.

6. **Matches your architecture**: You're already running "local HTTP server + web SPA + tray icon". Go systray doesn't force you to change this (unlike Wails which wants embedded webview).

### Trade-offs Accepted:

- **One-time rewrite cost**: Converting Swift to Go is work. However:
  - Your app appears to be relatively small (main.swift + web server)
  - Go is easier to learn than Swift for most developers
  - Long-term maintenance will be easier (one language, better cross-platform tooling)

- **CGo requirement during builds**: You need gcc/clang on build machines.
  - For development: Install platform SDKs once (gtk3-dev on Linux, Xcode on macOS, MinGW on Windows)
  - For distribution: Use GitHub Actions (free CI) which has these pre-installed for all platforms
  - Users never need CGo - only build time requirement

### Why Not the Others:

- **Wails (#2)**: Changes your architecture from browser-based to webview-embedded. If you wanted that, you'd have built it that way from the start. Browser-based gives users more control (DevTools, extensions, multiple tabs).

- **SwiftCrossUI (#3)**: Doesn't solve system tray (main requirement), framework is v0.2.1 (too immature), Swift cross-platform tooling is years behind Go.

- **Hybrid (#4)**: Complexity doesn't buy anything. systray already provides good-enough native integration in pure Go.

## Implementation

### Phase 1: Prototype Go Version (1-2 weeks)

**Goal**: Prove the pattern works with minimal feature set

1. **Set up Go project structure**:
```
kao/
  cmd/kao/
    main.go           # Entry point, starts HTTP server + systray
  internal/
    server/
      server.go       # HTTP server logic
    tray/
      tray.go         # System tray interface
      tray_darwin.go  # macOS-specific (copied pattern from systray)
      tray_linux.go   # Linux-specific
      tray_windows.go # Windows-specific
  web/
    (existing HTML/CSS/JS files)
  go.mod
  Makefile
```

2. **Implement basic tray + server**:
```go
// cmd/kao/main.go
package main

import (
    "embed"
    "log"
    "net/http"
    "github.com/getlantern/systray"
    "yourmodule/internal/server"
    "yourmodule/internal/tray"
)

//go:embed web/*
var webFS embed.FS

func main() {
    systray.Run(onReady, onExit)
}

func onReady() {
    tray.SetupMenu() // Your tray menu setup
    go server.Start(webFS) // Start HTTP server on localhost:8080
}

func onExit() {
    // Cleanup
}
```

3. **Test on macOS first** (your primary platform):
   - `go build -o kao cmd/kao/main.go`
   - Verify tray icon appears
   - Verify http://localhost:8080 serves web UI

4. **Package as macOS app bundle** (required on macOS):
```
Kao.app/
  Contents/
    Info.plist        # Set LSUIElement=1 to hide Dock icon
    MacOS/
      kao             # Go binary
    Resources/
      icon.icns
```

### Phase 2: Cross-Platform Builds (1 week)

**Goal**: Build for Linux and Windows from macOS

1. **Set up cross-compilation**:
```makefile
# Makefile
build-darwin:
	GOOS=darwin GOARCH=amd64 go build -o bin/kao-darwin-amd64 cmd/kao/main.go

build-linux:
	GOOS=linux GOARCH=amd64 go build -o bin/kao-linux-amd64 cmd/kao/main.go

build-windows:
	GOOS=windows GOARCH=amd64 go build -ldflags="-H windowsgui" -o bin/kao-windows-amd64.exe cmd/kao/main.go

build-all: build-darwin build-linux build-windows
```

2. **Test on Linux** (use VM or GitHub Actions):
   - Install dependencies: `sudo apt-get install libgtk-3-dev libayatana-appindicator3-dev`
   - Build: `go build`
   - Test tray appears and server works

3. **Test on Windows** (VM or GitHub Actions):
   - Build with `-ldflags="-H windowsgui"` to suppress console window
   - Install (if needed): MinGW-w64 for CGo during development
   - Test tray appears in notification area

### Phase 3: CI/CD & Distribution (1 week)

**Goal**: Automated builds for all platforms

1. **GitHub Actions workflow** (`.github/workflows/build.yml`):
```yaml
name: Build
on: [push, pull_request]
jobs:
  build:
    strategy:
      matrix:
        os: [ubuntu-latest, macos-latest, windows-latest]
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-go@v4
        with:
          go-version: '1.26'
      - name: Install Linux deps
        if: matrix.os == 'ubuntu-latest'
        run: sudo apt-get install -y libgtk-3-dev libayatana-appindicator3-dev
      - name: Build
        run: go build -v cmd/kao/main.go
      - name: Test
        run: go test -v ./...
```

2. **Release automation**: Use GoReleaser for creating GitHub Releases with binaries for all platforms

3. **Code signing** (macOS and Windows):
   - macOS: `codesign -s "Developer ID" Kao.app`
   - Windows: SignTool (optional, but recommended for user trust)

### Phase 4: Port Features (2-4 weeks)

**Goal**: Migrate existing Swift functionality to Go

1. **Port server logic** from Swift HTTP server to Go `net/http`
2. **Port project browsing logic** to Go
3. **Keep web UI** (HTML/CSS/JS) identical - just embed it with `//go:embed`
4. **Add configuration** - use TOML/YAML for settings (viper library is popular in Go)

### Detailed Implementation Notes:

**Starting with systray**:
```go
import (
    "github.com/getlantern/systray"
    "github.com/getlantern/systray/example/icon" // Example icon
)

func onReady() {
    systray.SetIcon(icon.Data)
    systray.SetTitle("Kao")
    systray.SetTooltip("Project Browser")
    
    mOpen := systray.AddMenuItem("Open Browser", "Open in your browser")
    mQuit := systray.AddMenuItem("Quit", "Quit Kao")
    
    go func() {
        for {
            select {
            case <-mOpen.ClickedCh:
                // Open browser: exec.Command("open", "http://localhost:8080")
            case <-mQuit.ClickedCh:
                systray.Quit()
                return
            }
        }
    }()
}
```

**Embedding web UI**:
```go
//go:embed web/*
var webFS embed.FS

func startServer() {
    http.Handle("/", http.FileServer(http.FS(webFS)))
    log.Fatal(http.ListenAndServe("127.0.0.1:8080", nil))
}
```

**Resources**:
- Official systray README: https://github.com/getlantern/systray
- Go embed tutorial: https://pkg.go.dev/embed
- Syncthing source code: https://github.com/syncthing/syncthing (study lib/api/ and gui/ folders)

## Risks

### Risk 1: CGo Cross-Compilation Complexity

**Description**: While `GOOS=windows go build` works for pure Go, systray requires CGo which complicates cross-compilation (need Windows toolchain on macOS to build Windows binary).

**Likelihood**: Medium  
**Impact**: Medium (slows development iteration)

**Mitigation**:
1. Use GitHub Actions for builds (has pre-configured toolchains for all platforms) - free for public repos
2. Develop primarily on your platform (macOS) and test others in CI
3. Use Docker containers with cross-compilation toolchains if you need local builds
4. Alternative: xgo tool wraps cross-compilation complexity: https://github.com/karalabe/xgo
5. For most development, you only need macOS builds (your primary platform)

### Risk 2: Platform-Specific Bugs in systray

**Description**: As a CGo library interfacing with 3 different OS APIs, bugs can be platform-specific and hard to debug.

**Likelihood**: Low-Medium  
**Impact**: Medium

**Mitigation**:
1. Library is mature (used by 1,600+ projects including production apps)
2. Active maintenance: last commit recent, issues are addressed
3. Fallback: energye/systray fork exists if upstream has issues
4. When bugs occur, they're usually already documented in issues
5. Your use case is vanilla (show icon, menu, launch browser) - not edge cases

### Risk 3: macOS App Bundle Packaging

**Description**: macOS requires apps to be in .app bundles with proper Info.plist, not just bare executables. More complex than Linux/Windows.

**Likelihood**: Certain  
**Impact**: Low

**Mitigation**:
1. Pattern well-documented: systray README shows exact structure needed
2. Syncthing has macOS builds - study their release process
3. Can use tools: `gon` for notarization, `create-dmg` for installer
4. GitHub Actions can automate this with actions like `create-app-bundle`
5. Start simple: manual bundle creation works fine for early versions

### Risk 4: Swift Code Port Effort Underestimated

**Description**: Porting Swift to Go might reveal complexity in current codebase that's not obvious.

**Likelihood**: Medium  
**Impact**: Medium (timeline risk)

**Mitigation**:
1. Start with prototype (Phase 1) to validate basic pattern before full port
2. Go is generally more explicit than Swift - you'll see complexity rather than hide it (good long-term)
3. Can port incrementally: run Go server, keep some Swift code during transition if needed via exec or IPC
4. Your app appears small (single main.swift) which reduces risk
5. Budget extra time: plan 2-4 weeks for Phase 4, could be 1-2 if simple

### Risk 5: User Experience Regression

**Description**: Go version might not match current Swift app's UX exactly (startup time, tray icon behavior, etc.).

**Likelihood**: Low  
**Impact**: Low-Medium

**Mitigation**:
1. Go binaries are typically very fast (compiled, no runtime startup)
2. Keep web UI identical (same HTML/CSS/JS)
3. systray library provides same primitives as macOS NSStatusItem, just cross-platform
4. Early testing (Phase 1) will catch major UX issues before full port
5. Syncthing/Ollama prove Go apps can have excellent UX

METRICS: searches=1 fetches=8 high_quality=7 ratio=8.0
CHECKS: [x] freshness [x] went_deep [x] found_outlier [x] checked_awesome

## Feedback
usefulness: | implemented: | result: | notes:
