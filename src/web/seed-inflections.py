"""Refresh the offline verb/adjective lexicon with the research environment's Sudachi."""
from collections import defaultdict
import json
from pathlib import Path
import re
from sudachipy import Dictionary, Tokenizer

HERE = Path(__file__).resolve().parent
SONGS = HERE.parents[1] / "data" / "catalog.json"
TOKEN = re.compile(r"[一-鿿][ぁ-ゖ]*")
HEADER = re.compile(r"^[^\n]{0,150}\n(?:[-ー]{6,}\s*\n|\nBPM=[0-9]{1,3}\n作詞)[\s\S]{0,800}?\n[-ー]{6,}\s*\n")
tokenizer = Dictionary().create()


def fields():
    for song in json.loads(SONGS.read_text(encoding="utf-8")):
        yield song["title"]
        if song.get("alias"):
            yield song["alias"]
        for file in song["files"]:
            text = file["text"].replace("\r\n", "\n").replace("\r", "\n").strip()
            yield HEADER.sub("", text, count=1)


def field_key(text):
    # Same UTF-16 field key as search-engine.js, used for ambiguous forms only.
    data = text.encode("utf-16-le")
    stamp = 2166136261
    for i in range(0, len(data), 2):
        stamp = ((stamp ^ (data[i] + 256 * data[i+1])) * 16777619) & 0xffffffff
    return f"{len(data)//2}-{stamp}"


# Only use reviewed combinations. A surface can have unrelated readings in
# compounds or as a different part of speech (済み, 越し, 来, ...).
reviewed = {
    ("出", "デ"): "で", ("来", "コ"): "こ", ("止ま", "ヤマ"): "や",
    ("指さ", "ササ"): "さ", ("越し", "コシ"): "こ", ("好い", "スイ"): "す",
    ("済み", "スミ"): "す", ("弾け", "ハジケ"): "はじ",
}
corrections = defaultdict(dict)
forms = defaultdict(set)
positions = defaultdict(list)
for text in dict.fromkeys(fields()):
    key = field_key(text)
    offset = 0
    for line in text.split("\n"):
        for token in tokenizer.tokenize(line, Tokenizer.SplitMode.C):
            word = token.surface()
            if not TOKEN.fullmatch(word):
                continue
            # Avoid reading 今生 as a unit when the following verb is 生きる.
            if word == "今" and line.startswith("今生き", token.begin()):
                start = offset + len(line[:token.begin()].encode("utf-16-le")) // 2
                corrections[key][start] = "いま"
            inflects = token.part_of_speech()[0] in ("動詞", "形容詞")
            forms[word].add(inflects)
            if inflects:
                start = offset + len(line[:token.begin()].encode("utf-16-le")) // 2
                positions[word].append((key, start))
                reading = reviewed.get((word, token.reading_form()))
                if word == "弾ける" and line.startswith(("弾ける想い", "弾ける精巧"), token.begin()):
                    reading = "はじ"
                if reading:
                    corrections[key][start] = reading
        offset += len(line.encode("utf-16-le")) // 2 + 1

# Unknown contexts may reuse an unambiguous form, never an ambiguous noun.
known = sorted(w for w, kinds in forms.items() if kinds == {True})
context = defaultdict(list)
for word, kinds in forms.items():
    if len(kinds) > 1:
        for key, start in positions[word]:
            context[key].append(start)
data = {"forms": known, "corrections": corrections, "context": {k: sorted(v) for k, v in context.items()}}
(HERE / "inflections.json").write_text(json.dumps(data, ensure_ascii=False, sort_keys=True,
    separators=(",", ":")) + "\n", encoding="utf-8")
print(len(known), "forms,", sum(map(len, context.values())), "contextual occurrences")
