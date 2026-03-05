package config

import (
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"sync"
)

// Config holds the application configuration.
type Config struct {
	Port        int      `json:"port"`
	Collections []string `json:"collections"`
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
	return Config{
		Port: 3945,
		Collections: []string{
			filepath.Join(home, "Projects"),
			filepath.Join(home, "Developer"),
			filepath.Join(home, "github"),
		},
	}
}

func merge(base, over Config) Config {
	if over.Port != 0 {
		base.Port = over.Port
	}
	if len(over.Collections) > 0 {
		base.Collections = over.Collections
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

	cfg := merge(defaults(), parsed)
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
	return os.WriteFile(cfgPath, data, 0o644)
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
