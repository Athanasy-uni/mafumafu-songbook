"""Offline public-data audit. No build or network access."""
from pathlib import Path
import csv, hashlib, json, re, subprocess, unicodedata

ROOT=Path(__file__).resolve().parent.parent
D=ROOT/'data'
L=ROOT/'src/launcher'
def require(ok,detail):
    if not ok:
        raise ValueError(detail)
def sha(raw):
    return hashlib.sha256(raw).hexdigest()
def normalize(s):
    return unicodedata.normalize('NFC',s)
def check():
    version=(ROOT/'src/VERSION').read_text(encoding='utf-8').strip()
    require(re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+',version),'Invalid version')
    readme=(ROOT/'README.md').read_text(encoding='utf-8')
    require(f'[v{version}](src/VERSION)' in readme,'README version does not match src/VERSION')
    for target in re.findall(r'\]\((?!https?://)([^)]+)\)',readme):
        require((ROOT/target).exists(),f'Broken README link: {target}')
    with (D/'public.csv').open(encoding='utf-8-sig',newline='') as fp:
        rows=list(csv.DictReader(fp))
    allowed={int(r['id']):r for r in rows}
    require(len(rows)==len(allowed)==120,'Unexpected public list or duplicate ID')
    raw=(D/'catalog.json').read_bytes()
    songs=json.loads(raw)
    require(len(songs)==len({s['id'] for s in songs})==len({s['no'] for s in songs})==281,'Invalid catalogue')
    require(all(s['id']!=8 for s in songs),'Excluded track')
    files=set()
    for s in songs:
        i=s['id']
        require(set(s)<=set('id no title artist words composer arranger date release tags check files videos alias versions'.split()),i)
        require(s['title'] and 'files' in s,i)
        if i not in allowed:
            require(s['files']==[],f'Metadata only: {i}')
            continue
        r=allowed[i]
        require(s['title']==r['title'] and len(s['files'])==1,i)
        f=s['files'][0]
        require(set(f)<=set('name label text autoHeader'.split()),i)
        name=f['name']
        require(name==f"{i:03} {s['title']}.txt" and Path(name).name==name and name not in files,i)
        p=D/'lyrics'/name
        raw_txt=p.read_bytes()
        require(not p.is_symlink() and raw_txt==f['text'].encode('utf-8') and sha(raw_txt)==r['sha256'],name)
        files.add(name)
    require(len(files)==len(allowed) and files=={normalize(p.name) for p in (D/'lyrics').iterdir()},'Unexpected TXT')
    require({p.name for p in D.iterdir()}=={'public.csv','catalog.json','search-index.json','lyrics'},'Unexpected data')
    index=json.loads((D/'search-index.json').read_bytes())
    require(set(index)==set('schema revision songs files readings terms forms edges supplement'.split()),'Index schema')
    require(index['revision']==sha(raw) and index['songs']==len(songs) and index['files']==len(files),'Index revision')
    for key,filename in [('readings','readings.json'),('forms','hanzi.json')]:
        require(index[key]==json.loads((L/filename).read_bytes()),filename)
    require(index['terms']==(L/'search-terms.txt').read_text(encoding='utf-8'),'Search terms')
    for folder in ('data','assets','src','scripts'):
        for p in (ROOT/folder).rglob('*'):
            if p.is_dir():continue
            require(not p.is_symlink() and p.suffix.lower() not in ('.syso','.exe','.zip','.sqlite3','.db','.bak'),p)
            if p.suffix not in ('.icns','.png','.pyc'):
                require(not re.search(rb'(?i)(?:[/]Users/[^/]+/|[?&]rlkey=|[a-z0-9_.+-]+@gmail\.com)',p.read_bytes()),p)
    subprocess.run(['node',str(ROOT/'scripts/seed.cjs')],check=True)
    print(f"{len(songs)} tracks, {len(files)} public lyrics, {len(songs)-len(files)} metadata only.")
if __name__=='__main__':
    check()
