package terminal

import (
	"fmt"
	"log"
	"os"
	"os/exec"
	"sync"

	"github.com/creack/pty"
)

// Session represents a running PTY session.
type Session struct {
	cmd  *exec.Cmd
	ptmx *os.File
	done chan struct{}
	once sync.Once
}

func userShell() string {
	if sh := os.Getenv("SHELL"); sh != "" {
		return sh
	}
	return "/bin/sh"
}

// New spawns a new interactive shell in dir and returns the session.
func New(dir string) (*Session, error) {
	shell := userShell()
	cmd := exec.Command(shell, "-l")
	cmd.Dir = dir
	cmd.Env = append(os.Environ(), "TERM=xterm-256color")

	ptmx, err := pty.Start(cmd)
	if err != nil {
		return nil, fmt.Errorf("pty.Start: %w", err)
	}

	s := &Session{
		cmd:  cmd,
		ptmx: ptmx,
		done: make(chan struct{}),
	}

	go func() {
		_ = cmd.Wait()
		s.once.Do(func() { close(s.done) })
	}()

	return s, nil
}

// Read reads from the PTY.
func (s *Session) Read(buf []byte) (int, error) {
	return s.ptmx.Read(buf)
}

// Write writes to the PTY stdin.
func (s *Session) Write(data []byte) (int, error) {
	return s.ptmx.Write(data)
}

// Resize sets the PTY window size.
func (s *Session) Resize(rows, cols uint16) error {
	return pty.Setsize(s.ptmx, &pty.Winsize{Rows: rows, Cols: cols})
}

// Done returns a channel closed when the shell exits.
func (s *Session) Done() <-chan struct{} {
	return s.done
}

// Close terminates the session.
func (s *Session) Close() {
	s.once.Do(func() { close(s.done) })
	if s.cmd.Process != nil {
		_ = s.cmd.Process.Signal(os.Interrupt)
	}
	_ = s.ptmx.Close()
}

// Manager tracks active terminal sessions.
type Manager struct {
	mu       sync.Mutex
	sessions map[string]*Session
}

// NewManager creates a session manager.
func NewManager() *Manager {
	return &Manager{sessions: make(map[string]*Session)}
}

// Get returns or creates a terminal session for the given directory.
func (m *Manager) Get(dir string) (*Session, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if s, ok := m.sessions[dir]; ok {
		select {
		case <-s.done:
			delete(m.sessions, dir)
		default:
			return s, nil
		}
	}

	s, err := New(dir)
	if err != nil {
		return nil, err
	}
	m.sessions[dir] = s

	go func() {
		<-s.Done()
		m.mu.Lock()
		if m.sessions[dir] == s {
			delete(m.sessions, dir)
		}
		m.mu.Unlock()
		log.Printf("Terminal session ended for %s", dir)
	}()

	return s, nil
}

// Close terminates a specific session.
func (m *Manager) Close(dir string) {
	m.mu.Lock()
	s, ok := m.sessions[dir]
	if ok {
		delete(m.sessions, dir)
	}
	m.mu.Unlock()
	if ok {
		s.Close()
	}
}

// CloseAll terminates all sessions.
func (m *Manager) CloseAll() {
	m.mu.Lock()
	all := make([]*Session, 0, len(m.sessions))
	for _, s := range m.sessions {
		all = append(all, s)
	}
	m.sessions = make(map[string]*Session)
	m.mu.Unlock()
	for _, s := range all {
		s.Close()
	}
}
