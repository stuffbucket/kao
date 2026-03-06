package projects

import (
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

func TestGuessLanguageByExtension(t *testing.T) {
	tmp := t.TempDir()
	os.WriteFile(filepath.Join(tmp, "main.go"), []byte("package main"), 0o644)

	lang := guessLanguage(tmp)
	if lang == nil || *lang != "Go" {
		t.Errorf("guessLanguage = %v, want Go", lang)
	}
}

func TestGuessLanguageByMarker(t *testing.T) {
	tmp := t.TempDir()
	os.WriteFile(filepath.Join(tmp, "Cargo.toml"), []byte("[package]"), 0o644)

	lang := guessLanguage(tmp)
	if lang == nil || *lang != "Rust" {
		t.Errorf("guessLanguage = %v, want Rust", lang)
	}
}

func TestGuessLanguageEmpty(t *testing.T) {
	tmp := t.TempDir()
	if lang := guessLanguage(tmp); lang != nil {
		t.Errorf("guessLanguage(empty) = %v, want nil", *lang)
	}
}

func TestGuessLanguageNonexistent(t *testing.T) {
	if lang := guessLanguage("/no/such/dir"); lang != nil {
		t.Errorf("guessLanguage(nonexistent) = %v, want nil", *lang)
	}
}

func TestRelativeTime(t *testing.T) {
	tests := []struct {
		ago  time.Duration
		want string
	}{
		{5 * time.Second, "just now"},
		{30 * time.Minute, "30m ago"},
		{3 * time.Hour, "3h ago"},
		{5 * 24 * time.Hour, "5d ago"},
		{3 * 30 * 24 * time.Hour, "3mo ago"},
		{2 * 365 * 24 * time.Hour, "2y ago"},
	}
	for _, tt := range tests {
		got := relativeTime(time.Now().Add(-tt.ago))
		if got != tt.want {
			t.Errorf("relativeTime(-%v) = %q, want %q", tt.ago, got, tt.want)
		}
	}
}

func TestScanEmpty(t *testing.T) {
	if p := Scan(nil); len(p) != 0 {
		t.Errorf("Scan(nil) returned %d projects, want 0", len(p))
	}
}

func TestScanNonexistentCollection(t *testing.T) {
	if p := Scan([]string{"/nonexistent/collection"}); len(p) != 0 {
		t.Errorf("Scan(nonexistent) returned %d projects, want 0", len(p))
	}
}

func TestScanFindsProjects(t *testing.T) {
	root := t.TempDir()

	proj1 := filepath.Join(root, "alpha")
	os.MkdirAll(filepath.Join(proj1, ".git"), 0o755)
	os.WriteFile(filepath.Join(proj1, "main.go"), []byte("package main"), 0o644)

	proj2 := filepath.Join(root, "beta")
	os.MkdirAll(proj2, 0o755)
	os.WriteFile(filepath.Join(proj2, "index.js"), []byte(""), 0o644)

	os.MkdirAll(filepath.Join(root, ".hidden"), 0o755)
	os.WriteFile(filepath.Join(root, "readme.md"), []byte("hi"), 0o644)

	results := Scan([]string{root})
	if len(results) != 2 {
		t.Fatalf("Scan found %d projects, want 2", len(results))
	}

	names := map[string]Project{}
	for _, p := range results {
		names[p.Name] = p
	}

	alpha, ok := names["alpha"]
	if !ok {
		t.Fatal("missing project alpha")
	}
	if !alpha.HasGit {
		t.Error("alpha should have HasGit=true")
	}
	if alpha.Language == nil || *alpha.Language != "Go" {
		t.Error("alpha should be detected as Go")
	}

	beta, ok := names["beta"]
	if !ok {
		t.Fatal("missing project beta")
	}
	if beta.HasGit {
		t.Error("beta should have HasGit=false")
	}
}

func TestScanSortsByModTime(t *testing.T) {
	root := t.TempDir()

	old := filepath.Join(root, "old-project")
	os.MkdirAll(old, 0o755)
	os.Chtimes(old, time.Now().Add(-48*time.Hour), time.Now().Add(-48*time.Hour))

	newp := filepath.Join(root, "new-project")
	os.MkdirAll(newp, 0o755)

	results := Scan([]string{root})
	if len(results) != 2 {
		t.Fatalf("Scan found %d projects, want 2", len(results))
	}
	if results[0].Name != "new-project" {
		t.Errorf("first project = %q, want new-project", results[0].Name)
	}
}

func TestScanMultipleCollections(t *testing.T) {
	root1 := t.TempDir()
	root2 := t.TempDir()

	os.MkdirAll(filepath.Join(root1, "proj-a"), 0o755)
	os.MkdirAll(filepath.Join(root2, "proj-b"), 0o755)

	results := Scan([]string{root1, root2})
	if len(results) != 2 {
		t.Fatalf("Scan found %d projects, want 2", len(results))
	}
}

func TestReadGitInfoNoGit(t *testing.T) {
	tmp := t.TempDir()
	if info := ReadGitInfo(tmp); info != nil {
		t.Errorf("ReadGitInfo(non-repo) = %+v, want nil", info)
	}
}

func TestReadGitInfoNonexistent(t *testing.T) {
	if info := ReadGitInfo("/no/such/dir"); info != nil {
		t.Errorf("ReadGitInfo(nonexistent) = %+v, want nil", info)
	}
}

func TestReadGitInfoRealRepo(t *testing.T) {
	tmp := t.TempDir()
	// Init a real git repo
	run := func(args ...string) {
		cmd := exec.Command("git", args...)
		cmd.Dir = tmp
		cmd.Env = append(os.Environ(),
			"GIT_CONFIG_NOSYSTEM=1",
			"GIT_AUTHOR_NAME=Test",
			"GIT_AUTHOR_EMAIL=test@example.com",
			"GIT_COMMITTER_NAME=Test",
			"GIT_COMMITTER_EMAIL=test@example.com",
		)
		if out, err := cmd.CombinedOutput(); err != nil {
			t.Fatalf("git %v: %v\n%s", args, err, out)
		}
	}
	run("init")
	run("config", "user.name", "TestUser")
	run("config", "user.email", "test@test.com")
	run("remote", "add", "origin", "git@github.com:testorg/testrepo.git")

	info := ReadGitInfo(tmp)
	if info == nil {
		t.Fatal("ReadGitInfo returned nil for valid repo")
	}
	if info.User != "TestUser" {
		t.Errorf("User = %q, want TestUser", info.User)
	}
	if info.Email != "test@test.com" {
		t.Errorf("Email = %q, want test@test.com", info.Email)
	}
	if len(info.Remotes) != 1 || info.Remotes[0].Name != "origin" {
		t.Errorf("Remotes = %+v, want origin", info.Remotes)
	}
	if info.Remotes[0].URL != "git@github.com:testorg/testrepo.git" {
		t.Errorf("Remote URL = %q", info.Remotes[0].URL)
	}
}
