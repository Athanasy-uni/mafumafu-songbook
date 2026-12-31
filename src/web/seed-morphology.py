"""Developer tool. Precompute Sudachi C positions for unchanged lines, not whole songs."""
import json,re
from pathlib import Path
from functools import lru_cache
from collections import defaultdict
from sudachipy import Dictionary,Tokenizer
from importlib.metadata import version

root=Path(__file__).resolve().parents[1]
dictionary=Dictionary()
t=dictionary.create()
header=re.compile(r'^[^\n]{0,150}\n(?:[-ー]{6,}\s*\n|\nBPM=[0-9]{1,3}\n作詞)[\s\S]{0,800}?\n[-ー]{6,}\s*\n')
def fields():
    for s in json.loads((root.parent/'data/catalog.json').read_text(encoding='utf8')):
        yield s['title']
        yield s.get('alias','')
        for f in s['files']:
            yield header.sub('',f['text'].replace('\r\n','\n').replace('\r','\n').strip().lstrip('\ufeff').strip(),count=1)
def stamp(line):
    u=line.encode('utf-16-le')
    h=2166136261
    for n in range(0,len(u),2):
        h=((h^(u[n]+256*u[n+1]))*16777619)&0xffffffff
    return str(len(u)//2)+'-'+str(h)
def hira(s):
    return ''.join(chr(ord(c)-96) if 'ァ'<=c<='ヶ' else c for c in s)
@lru_cache(None)
def read(base):
    return ''.join(hira(x.reading_form()) for x in t.tokenize(base,Tokenizer.SplitMode.C))

entries={}
lines={}
seen={}
known=defaultdict(set)
for line in dict.fromkeys(line for text in fields() for line in text.split('\n') if line):
    key=stamp(line)
    assert key not in seen
    seen[key]=line
    offsets=[0]
    for c in line: offsets.append(offsets[-1]+1+(ord(c)>65535))
    row=[]
    for m in t.tokenize(line,Tokenizer.SplitMode.C):
        pos=m.part_of_speech()[0]
        w=m.surface()
        if pos not in ('名詞','代名詞','形状詞','動詞','形容詞','副詞','感動詞','接尾辞') or not re.search('[ぁ-ゖァ-ヺ一-鿿]',w):continue
        base,norm,y=m.dictionary_form(),m.normalized_form(),hira(m.reading_form())
        # Only normalize content words; never collapse grammatical particles or Latin text.
        if not re.fullmatch('[ぁ-ゖー]+',y):continue
        verb=pos in ('動詞','形容詞')
        # The reading of an uninflected homograph belongs to its local sense.
        ry=read(base) if verb and base!=w else y
        row.extend((offsets[m.begin()],offsets[m.end()],entries.setdefault((base,norm,ry,y,pos,read(norm) if verb and norm!=base else ry),len(entries))))
        known[w].add(row[-1])
    lines[key]=row
# Verify additional endings of attested verbs against the same dictionary.
# Keep these in the launcher only, never copy the full dictionary to the app.
attested={base for base,_,_,_,pos,_ in entries if pos in ('動詞','形容詞') and re.search('[一-鿿]',base)}
original=set(known)
for base in sorted(attested):
    for end in ('',*'いうえおかきけこがぎげごさしせそたちてとなにねのばびべぼまみめもらりれろわっんく', 'かっ','よう','ろう','かった'):
        surface=base[:-1]+end
        if len(surface)<2 or surface in original:continue
        for m in dictionary.lookup(surface):
            pos=m.part_of_speech()[0]
            if m.dictionary_form()!=base or pos not in ('動詞','形容詞'): continue
            norm=m.normalized_form()
            x=(base,norm,read(base),hira(m.reading_form()),pos,read(norm))
            known[surface].add(entries.setdefault(x,len(entries)))
# Unseen lines reuse unambiguous forms after native segmentation.
data=dict(sudachi=version('SudachiPy'),dictionary=version('SudachiDict-core'),entries=list(entries),
          lines=lines,forms={w:sorted(ids) for w,ids in known.items()})
(root/'launcher/morph-seed.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n',encoding='utf8')
print(len(lines),len(entries),len(known))
