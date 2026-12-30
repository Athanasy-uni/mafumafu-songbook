package main

import (
	"archive/zip"
	"bytes"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

type credits struct{ Artist, Words, Composer, Arranger string }
type lyric struct{ Name, Label, Text string }
type post struct{ Artist, Version, URL string }
type song struct {
	ID, No                      int
	Title, Alias, Date, Release string
	credits
	Tags     []string
	Files    []lyric
	Videos   map[string][]post
	Versions []credits
	Check    bool
}

var txt = regexp.MustCompile("^[0-9]+ [^/\\\\:\\x00-\\x1f]+[.]txt$")
var urls = map[string]*regexp.Regexp{
	"YouTube":  regexp.MustCompile(`^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$`),
	"Niconico": regexp.MustCompile(`^https://www\.nicovideo\.jp/watch/s[mo][0-9]+$`),
	"bilibili": regexp.MustCompile(`^https://www\.bilibili\.com/video/BV[A-Za-z0-9]{10}/$`),
}

func parse(data []byte) ([]song, error) {
	var a []song
	bad := fmt.Errorf("invalid catalogue")
	if len(data) > 32<<20 || !utf8.Valid(data) || json.Unmarshal(data, &a) != nil || len(a) == 0 || len(a) > 20000 {
		return nil, bad
	}
	ids, nos, names := map[int]bool{}, map[int]bool{}, map[string]bool{}
	var raw []map[string]json.RawMessage
	if json.Unmarshal(data, &raw) != nil {
		return nil, bad
	}
	for i, s := range a {
		if s.ID < 1 || s.No < 1 || s.ID > 99999999 || s.No > 99999999 || ids[s.ID] || nos[s.No] || s.Tags == nil || s.Files == nil || strings.TrimSpace(s.Title) == "" || len(s.Title) > 1200 || strings.ContainsAny(s.Title, "\r\n") {
			return nil, fmt.Errorf("invalid song %d", s.ID)
		}
		for _, k := range []string{"artist", "words", "composer", "arranger", "date", "title"} {
			if v := raw[i][k]; len(v) < 2 || v[0] != '"' {
				return nil, bad
			}
		}
		if s.Date != "" {
			layout := map[int]string{4: "2006", 7: "2006-01", 10: "2006-01-02"}[len(s.Date)]
			if _, e := time.Parse(layout, s.Date); layout == "" || e != nil {
				return nil, bad
			}
		}
		ids[s.ID] = true
		nos[s.No] = true
		for _, f := range s.Files {
			fn := strings.ToLower(f.Name)
			if !txt.MatchString(f.Name) || len(f.Name) > 255 || names[fn] || strings.TrimSpace(f.Label) == "" || strings.TrimSpace(f.Text) == "" || len(f.Text) > 1<<20 || strings.ContainsRune(f.Text, 0) {
				return nil, fmt.Errorf("invalid TXT #%d", s.ID)
			}
			names[fn] = true
		}
		for site, rows := range s.Videos {
			for _, v := range rows {
				if urls[site] == nil || !urls[site].MatchString(v.URL) {
					return nil, fmt.Errorf("invalid link #%d", s.ID)
				}
			}
		}
	}
	return a, nil
}
func plainPage(src []byte, songs []song) ([]byte, error) {
	before, tail, ok := strings.Cut(string(src), "</summary>")
	_, after, ok2 := strings.Cut(tail, "</details>")
	if !ok || !ok2 {
		return nil, fmt.Errorf("invalid HTML template")
	}
	var b strings.Builder
	b.WriteString(before + "</summary>")
	for _, s := range songs {
		title := fmt.Sprintf("%03d　%s", s.No, html.EscapeString(s.Title))
		b.WriteString("<div>")
		if len(s.Files) == 0 {
			b.WriteString(title + "　未収録")
		}
		for i, f := range s.Files {
			label := title
			if i > 0 {
				label = "　" + html.EscapeString(f.Label)
			}
			fmt.Fprintf(&b, `<a href="./data/lyrics/%s">%s</a>`, html.EscapeString(url.PathEscape(f.Name)), label)
		}
		b.WriteString("</div>")
	}
	b.WriteString("</details>" + after)
	return []byte(b.String()), nil
}
func atomicFile(r *os.Root, path string, data []byte) error {
	tmp := filepath.Join(filepath.Dir(path), ".write-"+rand.Text())
	f, e := r.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
	if e != nil {
		return e
	}
	defer r.Remove(tmp)
	_, e = f.Write(data)
	if e == nil {
		e = f.Sync()
	}
	if err := f.Close(); e == nil {
		e = err
	}
	if e != nil {
		return e
	}
	return r.Rename(tmp, path)
}

const backupDir = "data/backups/"
const pending = "data/.pending.json"
const lyricDir = "data/lyrics/"

type snapshot struct {
	Path    string
	Created []string
}

func isTxt(name string) bool {
	return strings.HasPrefix(name, lyricDir) && txt.MatchString(strings.TrimPrefix(name, lyricDir))
}
func recoverWrite(r *os.Root) error {
	info, err := r.ReadFile(pending)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	var snap snapshot
	if err != nil || json.Unmarshal(info, &snap) != nil || !regexp.MustCompile(`^data/backups/[0-9_-]+\.zip$`).MatchString(snap.Path) {
		return fmt.Errorf("invalid pending backup")
	}
	data, err := r.ReadFile(snap.Path)
	if err != nil {
		return err
	}
	z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return err
	}
	entries := map[string][]byte{}
	for _, f := range z.File {
		switch f.Name {
		case catalog, htmlFile, indexFile:
		default:
			if !isTxt(f.Name) {
				return fmt.Errorf("unknown backup path")
			}
		}
		b, e := f.Open()
		if e != nil {
			return e
		}
		value, e := io.ReadAll(b)
		b.Close()
		if e != nil {
			return e
		}
		entries[f.Name] = value
	}
	if _, e := parse(entries[catalog]); e != nil {
		return e
	}
	for _, path := range snap.Created {
		if !isTxt(path) {
			return fmt.Errorf("invalid rollback path")
		}
		if err = r.Remove(path); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	for path, value := range entries {
		if old, e := r.ReadFile(path); e == nil && bytes.Equal(old, value) {
			continue
		}
		if err = atomicFile(r, path, value); err != nil {
			return err
		}
	}
	return r.Remove(pending)
}
func lockFolder(r *os.Root, fn func() error) error {
	unlock, err := acquire(r)
	if err != nil {
		return err
	}
	defer unlock()
	if err = recoverWrite(r); err != nil {
		return err
	}
	return fn()
}
func fileMap(songs []song) map[string]string {
	out := map[string]string{}
	for _, s := range songs {
		for _, f := range s.Files {
			out[lyricDir+f.Name] = f.Text
		}
	}
	return out
}
func zipData(entries map[string][]byte) ([]byte, error) {
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	for name, data := range entries {
		h := &zip.FileHeader{Name: name, Method: zip.Deflate}
		h.SetMode(0644)
		h.SetModTime(time.Now())
		w, err := z.CreateHeader(h)
		if err != nil {
			return nil, err
		}
		if _, err = w.Write(data); err != nil {
			return nil, err
		}
	}
	if e := z.Close(); e != nil {
		return nil, e
	}
	return b.Bytes(), nil
}

var conflict = fmt.Errorf("conflict")
var invalid = fmt.Errorf("invalid change")

func commit(r *os.Root, req editRequest) ([]byte, error) {
	old, e := r.ReadFile(catalog)
	if e != nil {
		return nil, e
	}
	if revision(old) != req.Revision {
		return nil, conflict
	}
	prev, e := parse(old)
	if e != nil {
		return nil, e
	}
	var formatted bytes.Buffer
	if json.Indent(&formatted, req.Songs, "", "  ") != nil {
		return nil, invalid
	}
	data := append(formatted.Bytes(), '\n')
	next, e := parse(data)
	if e != nil {
		return nil, invalid
	}
	known := map[int]int{}
	for _, s := range next {
		known[s.ID] = s.No
	}
	missing := 0
	for _, s := range prev {
		if known[s.ID] == 0 {
			missing++
			if s.ID != req.Delete || req.Confirm != s.Title {
				return nil, invalid
			}
		} else if known[s.ID] != s.No {
			return nil, invalid
		}
	}
	if req.Delete != 0 && missing != 1 {
		return nil, invalid
	}
	idx, e := makeIndex(data, next)
	if e != nil {
		return nil, e
	}
	page, e := r.ReadFile(htmlFile)
	if e != nil {
		return nil, e
	}
	newHTML, e := plainPage(page, next)
	if e != nil {
		return nil, e
	}
	// The on-disk index may have been removed or corrupted while this tab was open.
	oldIdx, e := makeIndex(old, prev)
	if e != nil {
		return nil, e
	}
	backup := map[string][]byte{catalog: old, htmlFile: page, indexFile: oldIdx}
	before, after := fileMap(prev), fileMap(next)
	snap := snapshot{}
	snap.Path = backupDir + strings.ReplaceAll(time.Now().Format("20060102-150405.000000000"), ".", "-") + ".zip"
	for path, t := range before {
		f, err := r.Lstat(path)
		if err != nil || !f.Mode().IsRegular() {
			return nil, conflict
		}
		raw, err := r.ReadFile(path)
		if err != nil || string(raw) != t {
			return nil, conflict
		}
		backup[path] = raw
	}
	for path := range after {
		if _, ok := before[path]; !ok {
			if _, e = r.Lstat(path); !errors.Is(e, os.ErrNotExist) {
				return nil, conflict
			}
			snap.Created = append(snap.Created, path)
		}
	}
	archive, e := zipData(backup)
	if e != nil {
		return nil, e
	}
	if e = r.MkdirAll(backupDir, 0700); e != nil {
		return nil, e
	}
	if e = atomicFile(r, snap.Path, archive); e != nil {
		return nil, e
	}
	manifest, _ := json.Marshal(snap)
	if e = atomicFile(r, pending, manifest); e != nil {
		return nil, e
	}
	apply := func() error {
		for path, t := range after {
			if before[path] != t {
				if e := atomicFile(r, path, []byte(t)); e != nil {
					return e
				}
			}
		}
		for path := range before {
			if _, ok := after[path]; !ok {
				if e := r.Remove(path); e != nil {
					return e
				}
			}
		}
		if e := atomicFile(r, htmlFile, newHTML); e != nil {
			return e
		}
		if e := atomicFile(r, indexFile, idx); e != nil {
			return e
		}
		if e := atomicFile(r, catalog, data); e != nil {
			return e
		}
		return r.Remove(pending)
	}
	if err := apply(); err != nil {
		return nil, errors.Join(err, recoverWrite(r))
	}
	return idx, nil
}

type editRequest struct {
	Revision, Confirm string
	Delete            int
	Songs             json.RawMessage
}
type editor struct {
	sync.Mutex
	root     *os.Root
	sessions map[string]time.Time
}

func (m *editor) serve(w http.ResponseWriter, r *http.Request, origin string) {
	if r.Method != "POST" || r.Header.Get("Origin") != origin || r.Header.Get("X-Songbook") != "edit" || r.Header.Get("Content-Type") != "application/json" {
		w.WriteHeader(403)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	m.Lock()
	defer m.Unlock()
	now := time.Now()
	for k, t := range m.sessions {
		if !now.Before(t) {
			delete(m.sessions, k)
		}
	}
	if r.URL.Path == "/edit/unlock" {
		if len(m.sessions) >= 64 {
			w.WriteHeader(429)
			return
		}
		key := rand.Text()
		m.sessions[key] = now.Add(30 * time.Minute)
		json.NewEncoder(w).Encode(map[string]string{"key": key})
		return
	}
	key := r.Header.Get("X-Edit-Key")
	if _, ok := m.sessions[key]; !ok {
		w.WriteHeader(403)
		return
	}
	if r.URL.Path == "/edit/lock" {
		delete(m.sessions, key)
		w.WriteHeader(204)
		return
	}
	if r.URL.Path != "/edit/commit" {
		w.WriteHeader(404)
		return
	}
	var req editRequest
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 34<<20))
	if err != nil || json.Unmarshal(raw, &req) != nil {
		w.WriteHeader(400)
		return
	}
	var idx []byte
	err = lockFolder(m.root, func() error { var e error; idx, e = commit(m.root, req); return e })
	if err != nil {
		switch {
		case errors.Is(err, conflict):
			w.WriteHeader(409)
		case errors.Is(err, invalid):
			w.WriteHeader(422)
		default:
			fmt.Fprintln(os.Stderr, err)
			w.WriteHeader(500)
		}
		return
	}
	m.sessions[key] = time.Now().Add(30 * time.Minute)
	w.Write(idx)
}
