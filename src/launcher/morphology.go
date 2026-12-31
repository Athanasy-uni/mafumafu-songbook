package main

import (
	_ "embed"
	"encoding/json"
	"strings"
	"sync"
	"unicode/utf16"
)

//go:embed morph-seed.json
var morphSeed []byte

// dictionary form, normalized form, base reading, contextual reading, POS, normalized reading
type lexeme [6]string
type morphData struct {
	Entries []lexeme
	Lines   map[string][]int
	Forms   map[string][]int
}

var morphology = sync.OnceValues(func() (*morphData, error) {
	var d morphData
	if err := json.Unmarshal(morphSeed, &d); err != nil {
		return nil, err
	}
	return &d, nil
})

type morphIndex struct {
	Entries []lexeme         `json:"entries"`
	Fields  map[string][]int `json:"fields"`
	ids     map[lexeme]int
}

// Only include words used by the current catalogue. Ranges are UTF-16, like the DOM.
func (m *morphIndex) put(id string, a, b int, x lexeme) {
	key, ok := m.ids[x]
	if !ok {
		key = len(m.Entries)
		m.ids[x] = key
		m.Entries = append(m.Entries, x)
	}
	m.Fields[id] = append(m.Fields[id], a, b, key)
}
func (m *morphIndex) addLine(d *morphData, id, line string, offset int, row lineTokens) {
	if line == "" {
		return
	}
	u := utf16.Encode([]rune(line))
	if items, ok := d.Lines[stamp(u)]; ok {
		for i := 0; i < len(items); i += 3 {
			m.put(id, offset+items[i], offset+items[i+1], d.Entries[items[i+2]])
		}
		return
	}
	// New text: intersect the platform's word boundaries and reading with known forms.
	start := 0
	for end := 1; end <= len(u); end++ {
		if row.boundary[end>>3]&(1<<(end&7)) == 0 {
			continue
		}
		w := string(utf16.Decode(u[start:end]))
		y := row.native[start]
		ids := d.Forms[w]
		// A lone kana in new material is just as likely to be a particle.
		if end-start == 1 && u[start] >= 0x3040 && u[start] <= 0x30ff {
			start = end
			continue
		}
		var choice lexeme
		ambiguous := false
		for _, n := range ids {
			e := d.Entries[n]
			if len(ids) > 1 && y != "" && y != e[3] {
				continue
			}
			if choice[0] != "" && (choice[0] != e[0] || choice[1] != e[1] || choice[3] != e[3]) {
				ambiguous = true
				break
			}
			choice = e
		}
		// A following auxiliary distinguishes the stem in 届けたい from
		// the standalone imperative 届け. Restrict this to known candidates.
		if ambiguous {
			tail := string(utf16.Decode(u[end:min(end+3, len(u))]))
			for _, k := range []string{"た", "て", "ず", "な", "ま", "られ", "よう"} {
				if !strings.HasPrefix(tail, k) {
					continue
				}
				for _, n := range ids {
					e := d.Entries[n]
					if e[4] == "動詞" && e[0] == w+"る" && (y == "" || e[3] == y) {
						choice = e
						ambiguous = false
						break
					}
				}
				break
			}
			if ambiguous && len(ids) > 1 {
				same := true
				for _, n := range ids {
					e := d.Entries[n]
					if e[1] != choice[1] || e[3] != choice[3] {
						same = false
						break
					}
				}
				if same {
					choice[0] = choice[1]
					choice[2] = choice[5]
					ambiguous = false
				}
			}
		}
		if ambiguous || choice[0] == "" {
			choice = lexeme{w, w, y, y, "", y}
		}
		if choice[0] != "" && choice[3] != "" {
			m.put(id, offset+start, offset+end, choice)
		}
		start = end
	}
}
