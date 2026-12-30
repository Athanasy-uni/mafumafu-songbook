// Offline songbook launcher. Only bundled resources are served on loopback.
package main

import (
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

var published = regexp.MustCompile(`^(index[.]html|(README|TERMS)[.]txt|data/((songbook|common)[.]js|(catalog|search-index)[.]json|images/paper[.]png))$`)
var types = map[string]string{".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".txt": "text/plain; charset=utf-8"}
var ping = regexp.MustCompile("^/(active|leave)/[0-9a-f]{24}$")

type tabState struct {
	seen   time.Time
	reader bool
}

type lifetime struct {
	sync.Mutex
	pages      map[string]tabState
	readerLeft time.Time
	deadline   time.Time
}

func (l *lifetime) readerState() (active bool, left time.Time) {
	l.Lock()
	defer l.Unlock()
	for _, tab := range l.pages {
		if tab.reader {
			return true, l.readerLeft
		}
	}
	return false, l.readerLeft
}
func (l *lifetime) touch(path string, reader bool) {
	l.Lock()
	defer l.Unlock()
	now := time.Now()
	if ping.MatchString(path) {
		key := path[len(path)-24:]

		if strings.HasPrefix(path, "/active/") {
			l.pages[key] = tabState{now, reader}
		} else {
			if reader {
				l.readerLeft = now
			}
			delete(l.pages, key)
		}
		l.deadline = now.Add(25 * time.Second)
	} else if strings.HasSuffix(path, ".html") || path == "/" {
		l.deadline = now.Add(2 * time.Minute)
	}
}
func (l *lifetime) done(now time.Time) bool {
	l.Lock()
	defer l.Unlock()
	for k, t := range l.pages {
		if now.Sub(t.seen) > 30*time.Minute {
			delete(l.pages, k)
		}
	}
	return len(l.pages) == 0 && now.After(l.deadline)
}

// Only serve published paths from one book at a time.
func openBook(dir string) (*os.Root, string, error) {
	files, err := os.OpenRoot(dir)
	if err != nil {
		return nil, "", err
	}
	if st, err := files.Stat(htmlFile); err == nil && st.Mode().IsRegular() {
		return files, htmlFile, nil
	}
	files.Close()
	return nil, "", fmt.Errorf("「data」と HTML を含むフォルダ全体を展開し、その中から起動してください。")
}

// Finder can send a second open event to the running process. macOS
// installs its native event loop here, while command-line mode bypasses it.
var interactiveLoop func(root string, life *lifetime, open func() error, serve func() error) error

// A new launch uses a different loopback port. Keep only the language code
// in the local user's configuration, outside the book and any exported ZIP.
func languageFile() string {
	dir, err := os.UserConfigDir()
	if err != nil || dir == "" {
		return ""
	}
	return filepath.Join(dir, "MafumafuSongbookPublic", "language.txt")
}
func validLang(code string) bool { return code == "ja" || code == "zh" || code == "en" }
func readLang(file string) string {
	b, err := os.ReadFile(file)
	if err == nil && validLang(strings.TrimSpace(string(b))) {
		return strings.TrimSpace(string(b))
	}
	return ""
}
func saveLang(file, code string) error {
	if file == "" || !validLang(code) {
		return fmt.Errorf("invalid language or path")
	}
	dir := filepath.Dir(file)
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	temp, err := os.CreateTemp(dir, "language-*.tmp")
	if err != nil {
		return err
	}
	defer os.Remove(temp.Name())
	_, err = temp.WriteString(code + "\n")
	closeErr := temp.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(temp.Name(), file)
}

func run() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	interactive := len(os.Args) < 2 || os.Args[1] != "--no-browser"
	files, home, err := locateBook(filepath.Dir(exe), interactive)
	if err != nil || files == nil {
		return err
	}
	defer files.Close()
	repair := len(os.Args) > 1 && os.Args[1] == "--repair-index"
	var total int
	err = lockFolder(files, func() error {
		var e error
		total, e = ensureIndex(files, repair)
		return e
	})
	if err != nil {
		return fmt.Errorf("検索索引を更新できません。歌詞データと書き込み権限をご確認ください。%w", err)
	}
	if repair {
		fmt.Printf("search-index.json を再作成しました。%d 曲。Updated %d songs.\n", total, total)
		return nil
	}
	edit := &editor{root: files, sessions: map[string]time.Time{}}
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return err
	}
	defer listener.Close()
	addr := listener.Addr().String()
	origin := "http://" + addr
	life := lifetime{pages: make(map[string]tabState), deadline: time.Now().Add(2 * time.Minute)}
	export := bookExporter(files)
	preferences := languageFile()
	handler := func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr || (r.Header.Get("Origin") != "" && r.Header.Get("Origin") != origin) || (r.Header.Get("Sec-Fetch-Site") == "cross-site" && r.Header.Get("Sec-Fetch-Mode") != "navigate") {
			w.WriteHeader(403)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/edit/") {
			edit.serve(w, r, origin)
			return
		}
		if r.URL.Path == "/language" && r.Method == "POST" {
			if r.Header.Get("Origin") != origin || r.Header.Get("X-Songbook") != "language" {
				w.WriteHeader(403)
				return
			}
			code := r.Header.Get("X-Songbook-Language")
			if !validLang(code) {
				w.WriteHeader(400)
				return
			}
			if saveLang(preferences, code) != nil {
				w.WriteHeader(500)
				return
			}
			w.WriteHeader(204)
			return
		}
		if export != nil && r.URL.Path == "/save-book" && r.Method == "POST" {
			if r.Header.Get("Origin") != origin || r.Header.Get("X-Songbook") != "save" || r.Header.Get("Content-Type") != "application/json" {
				w.WriteHeader(403)
				return
			}
			export(w, r)
			return
		}
		if r.Method != "GET" && r.Method != "HEAD" {
			w.WriteHeader(405)
			return
		}
		h := w.Header()
		h.Set("Cache-Control", "no-store")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("X-Frame-Options", "DENY")
		h.Set("X-Songbook", "local")
		path := r.URL.Path
		if ping.MatchString(path) && r.Header.Get("X-Songbook") == "page" {
			life.touch(path, r.Header.Get("X-Songbook-View") != "other")
			w.WriteHeader(204)
			return
		}
		name := strings.TrimPrefix(path, "/")
		if path == "/" {
			name = home
		}
		if !published.MatchString(name) && !isTxt(name) {
			http.NotFound(w, r)
			return
		}
		f, e := files.Open(filepath.FromSlash(name))
		if e != nil {
			http.NotFound(w, r)
			return
		}
		defer f.Close()
		st, e := f.Stat()
		if e != nil || !st.Mode().IsRegular() {
			http.NotFound(w, r)
			return
		}
		life.touch(path, false)
		kind := types[filepath.Ext(name)]
		if kind == "" {
			kind = "application/octet-stream"
			h.Set("Content-Disposition", "attachment")
		}
		if name == catalog || name == indexFile {
			data, e := io.ReadAll(f)
			if e != nil {
				w.WriteHeader(500)
				return
			}
			if name == catalog {
				h.Set("X-Revision", revision(data))
				h.Set("X-Songbook-Language", readLang(preferences))
			}
			h.Set("Content-Type", kind)
			w.Write(data)
			return
		}
		h.Set("Content-Type", kind)
		http.ServeContent(w, r, name, st.ModTime(), f)
	}
	server := &http.Server{Handler: http.HandlerFunc(handler), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second, WriteTimeout: 60 * time.Second, MaxHeaderBytes: 32768}
	go func() {
		for {
			time.Sleep(2 * time.Second)
			if life.done(time.Now()) {
				server.Close()
				return
			}
		}
	}()
	fmt.Println(origin + "/")
	serve := func() error {
		if err := server.Serve(listener); err != http.ErrServerClosed {
			return err
		}
		return nil
	}
	if interactive {
		open := func() error {
			// A tab may have just closed. Allow time for a new one to load.
			life.touch("/", false)
			return openURL(origin + "/")
		}
		if interactiveLoop != nil {
			return interactiveLoop(origin+"/", &life, open, serve)
		}
		if err := open(); err != nil {
			return err
		}
	}
	return serve()
}
func main() {
	if err := run(); err != nil {
		if len(os.Args) > 1 {
			fmt.Fprintln(os.Stderr, err)
		} else {
			alert(err.Error())
		}
		os.Exit(1)
	}
}
