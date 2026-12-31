package main

import (
	"bytes"
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"os"
	"regexp"
	"strings"
	"unicode/utf16"
)

//go:embed lines.json
var linesData []byte

//go:embed readings.json
var readingsData []byte

//go:embed hanzi.json
var hanziData json.RawMessage

//go:embed search-terms.txt
var dictionary string

type edge [3]json.RawMessage
type word struct {
	from, to int
	reading  string
}

const indexFile = "data/search-index.json"
const catalog = "data/catalog.json"
const htmlFile = "index.html"

var header = regexp.MustCompile("(?s)^[^\n]{0,150}\n(?:[-ー]{6,}[\\s\\p{Zs}]*\n|\nBPM=[0-9]{1,3}\n作詞).{0,800}?\n[-ー]{6,}[\\s\\p{Zs}]*\n")
var validReading = regexp.MustCompile("^[ぁ-ゖー]+$")

func lyricBody(s string) string {
	s = strings.Trim(strings.TrimSpace(strings.ReplaceAll(strings.ReplaceAll(s, "\r\n", "\n"), "\r", "\n")), "\ufeff")
	return header.ReplaceAllString(strings.TrimSpace(s), "")
}
func stamp(u []uint16) string {
	h := uint32(2166136261)
	for _, v := range u {
		h = (h ^ uint32(v)) * 16777619
	}
	return fmt.Sprintf("%d-%d", len(u), h)
}
func revision(data []byte) string { return fmt.Sprintf("%x", sha256.Sum256(data)) }

type lineTokens struct {
	native    map[int]string
	boundary  []byte
	particles []int
	extra     []word
}

func tokenize(line string, n int, seed map[string]edge, known map[string]string) (lineTokens, error) {
	var l lineTokens
	if row, ok := seed[stamp(utf16.Encode([]rune(line)))]; ok {
		if json.Unmarshal(row[0], &l.boundary) != nil || json.Unmarshal(row[1], &l.particles) != nil || len(l.boundary) != n/8+1 {
			return l, fmt.Errorf("invalid seed")
		}
		var notes [][]json.RawMessage
		if err := json.Unmarshal(row[2], &notes); err != nil {
			return l, err
		}
		for _, v := range notes {
			var w word
			if len(v) != 3 || json.Unmarshal(v[0], &w.from) != nil || json.Unmarshal(v[1], &w.to) != nil || json.Unmarshal(v[2], &w.reading) != nil || w.from < 0 || w.to > n || w.to <= w.from {
				return l, fmt.Errorf("bad reading offset")
			}
			l.extra = append(l.extra, w)
		}
		return l, nil
	}
	l.boundary = make([]byte, n/8+1)
	set := func(i int) { l.boundary[i>>3] |= 1 << (i & 7) }
	set(0)
	set(n)
	if n == 0 {
		return l, nil
	}
	return segment(line, known, l)
}
func makeIndex(data []byte, songs []song) ([]byte, error) {
	var seed map[string]edge
	var known map[string]string
	if json.Unmarshal(linesData, &seed) != nil || json.Unmarshal(readingsData, &known) != nil {
		return nil, fmt.Errorf("invalid search dictionary")
	}
	d, err := morphology()
	if err != nil {
		return nil, err
	}
	mx := morphIndex{Fields: map[string][]int{}, ids: map[lexeme]int{}}
	indexed := map[string]bool{}
	for _, s := range songs {
		indexed[s.Title] = true
		indexed[s.Alias] = true
		for _, f := range s.Files {
			indexed[lyricBody(f.Text)] = true
		}
	}
	cache := map[string]lineTokens{}
	edges := map[string]any{}
	seen := map[string]string{}
	extra := map[string]any{}
	add := func(text string) error {
		if text == "" {
			return nil
		}
		u := utf16.Encode([]rune(text))
		id := stamp(u)
		if old, ok := seen[id]; ok {
			if old != text {
				return fmt.Errorf("duplicate field key")
			}
			return nil
		}
		seen[id] = text
		b := make([]byte, len(u)/8+1)
		particles := []int{}
		notes := map[int]any{}
		offset := 0
		for _, line := range strings.Split(text, "\n") {
			n := len(utf16.Encode([]rune(line)))
			row, ok := cache[line]
			if !ok {
				var err error
				row, err = tokenize(line, n, seed, known)
				if err != nil {
					return err
				}
				cache[line] = row
			}
			for i := 0; i <= n; i++ {
				if row.boundary[i>>3]&(1<<(i&7)) != 0 {
					p := offset + i
					b[p>>3] |= 1 << (p & 7)
				}
			}
			for _, p := range row.particles {
				particles = append(particles, offset+p)
			}
			for _, w := range row.extra {
				notes[offset+w.from] = []any{offset + w.to, w.reading}
			}
			if indexed[text] {
				mx.addLine(d, id, line, offset, row)
			}
			offset += n + 1
		}
		edges[id] = []any{base64.StdEncoding.EncodeToString(b), particles}
		if len(notes) > 0 {
			extra[id] = notes
		}
		return nil
	}
	count := 0
	for _, s := range songs {
		values := []string{s.Title, s.Alias, s.Release, s.Artist, s.Words, s.Composer, s.Arranger}
		values = append(values, s.Tags...)
		for _, v := range s.Versions {
			values = append(values, v.Artist, v.Words, v.Composer, v.Arranger)
		}
		for _, f := range s.Files {
			values = append(values, lyricBody(f.Text))
			count++
		}
		for _, v := range values {
			if err := add(v); err != nil {
				return nil, err
			}
		}
	}
	return json.Marshal(map[string]any{"schema": 1, "morph": mx, "revision": revision(data), "songs": len(songs), "files": count, "edges": edges, "supplement": extra, "readings": known, "forms": hanziData, "terms": dictionary})
}
func ensureIndex(root *os.Root, force bool) (int, error) {
	data, err := root.ReadFile(catalog)
	if err != nil {
		return 0, err
	}
	songs, err := parse(data)
	if err != nil {
		return 0, err
	}
	out, err := makeIndex(data, songs)
	if err != nil {
		return 0, err
	}
	if prev, e := root.ReadFile(indexFile); force || e != nil || !bytes.Equal(prev, out) {
		if err = atomicFile(root, indexFile, out); err != nil {
			return 0, err
		}
	}
	return len(songs), nil
}
