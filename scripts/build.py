"""Optional offline build, outside the public catalogue."""
import html, json, os, platform, shutil, subprocess, sys, tempfile
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
SRC, DATA, ASSETS = ROOT/'src', ROOT/'data', ROOT/'assets'
def run(*args, env=None):
    subprocess.run([str(a) for a in args],cwd=SRC,env=env,check=True)

def build(target):
    if target not in ('macOS','Windows'):
        raise SystemExit('Expected macOS or Windows')
    if target=='macOS' and platform.system()!='Darwin':
        raise SystemExit('macOS builds require Xcode Command Line Tools')
    run(sys.executable,ROOT/'scripts/check.py')
    version=(SRC/'VERSION').read_text(encoding='utf-8').strip()
    book=ROOT/'dist'/target/'mafumafu-songbook'
    if book.exists():
        raise SystemExit(f'Move the previous copy before rebuilding: {book}')
    res=book/'data'
    (res/'images').mkdir(parents=True)
    shutil.copyfile(ASSETS/'paper.png',res/'images/paper.png')
    shutil.copyfile(ROOT/'TERMS.txt',book/'TERMS.txt')
    for name in ('catalog.json','search-index.json'):
        shutil.copyfile(DATA/name,res/name)
    rows=[]
    (res/'lyrics').mkdir()
    for s in json.loads((DATA/'catalog.json').read_bytes()):
        title=html.escape(f"{s['no']:03}　{s['title']}")
        if s['files']:
            name=s['files'][0]['name']
            shutil.copyfile(DATA/'lyrics'/name,res/'lyrics'/name)
            rows.append(f'<div><a href="./data/lyrics/{quote(name)}">{title}</a></div>')
        else:
            rows.append(f'<div>{title}　楽曲情報のみ</div>')
    launch='Songbook.'+('app' if target=='macOS' else 'exe')
    page=(ASSETS/'index.template.html').read_text(encoding='utf-8').replace('{{OPEN}}',launch).replace('{{LIST}}',''.join(rows))
    (book/'index.html').write_text(page,encoding='utf-8')
    usage=(ASSETS/'usage.txt').read_text(encoding='utf-8').replace('{{OPEN}}',launch).replace('{{VERSION}}',version)
    usage=usage.replace('{{MIT}}',(ROOT/'LICENSE').read_text(encoding='utf-8').strip())
    for f in ('launcher/Go-LICENSE.txt','LICENSE-2.0.txt'):
        usage+='\n'+(SRC/f).read_text(encoding='utf-8')
    (book/'README.txt').write_text(usage,encoding='utf-8')
    run('node','web/build.cjs',book,target)
    env=dict(os.environ,GO111MODULE='on',GOTOOLCHAIN='local',GOWORK='off')
    if target=='Windows':
        run(sys.executable,'resources.py')
        env.update(GOOS='windows',GOARCH='amd64',CGO_ENABLED='0')
        for pkg,dst in [('launcher',book/launch),('repair',res/'repair-index.exe')]:
            run('go','build','-buildvcs=false','-trimpath','-ldflags=-s -w -H=windowsgui','-o',dst,'./'+pkg,env=env)
    else:
        app=book/launch
        binary=app/'Contents/MacOS/Songbook'
        binary.parent.mkdir(parents=True)
        (app/'Contents/Resources').mkdir()
        plist=(ASSETS/'Info.plist').read_text(encoding='utf-8').replace('{{VERSION}}',version)
        (app/'Contents/Info.plist').write_text(plist,encoding='utf-8')
        shutil.copyfile(SRC/'Book.icns',app/'Contents/Resources/Book.icns')
        repair=res/'repair-index.command'
        shutil.copyfile(ASSETS/repair.name,repair)
        repair.chmod(0o755)
        flags='-O2 -g -mmacosx-version-min=13.0'
        env.update(GOOS='darwin',CGO_ENABLED='1',MACOSX_DEPLOYMENT_TARGET='13.0',CGO_CFLAGS=flags,CGO_LDFLAGS=flags)
        with tempfile.TemporaryDirectory() as temp:
            binaries=[]
            for arch in ('arm64','amd64'):
                dst=Path(temp)/arch
                run('go','build','-buildvcs=false','-trimpath','-ldflags=-s -w','-o',dst,'./launcher',env=dict(env,GOARCH=arch))
                binaries.append(dst)
            run('lipo','-create',*binaries,'-output',binary)
        run('codesign','--force','--sign','-','--timestamp=none',app)
        run('codesign','--verify','--deep','--strict','--all-architectures',app)
    print(book)

if __name__=='__main__':
    if len(sys.argv)!=2:
        raise SystemExit('Usage: python3 scripts/build.py macOS|Windows')
    build(sys.argv[1])
