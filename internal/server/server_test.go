package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/stuffbucket/kao/internal/config"
)

func newTestServer(t *testing.T) *httptest.Server {
	t.Helper()
	tmp := t.TempDir()
	config.TestSetPath(tmp + "/config.json")
	config.Load()

	webFS := fstest.MapFS{
		"index.html":  {Data: []byte("<html>kao</html>")},
		"styles.css":  {Data: []byte("body{}")},
		"favicon.ico": {Data: []byte("icon")},
	}
	return httptest.NewServer(NewMux(webFS))
}

func TestAPIKaomojiRandom(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/kaomoji")
	if err != nil {
		t.Fatalf("GET /api/kaomoji: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var body map[string]any
	json.NewDecoder(resp.Body).Decode(&body)
	if _, ok := body["face"]; !ok {
		t.Error("response missing face key")
	}
}

func TestAPIKaomojiByMood(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/kaomoji?mood=delight")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var body map[string]any
	json.NewDecoder(resp.Body).Decode(&body)
	if body["mood"] != "Delight" {
		t.Errorf("mood = %v, want Delight", body["mood"])
	}
}

func TestAPIKaomojiUnknownMood(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/kaomoji?mood=nonexistent")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 400 {
		t.Errorf("status = %d, want 400", resp.StatusCode)
	}
}

func TestAPIKaomojiAll(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/kaomoji/all")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	var body struct {
		Faces []map[string]string `json:"faces"`
	}
	json.NewDecoder(resp.Body).Decode(&body)
	if len(body.Faces) != 12 {
		t.Errorf("faces count = %d, want 12", len(body.Faces))
	}
}

func TestAPIConfig(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/config")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var body map[string]any
	json.NewDecoder(resp.Body).Decode(&body)
	if _, ok := body["config"]; !ok {
		t.Error("response missing config key")
	}
}

func TestAPIPutConfig(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	payload := `{"port": 5555, "locations": [{"id":"local","displayName":"Test","type":"local","collections":["/tmp/test"]}]}`
	req, _ := http.NewRequest("PUT", srv.URL+"/api/config", strings.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	cfg := config.Get()
	if cfg.Port != 5555 {
		t.Errorf("config port = %d, want 5555", cfg.Port)
	}
}

func TestAPIStar(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	payload := `{"path": "/tmp/myproject", "star": true}`
	req, _ := http.NewRequest("PUT", srv.URL+"/api/star", strings.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	cfg := config.Get()
	found := false
	for _, s := range cfg.Starred {
		if s == "/tmp/myproject" {
			found = true
		}
	}
	if !found {
		t.Error("expected /tmp/myproject in starred")
	}

	// Unstar
	payload = `{"path": "/tmp/myproject", "star": false}`
	req, _ = http.NewRequest("PUT", srv.URL+"/api/star", strings.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	resp2, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp2.Body.Close()
	cfg = config.Get()
	for _, s := range cfg.Starred {
		if s == "/tmp/myproject" {
			t.Error("expected /tmp/myproject removed from starred")
		}
	}
}

func TestAPIPutConfigBadJSON(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	req, _ := http.NewRequest("PUT", srv.URL+"/api/config", strings.NewReader("{bad}"))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 400 {
		t.Errorf("status = %d, want 400", resp.StatusCode)
	}
}

func TestAPIProjects(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/projects")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var body map[string]any
	json.NewDecoder(resp.Body).Decode(&body)
	if _, ok := body["projects"]; !ok {
		t.Error("response missing projects key")
	}
}

func TestStaticFileServing(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		t.Fatalf("GET / status = %d, want 200", resp.StatusCode)
	}
	ct := resp.Header.Get("Content-Type")
	if !strings.Contains(ct, "text/html") {
		t.Errorf("Content-Type = %q, want text/html", ct)
	}
}

func TestStaticFile404(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/nonexistent.txt")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 404 {
		t.Errorf("status = %d, want 404", resp.StatusCode)
	}
}

func TestWriteJSONContentType(t *testing.T) {
	srv := newTestServer(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/kaomoji")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()

	ct := resp.Header.Get("Content-Type")
	if !strings.Contains(ct, "application/json") {
		t.Errorf("Content-Type = %q, want application/json", ct)
	}
}
