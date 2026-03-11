package config

import (
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"sync"
)

// Location represents a project source (local directory or cloud).
type Location struct {
	ID          string   `json:"id"`
	DisplayName string   `json:"displayName"`
	Type        string   `json:"type"` // "local" or "cloud"
	Collections []string `json:"collections"`
}

// Account represents a discovered git/service identity.
type Account struct {
	Name   string `json:"name"`
	Email  string `json:"email,omitempty"`
	Host   string `json:"host,omitempty"`   // e.g. "github.com"
	User   string `json:"user,omitempty"`   // e.g. "cocobolostudio"
	Source string `json:"source,omitempty"` // "git-config", "gh-cli", "git-remote"
}

// Config holds the application configuration.
type Config struct {
	Port      int        `json:"port"`
	Locations []Location `json:"locations"`
	Starred   []string   `json:"starred"`
	Accounts  []Account  `json:"accounts,omitempty"`
}

// AllCollections returns a flat list of all collection paths across locations.
func (c Config) AllCollections() []string {
	var out []string
	for _, loc := range c.Locations {
		out = append(out, loc.Collections...)
	}
	return out
}

var (
	current Config
	mu      sync.RWMutex
	cfgPath string
)

func dir() string {
	if runtime.GOOS == "darwin" {
		home, _ := os.UserHomeDir()
		return filepath.Join(home, ".config", "kao")
	}
	d, err := os.UserConfigDir()
	if err != nil {
		home, _ := os.UserHomeDir()
		return filepath.Join(home, ".config", "kao")
	}
	return filepath.Join(d, "kao")
}

func defaults() Config {
	home, _ := os.UserHomeDir()
	hostname, _ := os.Hostname()
	if hostname == "" {
		hostname = "Local"
	}
	return Config{
		Port: 3945,
		Locations: []Location{{
			ID:          "local",
			DisplayName: hostname,
			Type:        "local",
			Collections: []string{
				filepath.Join(home, "Projects"),
				filepath.Join(home, "Developer"),
				filepath.Join(home, "github"),
			},
		}},
		Starred: []string{},
	}
}

// legacyConfig is used to detect old config format with flat collections.
type legacyConfig struct {
	Port        int      `json:"port"`
	Collections []string `json:"collections"`
}

func merge(base, over Config) Config {
	if over.Port != 0 {
		base.Port = over.Port
	}
	if len(over.Locations) > 0 {
		base.Locations = over.Locations
	}
	if over.Starred != nil {
		base.Starred = over.Starred
	}
	return base
}

// Load reads config from disk, creating defaults on first run.
func Load() (Config, error) {
	if cfgPath == "" {
		cfgPath = filepath.Join(dir(), "config.json")
	}

	data, err := os.ReadFile(cfgPath)
	if err != nil {
		if os.IsNotExist(err) {
			cfg := defaults()
			_ = Save(cfg)
			mu.Lock()
			current = cfg
			mu.Unlock()
			return cfg, nil
		}
		cfg := defaults()
		mu.Lock()
		current = cfg
		mu.Unlock()
		return cfg, nil
	}

	var parsed Config
	if err := json.Unmarshal(data, &parsed); err != nil {
		cfg := defaults()
		mu.Lock()
		current = cfg
		mu.Unlock()
		return cfg, nil
	}

	// Migrate legacy flat collections → locations
	if len(parsed.Locations) == 0 {
		var legacy legacyConfig
		if err := json.Unmarshal(data, &legacy); err == nil && len(legacy.Collections) > 0 {
			hostname, _ := os.Hostname()
			if hostname == "" {
				hostname = "Local"
			}
			parsed.Locations = []Location{{
				ID:          "local",
				DisplayName: hostname,
				Type:        "local",
				Collections: legacy.Collections,
			}}
		}
	}

	cfg := merge(defaults(), parsed)
	if cfg.Starred == nil {
		cfg.Starred = []string{}
	}
	mu.Lock()
	current = cfg
	mu.Unlock()
	return cfg, nil
}

// Save persists config to disk.
func Save(cfg Config) error {
	mu.Lock()
	current = cfg
	mu.Unlock()

	if err := os.MkdirAll(dir(), 0o755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}
	data = append(data, '\n')

	// Atomic write: temp file + rename to avoid partial writes on crash.
	tmp, err := os.CreateTemp(dir(), ".config-*.tmp")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	if _, err := tmp.Write(data); err != nil {
		_ = tmp.Close()
		_ = os.Remove(tmpName)
		return err
	}
	if err := tmp.Close(); err != nil {
		_ = os.Remove(tmpName)
		return err
	}
	return os.Rename(tmpName, cfgPath)
}

// Get returns the current config (thread-safe).
func Get() Config {
	mu.RLock()
	defer mu.RUnlock()
	return current
}

// Path returns the config file path.
func Path() string {
	return cfgPath
}

// TestSetPath overrides the config file path (for testing only).
func TestSetPath(p string) {
	cfgPath = p
}
