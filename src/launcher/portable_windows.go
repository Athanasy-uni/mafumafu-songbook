package main

import (
	_ "embed"
	"encoding/json"
	"strings"
	"sync"
	"unicode"
	"unicode/utf16"
)

//go:embed supplement.json
var lexicon []byte
var initReadings = sync.OnceValue(func() map[string]string {
	var words map[string]string
	if err := json.Unmarshal(lexicon, &words); err != nil {
		panic(err)
	}
	// Common place names omitted by the proper-name filter on the compact word list.
	for k, v := range map[string]string{
		"北海道": "ほっかいどう", "青森": "あおもり", "岩手": "いわて", "宮城": "みやぎ", "秋田": "あきた", "山形": "やまがた", "福島": "ふくしま",
		"茨城": "いばらき", "栃木": "とちぎ", "群馬": "ぐんま", "埼玉": "さいたま", "千葉": "ちば", "東京": "とうきょう", "神奈川": "かながわ",
		"新潟": "にいがた", "富山": "とやま", "石川": "いしかわ", "福井": "ふくい", "山梨": "やまなし", "長野": "ながの", "岐阜": "ぎふ", "静岡": "しずおか", "愛知": "あいち",
		"三重": "みえ", "滋賀": "しが", "京都": "きょうと", "大阪": "おおさか", "兵庫": "ひょうご", "奈良": "なら", "和歌山": "わかやま",
		"鳥取": "とっとり", "島根": "しまね", "岡山": "おかやま", "広島": "ひろしま", "山口": "やまぐち", "徳島": "とくしま", "香川": "かがわ", "愛媛": "えひめ", "高知": "こうち",
		"福岡": "ふくおか", "佐賀": "さが", "長崎": "ながさき", "熊本": "くまもと", "大分": "おおいた", "宮崎": "みやざき", "鹿児島": "かごしま", "沖縄": "おきなわ",
		"札幌": "さっぽろ", "横浜": "よこはま", "名古屋": "なごや", "大阪駅": "おおさかえき", "渋谷": "しぶや", "新宿": "しんじゅく", "池袋": "いけぶくろ", "秋葉原": "あきはばら", "浅草": "あさくさ", "鎌倉": "かまくら", "江ノ島": "えのしま",
	} {
		if words[k] == "" {
			words[k] = v
		}
	}
	return words
})

func latinOrDigit(c rune) bool { return unicode.In(c, unicode.Latin, unicode.Nd) }
func katakana(c rune) bool     { return unicode.Is(unicode.Katakana, c) || c == 'ー' || c == 'ｰ' }

// Use the longest dictionary entry for unseen text. Keep Latin words intact.
// Positions refer to UTF-16 units, matching browser ranges and the reference data.
func segment(line string, known map[string]string, l lineTokens) (lineTokens, error) {
	set := func(i int) { l.boundary[i>>3] |= 1 << (i & 7) }
	if units, ok := nativeWords(line); ok {
		u := utf16.Encode([]rune(line))
		l.native = make(map[int]string)
		for _, v := range units {
			set(v.from)
			set(v.to)
			surface := string(utf16.Decode(u[v.from:v.to]))
			if v.to-v.from == 1 && strings.Contains("のにはへをともがでやか", surface) {
				l.particles = append(l.particles, v.from)
			}
			if validReading.MatchString(v.reading) {
				l.native[v.from] = v.reading
				if known[surface] == "" && strings.IndexFunc(surface, func(r rune) bool { return r >= 0x3400 && r <= 0x9fff }) >= 0 {
					l.extra = append(l.extra, v)
				}
			}
		}
		return l, nil
	}
	extra := initReadings()
	d, err := morphology()
	if err != nil {
		return l, err
	}
	chars := []rune(line)
	pos := 0
	for i := 0; i < len(chars); {
		c := chars[i]
		end := i + 1
		y := ""
		switch {
		case latinOrDigit(c):
			for end < len(chars) && latinOrDigit(chars[end]) {
				end++
			}
		case katakana(c):
			for end < len(chars) && katakana(chars[end]) {
				end++
			}
		case unicode.Is(unicode.Han, c) || unicode.Is(unicode.Hiragana, c):
			for k := min(i+10, len(chars)); k > i; k-- {
				w := string(chars[i:k])
				if ids := d.Forms[w]; k-i >= 2 && len(ids) > 0 && (d.Entries[ids[0]][4] == "動詞" || d.Entries[ids[0]][4] == "形容詞") {
					end = k
					y = d.Entries[ids[0]][3]
					break
				}
				if known[w] != "" {
					end = k
					break
				}
				if k-i <= 3 && extra[w] != "" {
					y = extra[w]
					end = k
					break
				}
			}
		}
		from := pos
		for _, r := range chars[i:end] {
			pos += utf16.RuneLen(r)
		}
		l.boundary[pos>>3] |= 1 << (pos & 7)
		if end == i+1 && strings.ContainsRune("のにはへをともがでやか", c) {
			l.particles = append(l.particles, from)
		}
		if y != "" && validReading.MatchString(y) {
			l.extra = append(l.extra, word{from, pos, y})
		}
		i = end
	}
	return l, nil
}
