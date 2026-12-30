package main

import "C"

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
)

func openURL(url string) error { return exec.Command("/usr/bin/open", url).Run() }
func alert(msg string) {
	exec.Command("/usr/bin/osascript", "-e", "on run argv", "-e", "display alert \"まふまふ　歌詞集\" message (item 1 of argv)", "-e", "end run", msg).Run()
}

// Writable resources live next to this signed application.
func locateBook(dir string, _ bool) (*os.Root, string, error) {
	outer := filepath.Join(dir, "../../..")
	if files, home, err := openBook(outer); err == nil {
		if st, e := files.Stat(catalog); e == nil && st.Mode().IsRegular() {
			return files, home, nil
		}
		files.Close()
	}
	return nil, "", fmt.Errorf("「data」と「index.html」を含むフォルダ内で起動してください。")
}

// Set once on the main thread before AppKit starts dispatching events.
var openFromFinder func() error

//export songbookOpen
func songbookOpen() {
	go func() {
		if err := openFromFinder(); err != nil {
			alert(err.Error())
		}
	}()
}
