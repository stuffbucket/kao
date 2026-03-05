package tray

import (
	"fmt"
	"log"
	"os/exec"
	"runtime"

	"github.com/getlantern/systray"
	"github.com/stuffbucket/kao/internal/kaomoji"
)

// Run starts the system tray. addr is the server address (host:port).
func Run(addr string) {
	systray.Run(func() { onReady(addr) }, onExit)
}

func onReady(addr string) {
	systray.SetTitle(kaomoji.ForMood(kaomoji.Affiliative))
	systray.SetTooltip("Kao")

	mOpen := systray.AddMenuItem("Open Browser", "Open Kao in your browser")
	systray.AddSeparator()
	mRandom := systray.AddMenuItem("Random Face", "Show a random kaomoji")

	mMood := systray.AddMenuItem("Mood", "Pick a mood")
	moodItems := make([]*systray.MenuItem, len(kaomoji.Canon))
	for i, f := range kaomoji.Canon {
		moodItems[i] = mMood.AddSubMenuItem(f.Mood.String(), f.Primary)
	}

	systray.AddSeparator()
	mAbout := systray.AddMenuItem("About Kao", "")
	systray.AddSeparator()
	mQuit := systray.AddMenuItem("Quit", "Quit Kao")

	go func() {
		for {
			select {
			case <-mOpen.ClickedCh:
				openBrowser(fmt.Sprintf("http://%s", addr))
			case <-mRandom.ClickedCh:
				systray.SetTitle(kaomoji.Random())
			case <-mAbout.ClickedCh:
				openBrowser(fmt.Sprintf("http://%s", addr))
			case <-mQuit.ClickedCh:
				systray.Quit()
				return
			}
		}
	}()

	for i, item := range moodItems {
		mood := kaomoji.Mood(i)
		go func(mi *systray.MenuItem, m kaomoji.Mood) {
			for range mi.ClickedCh {
				systray.SetTitle(kaomoji.ForMood(m))
			}
		}(item, mood)
	}
}

func onExit() {
	log.Println("Kao exiting")
}

func openBrowser(url string) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		cmd = exec.Command("open", url)
	case "linux":
		cmd = exec.Command("xdg-open", url)
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	}
	if cmd != nil {
		_ = cmd.Start()
	}
}
