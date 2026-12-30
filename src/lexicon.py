"""Build-time only: offline supplementary lookup table, SudachiDict-core 20260723."""
from pathlib import Path
from sudachipy import dictionary
import re,json
root=Path(__file__).parent/'launcher'
known=json.loads((root/'readings.json').read_bytes())
chars=set(c for k in known for c in k if '一'<=c<='龯')
for i in range(0xb0,0xd0):
 for j in range(0xa1,0xff):
  chars.update(bytes([i,j]).decode('euc_jp','ignore'))
dic=dictionary.Dictionary()
tok=dic.create()
def candidates():
 for a in sorted(chars):
  yield a
  for b in sorted(chars):
   yield a+b
  yield a+'々'
  for end in 'うくぐすつぬぶむるいえるたい':
   yield a+end
extra={}
for t in candidates():
 if t in known: continue
 matches=dic.lookup(t)
 if not matches: continue
 if len(t)>1 and not any(m.part_of_speech()[2] not in ('人名','地名') for m in matches):continue
 w=tok.tokenize(t)
 if len(w)!=1:continue
 kana=''.join(chr(ord(c)-96) if 'ァ'<=c<='ヶ' else c for c in w[0].reading_form())
 if re.fullmatch('[ぁ-ゖー]+',kana):extra[t]=kana
print(len(chars),len(extra))
(root/'supplement.json').write_text(json.dumps(extra,ensure_ascii=False,separators=(',',':')))
