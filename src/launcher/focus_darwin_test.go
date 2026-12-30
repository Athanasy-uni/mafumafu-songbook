package main

import (
	"strings"
	"testing"
	"time"
)

func TestTabReopen(t *testing.T) {
	l := &lifetime{pages: make(map[string]tabState)}
	var opened, focused, raised int
	permission := true
	action := finderAction{
		life: l, open: func() error { opened++; return nil },
		focus:    func() bool { focused++; return permission },
		activate: func() { raised++ },
	}
	check := func(o, f, r int) {
		t.Helper()
		if err := action.handle(); err != nil || opened != o || focused != f || raised != r {
			t.Fatalf("opened=%d, focused=%d, raised=%d, err=%v", opened, focused, raised, err)
		}
	}
	a := strings.Repeat("a", 24)
	b := strings.Repeat("b", 24)
	c := strings.Repeat("c", 24)
	check(1, 0, 0)
	check(1, 0, 1) // initial page still connecting
	l.touch("/active/"+a, true)
	l.touch("/active/"+b, false)
	check(1, 1, 1)
	permission = false
	check(1, 2, 2)
	l.touch("/active/"+c, true)
	l.touch("/leave/"+a, true)
	check(1, 3, 3)
	l.touch("/leave/"+c, true)
	check(2, 3, 3) // only the report is left
	check(2, 3, 4)
	l.touch("/active/"+a, true)
	permission = true
	check(2, 4, 4)
	l.touch("/leave/"+b, false)
	check(2, 5, 4)
	l.touch("/leave/"+a, true)
	if !l.done(time.Now().Add(30 * time.Second)) {
		t.Fatal("server did not stop")
	}
}
func TestBrowserSelection(t *testing.T) {
	for _, id := range []string{"com.apple.Safari", "com.google.Chrome"} {
		script := browserScript(id)
		if !strings.Contains(script, "URL is baseURL") || !strings.Contains(script, "encodedURL") || strings.Contains(script, "MATCH") {
			t.Fatal(id)
		}
	}
	if browserScript("unsupported") != "" {
		t.Fatal("unknown browser")
	}
}
