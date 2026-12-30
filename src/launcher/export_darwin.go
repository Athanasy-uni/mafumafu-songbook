package main

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"reflect"
	"time"
)

// Export the local songbook. Never include backups or change the signed app.
func bookExporter(r *os.Root) http.HandlerFunc {
	return func(w http.ResponseWriter, req *http.Request) {
		input, err := io.ReadAll(http.MaxBytesReader(w, req.Body, 32<<20))
		if err != nil {
			w.WriteHeader(400)
			return
		}
		var dst bytes.Buffer
		err = lockFolder(r, func() error {
			data, e := r.ReadFile(catalog)
			if e != nil {
				return e
			}
			var a, b any
			if json.Unmarshal(input, &a) != nil || json.Unmarshal(data, &b) != nil || !reflect.DeepEqual(a, b) {
				return conflict
			}
			songs, e := parse(data)
			if e != nil {
				return e
			}
			idx, e := makeIndex(data, songs)
			if e != nil {
				return e
			}
			page, e := r.ReadFile(htmlFile)
			if e != nil {
				return e
			}
			page, e = plainPage(page, songs)
			if e != nil {
				return e
			}
			archive := zip.NewWriter(&dst)
			add := func(name string, raw []byte, mode os.FileMode) error {
				h := &zip.FileHeader{Name: "mafumafu-songbook-local/" + name, Method: zip.Deflate}
				h.SetMode(mode)
				h.SetModTime(time.Now())
				entry, e := archive.CreateHeader(h)
				if e != nil {
					return e
				}
				_, e = entry.Write(raw)
				return e
			}
			for n, v := range map[string][]byte{catalog: data, indexFile: idx, htmlFile: page} {
				if e = add(n, v, 0644); e != nil {
					return e
				}
			}
			for n, t := range fileMap(songs) {
				if e = add(n, []byte(t), 0644); e != nil {
					return e
				}
			}
			for _, name := range []string{"README.txt", "TERMS.txt", "data/songbook.js", "data/common.js", "data/images/paper.png", "data/repair-index.command", "Songbook.app/Contents/Info.plist", "Songbook.app/Contents/Resources/Book.icns", "Songbook.app/Contents/MacOS/Songbook", "Songbook.app/Contents/_CodeSignature/CodeResources"} {
				raw, e := r.ReadFile(name)
				if e != nil {
					return e
				}
				st, e := r.Stat(name)
				if e != nil {
					return e
				}
				if e = add(name, raw, st.Mode().Perm()); e != nil {
					return e
				}
			}
			return archive.Close()
		})
		if err == conflict {
			w.WriteHeader(409)
			return
		}
		if err != nil {
			w.WriteHeader(500)
			return
		}
		w.Header().Set("Content-Type", "application/zip")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Disposition", "attachment")
		w.Write(dst.Bytes())
	}
}
