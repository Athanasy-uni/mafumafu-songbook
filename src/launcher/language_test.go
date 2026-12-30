package main

import (
	"path/filepath"
	"testing"
)

func TestLanguage(t *testing.T) {
	file := filepath.Join(t.TempDir(), "settings", "language.txt")
	if readLang(file) != "" {
		t.Fatal("unexpected initial setting")
	}
	for _, code := range []string{"zh", "ja", "en"} {
		if err := saveLang(file, code); err != nil || readLang(file) != code {
			t.Fatal(code, err)
		}
	}
	if saveLang(file, "unknown") == nil || readLang(file) != "en" {
		t.Fatal("invalid language overwrote preference")
	}
}
