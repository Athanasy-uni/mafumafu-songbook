package main

import (
	"encoding/json"
	"testing"
	"unicode/utf16"
)

func TestNewInflections(t *testing.T) {
	const raw = "🪐足りない言葉で死んだ花を届けたい\n二度と死なない"
	var songs []song
	if err := json.Unmarshal([]byte(`[{"id":1,"title":"追加","files":[{"text":"🪐足りない言葉で死んだ花を届けたい\n二度と死なない"}]}]`), &songs); err != nil {
		t.Fatal(err)
	}
	data, err := makeIndex(nil, songs)
	if err != nil {
		t.Fatal(err)
	}
	var m struct{ Morph morphIndex }
	if err = json.Unmarshal(data, &m); err != nil {
		t.Fatal(err)
	}
	u := utf16.Encode([]rune(raw))
	found := map[string]string{}
	r := m.Morph.Fields[stamp(u)]
	for i := 0; i < len(r); i += 3 {
		found[string(utf16.Decode(u[r[i]:r[i+1]]))] = m.Morph.Entries[r[i+2]][1]
	}
	for form, base := range map[string]string{"足り": "足りる", "死ん": "死ぬ", "届け": "届ける", "死な": "死ぬ"} {
		if found[form] != base {
			t.Errorf("%s: want %s in %#v", form, base, found)
		}
	}
}
