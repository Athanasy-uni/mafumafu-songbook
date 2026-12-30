package main

import (
	"context"
	"net/url"
	"os/exec"
	"strings"
	"sync"
	"time"
)

// Finder may issue another event before the first page has connected.
type finderAction struct {
	sync.Mutex
	life     *lifetime
	open     func() error
	focus    func() bool
	activate func()
	pending  time.Time
}

func (a *finderAction) handle() error {
	if !a.TryLock() {
		return nil
	}
	defer a.Unlock()
	active, left := a.life.readerState()
	if active {
		if !a.focus() {
			a.activate()
		}
		return nil
	}
	if left.Before(a.pending) && time.Since(a.pending) < 5*time.Second {
		a.activate()
		return nil
	}
	requested := time.Now()
	if err := a.open(); err != nil {
		return err
	}
	a.pending = requested
	return nil
}

// Browser-side filtering keeps unrelated tab URLs out of the launcher.
// Restrict the match to this server's root or explicit reader, including
// song deep links. Never navigate or reload the selected tab.
func browserScript(bundle string) string {
	var selectTab string
	switch strings.ToLower(bundle) {
	case "com.apple.safari", "com.apple.safaritechnologypreview":
		selectTab = `set matchesFound to (get every tab of win whose MATCH)
   if (count of matchesFound) > 0 then
    set current tab of win to item 1 of matchesFound
    if miniaturized of win then set miniaturized of win to false`
	case "com.google.chrome", "com.google.chrome.beta", "com.google.chrome.canary", "com.microsoft.edgemac", "com.brave.browser", "com.vivaldi.vivaldi":
		selectTab = `set matchesFound to (get id of every tab of win whose MATCH)
   if (count of matchesFound) > 0 then
    set tabIDs to id of every tab of win
    repeat with i from 1 to count of tabIDs
     if item i of tabIDs is item 1 of matchesFound then
      set active tab index of win to i
      exit repeat
     end if
    end repeat
    if minimized of win then set minimized of win to false`
	default:
		return ""
	}
	match := []string{}
	for _, path := range []string{"baseURL", "readerURL", "encodedURL"} {
		match = append(match, "URL is "+path, "URL starts with ("+path+` & "#")`, "URL starts with ("+path+` & "?")`)
	}
	return `on run argv
 set baseURL to item 1 of argv
 set readerURL to item 2 of argv
 set encodedURL to item 3 of argv
 tell application id "` + bundle + `"
  if not running then return "absent"
  repeat with win in windows
   ` + strings.Replace(selectTab, "MATCH", "("+strings.Join(match, " or ")+")", 1) + `
    set index of win to 1
    activate
    return "selected"
   end if
  end repeat
 end tell
 return "absent"
end run`
}
func focusReader(bundle, root string) bool {
	script := browserScript(bundle)
	if script == "" {
		return false
	}
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()
	const name = htmlFile
	out, err := exec.CommandContext(ctx, "/usr/bin/osascript", "-e", script, root, root+name, root+url.PathEscape(name)).Output()
	return err == nil && strings.TrimSpace(string(out)) == "selected"
}
