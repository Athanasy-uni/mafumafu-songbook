const fs=require('fs'),path=require('path')
const src=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
// Let the original font stacks keep rendering Latin text, numbers and symbols.
// Only system fonts are used. No font files or network requests are needed.
const cjk='U+00B7,U+2190-2193,U+2E80-312F,U+31A0-31FF,U+3200-9FFF,U+F900-FAFF,U+FE10-FE19,U+FE30-FE4F,U+FF01-FF0F,U+FF1A-FF20,U+FF3B-FF40,U+FF5B-FFEF,U+1AFF0-1B16F,U+20000-323AF'
const faces=[
 ['Songbook Song',400,'STSongti-SC-Regular','STSong','NotoSerifCJKsc-Regular','SourceHanSerifSC-Regular','SimSun'],
 ['Songbook Song',600,'STSongti-SC-Bold','NotoSerifCJKsc-Bold','SourceHanSerifSC-Bold','SimSun'],
 ['Songbook Mincho',400,'YuMincho-Medium','HiraMinProN-W3','NotoSerifCJKjp-Regular','MS-Mincho'],
 ['Songbook Mincho',600,'YuMincho-Demibold','HiraMinProN-W6','NotoSerifCJKjp-Bold','MS-Mincho'],
 ['Songbook Hei',400,'PingFangSC-Regular','MicrosoftYaHei','NotoSansCJKsc-Regular','SourceHanSansSC-Regular'],
 ['Songbook Hei',500,'PingFangSC-Medium','MicrosoftYaHei','NotoSansCJKsc-Medium','SourceHanSansSC-Medium','NotoSansCJKsc-Regular'],
 ['Songbook Hei',600,'PingFangSC-Semibold','MicrosoftYaHei-Bold','NotoSansCJKsc-Bold','SourceHanSansSC-Bold'],
 ['Songbook Gothic',400,'YuGothic-Medium','HiraginoSans-W4','Meiryo','NotoSansCJKjp-Regular'],
 ['Songbook Gothic',500,'YuGothic-Medium','HiraginoSans-W5','Meiryo','NotoSansCJKjp-Medium','NotoSansCJKjp-Regular'],
 ['Songbook Gothic',600,'YuGothic-Bold','HiraginoSans-W6','Meiryo-Bold','NotoSansCJKjp-Bold']
].map(([name,weight,...fonts])=>'@font-face{font-family:"'+name+'";font-weight:'+weight+';src:'+fonts.map(f=>'local("'+f+'")').join(',')+';unicode-range:'+cjk+'}').join('\n')
const version=src('../VERSION').trim();
const out=path.join(process.argv[2],'data');
const platform=process.argv[3];if(!['macOS','Windows'].includes(platform))throw Error('Invalid platform');
const english=src('../launcher/search-terms.txt').split('[english]')[1]
if(!english)throw Error('Missing English search terms')
const lines=src('shell.js').split('\n')
const [en,ja,zh]=src('../../TERMS.txt').trim().split(/\r?\n\r?\n─{10,}\r?\n\r?\n/);
if(!en||!ja||!zh)throw Error('Missing language in TERMS.txt');
const legal={en,ja,zh,mit:src('../../LICENSE').trim()};
let code=src('reader.js').replace('__LEGAL_TEXT__',()=>JSON.stringify(legal))
for(const l of src('labels.js').trim().split('\n')){
 const prefix=l.split('=')[0]+'='
 code=code.split('\n').map(a=>a.startsWith(prefix)?l:a).join('\n')
}
code=code.replace('/* preview functions */',()=>src('preview.js')+'\n'+src('edit.js'))
 .replace('__STYLE__',()=>JSON.stringify([faces,src('style.css'),src('edit.css')].join('\n')))
 .replace('__SWITCH__','""')
 .replace('/* multilingual lookup */',()=>src('search-engine.js').replace('__ENGLISH_FALLBACK__',()=>JSON.stringify(english)).replace('__INFLECTIONS__',()=>src('inflections.json').trim()))
const final=lines.slice(0,3).join('\n')+'\nconst release={version:'+JSON.stringify(version)+',localZip:"mafumafu-songbook-local-'+platform+'.zip" ,topics:[],archive:false};\n'+code+'\n});\n'
new Function(final);new Function(src('common.js'))
fs.writeFileSync(out+'/songbook.js',final)
fs.writeFileSync(out+'/common.js',src('common.js'))
