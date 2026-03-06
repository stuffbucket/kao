package config

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestDefaults(t *testing.T) {
	cfg := defaults()
	if cfg.Port != 3945 {
		t.Errorf("defaults().Port = %d, want 3945", cfg.Port)
	}
	if len(cfg.Locations) != 1 {
		t.Errorf("defaults().Locations has %d entries, want 1", len(cfg.Locations))
	}
	if len(cfg.AllCollections()) != 3 {
		t.Errorf("defaults().AllCollections() has %d entries, want 3", len(cfg.AllCollections()))
	}
}

func TestMerge(t *testing.T) {
	base := Config{
		Port:      3945,
		Locations: []Location{{ID: "local", DisplayName: "Test", Type: "local", Collections: []string{"/a"}}},
	}

	over := Config{Port: 4000}
	got := merge(base, over)
	if got.Port != 4000 {
		t.Errorf("merge port = %d, want 4000", got.Port)
	}
	if len(got.AllCollections()) != 1 || got.AllCollections()[0] != "/a" {
		t.Errorf("merge should preserve base collections, got %v", got.AllCollections())
	}

	over2 := Config{Locations: []Location{{ID: "x", DisplayName: "X", Type: "local", Collections: []string{"/b", "/c"}}}}
	got2 := merge(base, over2)
	if got2.Port != 3945 {
		t.Errorf("merge should preserve base port, got %d", got2.Port)
	}
	if len(got2.AllCollections()) != 2 {
		t.Errorf("merge collections = %v, want [/b /c]", got2.AllCollections())
	}

	over3 := Config{Port: 0}
	got3 := merge(base, over3)
	if got3.Port != 3945 {
		t.Errorf("merge zero port should not override, got %d", got3.Port)
	}
}

func TestLoadCreatesDefaults(t *testing.T) {
	tmp := t.TempDir()
	cfgPath = filepath.Join(tmp, "config.json")
	os.Remove(cfgPath)

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load() error: %v", err)
	}
	if cfg.Port != 3945 {
		t.Errorf("Load() default port = %d, want 3945", cfg.Port)
	}
	if _, err := os.Stat(cfgPath); os.IsNotExist(err) {
		t.Error("Load() should create config file on first run")
	}
}

func TestSaveAndLoad(t *testing.T) {
	tmp := t.TempDir()
	cfgPath = filepath.Join(tmp, "config.json")

	want := Config{
		Port:      5000,
		Locations: []Location{{ID: "local", DisplayName: "Test", Type: "local", Collections: []string{"/x", "/y"}}},
		Starred:   []string{},
	}
	if err := Save(want); err != nil {
		t.Fatalf("Save() error: %v", err)
	}

	data, err := os.ReadFile(cfgPath)
	if err != nil {
		t.Fatalf("ReadFile error: %v", err)
	}
	var ondisk Config
	if err := json.Unmarshal(data, &ondisk); err != nil {
		t.Fatalf("Unmarshal error: %v", err)
	}
	if ondisk.Port != 5000 {
		t.Errorf("on-disk port = %d, want 5000", ondisk.Port)
	}

	got, err := Load()
	if err != nil {
		t.Fatalf("Load() error: %v", err)
	}
	if got.Port != 5000 {
		t.Errorf("Load() port = %d, want 5000", got.Port)
	}
	if len(got.AllCollections()) != 2 {
		t.Errorf("Load() collections = %v, want 2 entries", got.AllCollections())
	}
}

func TestGetThreadSafe(t *testing.T) {
	tmp := t.TempDir()
	cfgPath = filepath.Join(tmp, "config.json")

	want := Config{
		Port:      7777,
		Locations: []Location{{ID: "z", DisplayName: "Z", Type: "local", Collections: []string{"/z"}}},
		Starred:   []string{},
	}
	_ = Save(want)

	got := Get()
	if got.Port != 7777 {
		t.Errorf("Get().Port = %d, want 7777", got.Port)
	}
}

func TestLoadBadJSON(t *testing.T) {
	tmp := t.TempDir()
	cfgPath = filepath.Join(tmp, "config.json")
	os.WriteFile(cfgPath, []byte("{bad json!!!"), 0o644)

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load() should not error on bad JSON, got: %v", err)
	}
	if cfg.Port != 3945 {
		t.Errorf("Load() bad JSON should return default port, got %d", cfg.Port)
	}
}

func TestPath(t *testing.T) {
	tmp := t.TempDir()
	cfgPath = filepath.Join(tmp, "config.json")
	Load()
	if Path() != cfgPath {
		t.Errorf("Path() = %q, want %q", Path(), cfgPath)
	}
}
