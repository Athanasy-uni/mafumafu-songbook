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
    pages=('README.md','README.ja.md','README.zh-CN.md')
    version_badge=(ROOT/'assets/version.svg').read_text(encoding='utf-8')
    require(f'>v{version}</text>' in version_badge,'Badge does not match src/VERSION')
    for page in pages:
        readme=(ROOT/page).read_text(encoding='utf-8')
        require(f'[![v{version}](assets/version.svg)](src/VERSION)' in readme,f'{page}: incorrect version badge')
        require('](assets/license.svg)](TERMS.txt)' in readme,f'{page}: missing terms badge')
        links=set(re.findall(r'\]\((?!https?://)([^)]+)\)',readme))
        require(set(pages)-{page} <= links,f'{page}: missing language switch')
        for target in links:
            require((ROOT/target).exists(),f'{page}: broken link to {target}')
    with (D/'public.csv').open(encoding='utf-8-sig',newline='') as fp:
        rows=list(csv.DictReader(fp))
    with (D/'lyric-sources.csv').open(encoding='utf-8-sig',newline='') as fp:
        listing=list(csv.DictReader(fp))
    require(len(listing)==len(rows),'Unexpected lyrics list length')
    allowed={int(r['id']):r for r in rows}
    require(len(rows)==len(allowed)==120,'Unexpected public list or duplicate ID')
    raw=(D/'catalog.json').read_bytes()
    songs=json.loads(raw)
    require(len(songs)==len({s['id'] for s in songs})==len({s['no'] for s in songs})==281,'Invalid catalogue')
    require(all(s['id']!=8 for s in songs),'Excluded track')
    files=set()
    for s in sorted(songs, key=lambda song: song['no']):
        i=s['id']
        require(set(s)<=set('id no title artist words composer arranger date release tags check files videos alias versions'.split()),i)
        require(s['title'] and 'files' in s,i)
        if i not in allowed:
            require(s['files']==[],f'Metadata only: {i}')
            continue
        r=allowed[i]
        lyric_no=f"{len(files)+1:03}"
        require(rows[len(files)]==r and r['lyric_no']==lyric_no and r['track_no']==f"{s['no']:03}",f'Numbering mismatch: {i}')
        require(s['title']==r['title'] and len(s['files'])==1,i)
        if r['source']=='Dropbox':
            require(not r['url'],f'Unexpected Dropbox URL: {lyric_no}')
        else:
            require(r['url'].startswith('https://'),f'Missing source URL: {lyric_no}')
        expected={'lyric_no':lyric_no,'title':s['title'],'source_link':r['url'] or 'Dropbox'}
        require(listing[len(files)]==expected,f'Lyric source mismatch: {lyric_no}')
        f=s['files'][0]
        require(set(f)<=set('name label text autoHeader'.split()),i)
        name=f['name']
        require(name==f"{lyric_no} {s['title']}.txt" and Path(name).name==name and name not in files,i)
        p=D/'lyrics'/name
        raw_txt=p.read_bytes()
        require(not p.is_symlink() and raw_txt==f['text'].encode('utf-8') and sha(raw_txt)==r['sha256'],name)
        files.add(name)
    require(len(files)==len(allowed) and files=={normalize(p.name) for p in (D/'lyrics').iterdir()},'Unexpected TXT')
    require({p.name for p in D.iterdir()}=={'public.csv','lyric-sources.csv','catalog.json','search-index.json','lyrics'},'Unexpected data')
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
