package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestChanges(t *testing.T) {
	r, e := os.OpenRoot(t.TempDir())
	if e != nil {
		t.Fatal(e)
	}
	defer r.Close()
	if e = r.MkdirAll(lyricDir, 0755); e != nil {
		t.Fatal(e)
	}
	a := `{"id":4,"no":1,"title":"TEST","date":"2020","tags":[],"artist":"","composer":"","arranger":"","words":"","files":[{"label":"本文","name":"004 TEST.txt","text":"TEST"}]}`
	b := `{"id":7,"no":2,"title":"OTHER","date":"","tags":[],"artist":"","composer":"","arranger":"","words":"","files":[]}`
	full := []byte("[" + a + "," + b + "]")
	put := func(path string, v []byte) {
		t.Helper()
		if e := atomicFile(r, path, v); e != nil {
			t.Fatal(e)
		}
	}
	check := func(path string, want []byte) {
		t.Helper()
		v, e := r.ReadFile(path)
		if e != nil || !bytes.Equal(v, want) {
			t.Fatalf("%v not restored: %v", path, e)
		}
	}
	f := lyricDir + "004 TEST.txt"
	put(catalog, full)
	put(htmlFile, []byte("<details><summary>x</summary></details>"))
	put(f, []byte("TEST"))
	if _, e := ensureIndex(r, true); e != nil {
		t.Fatal(e)
	}
	oldIdx, e := r.ReadFile(indexFile)
	if e != nil {
		t.Fatal(e)
	}
	if e := r.Remove(indexFile); e != nil {
		t.Fatal(e)
	}
	payload := editRequest{Revision: revision(full), Songs: json.RawMessage("[" + b + "]")}
	if _, e := commit(r, payload); !errors.Is(e, invalid) {
		t.Fatalf("unconfirmed deletion %v", e)
	}
	payload.Delete = 4
	payload.Confirm = "TEST"
	put(f, []byte("LOCAL"))
	if _, e := commit(r, payload); !errors.Is(e, conflict) {
		t.Fatalf("overwrote an external edit %v", e)
	}
	check(f, []byte("LOCAL"))
	check(catalog, full)
	put(f, []byte("TEST"))
	if _, e := commit(r, payload); e != nil {
		t.Fatal(e)
	}
	if _, e := r.Stat(f); !errors.Is(e, os.ErrNotExist) {
		t.Fatal("TXT was not removed")
	}
	names, e := os.ReadDir(filepath.Join(r.Name(), backupDir))
	if e != nil || len(names) != 1 {
		t.Fatal("expected one backup")
	}
	temp := lyricDir + "999 NEW.txt"
	put(temp, []byte("partial"))
	meta, _ := json.Marshal(snapshot{Path: backupDir + names[0].Name(), Created: []string{temp}})
	put(pending, meta)
	if e := lockFolder(r, func() error { return nil }); e != nil {
		t.Fatal(e)
	}
	check(catalog, full)
	check(indexFile, oldIdx)
	check(f, []byte("TEST"))
	if _, e := r.Stat(temp); !errors.Is(e, os.ErrNotExist) {
		t.Fatal("partial TXT left behind")
	}
	put(catalog, []byte("broken"))
	if _, e = ensureIndex(r, true); e == nil {
		t.Fatal("bad source accepted")
	}
	check(indexFile, oldIdx)
}
func TestSeed(t *testing.T) {
	src, e := os.ReadFile("../../data/catalog.json")
	if e != nil {
		t.Fatal(e)
	}
	a, e := parse(src)
	if e != nil {
		t.Fatal(e)
	}
	out, e := makeIndex(src, a)
	if e != nil {
		t.Fatal(e)
	}
	reference, e := os.ReadFile("../../data/search-index.json")
	if e != nil {
		t.Fatal(e)
	}
	if !bytes.Equal(reference, out) {
		t.Fatal("index differs from the release catalogue")
	}
}
