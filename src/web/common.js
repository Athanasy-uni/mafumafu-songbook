// All independent pages use the same UTF-8 song catalogue.
(function(){
'use strict';
// The reader loads this script in the head before painting the fallback index.
const startingReader=document.currentScript?.hasAttribute('data-reader-start');
if(startingReader){
 const root=document.documentElement;
 try{root.classList.toggle('dark',localStorage.getItem('mf.lyric.theme')==='dark')}catch{}
 if(location.protocol!=='file:')root.dataset.readerLoading='';
}
const pages=new Map();
function bodyOf(text){
 const t=text.replace(/\r\n?/g,'\n').trim();
 return t.replace(/^[^\n]{0,150}\n(?:[-ー]{6,}\s*\n|\nBPM=[0-9]{1,3}\n作詞)[\s\S]{0,800}?\n[-ー]{6,}\s*\n/,'');
}
// Keep the bundled localhost launcher alive for this tab, including the report.
let watching=false;
function watchTab(){
 if(watching)return;
 watching=true;
 const id=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
 let timer;
 const signal=action=>fetch('./'+action+'/'+id,{headers:{'X-Songbook':'page','X-Songbook-View':document.body.dataset.page==='歌詞集'?'reader':'other'},keepalive:true,cache:'no-store',credentials:'omit'}).catch(()=>{});
 function start(){clearInterval(timer);signal('active');timer=setInterval(()=>signal('active'),45000)}
 window.addEventListener('pagehide',()=>{clearInterval(timer);signal('leave')});
 window.addEventListener('pageshow',start);
 start();
}
async function asset(path){
 const r=await fetch('./'+path,{cache:'no-store',credentials:'omit'});
 if(!r.ok)throw Error(path+' ('+r.status+')');
 if(r.headers?.get('X-Songbook')==='local')watchTab();
 return r;
}
const validLang=lang=>['ja','zh','en'].includes(lang);
const prefKey='mf.lyric.lang';
let savedLanguage='',nativePrefs=false;
function language(){
 const requested=new URL(location.href).searchParams.get('lang');
 if(validLang(requested))return requested;
 if(validLang(savedLanguage))return savedLanguage;
 try{const stored=localStorage.getItem(prefKey);if(validLang(stored))return stored}catch{}
 return 'ja';
}
let pendingWrite=Promise.resolve();
function rememberLanguage(lang){
 if(!validLang(lang))return;
 savedLanguage=lang;
 try{localStorage.setItem(prefKey,lang)}catch{}
 if(!nativePrefs)return;
 pendingWrite=pendingWrite.then(()=>fetch('./language',{method:'POST',headers:{'X-Songbook':'language','X-Songbook-Language':lang},credentials:'omit',keepalive:true})).catch(()=>{});
 return pendingWrite;
}
async function read(name){
 const path='data/'+name+'.json';
 try{
  const response=await asset(path);
  if(name==='catalog'){
   nativePrefs=response.headers.get('X-Songbook')==='local'&&response.headers.has('X-Songbook-Language');
   savedLanguage=response.headers.get('X-Songbook-Language')||'';
   api.revision=response.headers.get('X-Revision');api.canEdit=!!api.revision&&nativePrefs;
  }
  return await response.json();
 }catch(e){throw Error(path+'　'+e.message)}
}
function validate(songs){
 if(!Array.isArray(songs)||!songs.length)throw Error('catalog.json');
 const ids=new Set(),nums=new Set(),files=new Set();
 for(const s of songs){
  if(!Number.isInteger(s.id)||!Number.isInteger(s.no)||ids.has(s.id)||nums.has(s.no)||
     !['title','date','artist','words','composer','arranger'].every(k=>typeof s[k]==='string')||
     !Array.isArray(s.tags)||!s.tags.every(t=>typeof t==='string')||!Array.isArray(s.files))
   throw Error('catalog.json　#'+s.id);
  ids.add(s.id);nums.add(s.no);
  for(const f of s.files){
   if(!/^[0-9]+ [^/\\\0]+\.txt$/i.test(f.name)||files.has(f.name)||typeof f.text!=='string'||typeof f.label!=='string')
    throw Error('TXT　#'+s.id);
   files.add(f.name);
  }
 }
 return songs;
}
const api={
 async saveBook(json){
  const r=await fetch('./save-book',{method:'POST',headers:{'Content-Type':'application/json','X-Songbook':'save'},body:json,credentials:'omit'});
  if(!r.ok||r.headers.get('Content-Type')!=='application/zip')throw Error('アプリから起動し、もう一度保存してください。JSON のみの保存もできます。');
  return r.blob();
 },
 frames:new Map(),
 still(fig){
  if(!fig)return;
  fig.classList.remove('reading-plate');
  fig.classList.add('still-only');
  const canvas=fig.querySelector('canvas[data-ink]');
  if(canvas){canvas.classList.remove('ready');canvas.hidden=true}
 },
 language,rememberLanguage,bodyOf,asset,validate,register(name,start){pages.set(name,start)},
 mount(css,markup){
  const style=document.createElement('style');style.textContent=css;document.head.append(style);
  document.body.innerHTML=markup;
 },
 exportJSON(){return JSON.stringify(validate(api.songs),null,2)+'\n'},
 async load(name){
  const [songs,snapshot]=await Promise.all([read('catalog'),name==='歌詞資料'?read('analysis'):null]);
  if(name==='歌詞資料'&&(!snapshot?.songs||!snapshot?.plateLayout))throw Error('analysis.json');
  if(name==='歌詞集'){
   api.searchIndex=await read('search-index');
   if(api.searchIndex.schema!==1||api.revision&&api.revision!==api.searchIndex.revision)throw Error('search-index.json · 再読み込みしてください / 请刷新 / Reload');
  }
  api.songs=validate(songs);api.snapshot=snapshot;
 }
};
window.MAFU=api;
window.addEventListener('DOMContentLoaded',async()=>{
 if(document.body.dataset.topic)return;
 const page=document.body.dataset.page,old=[...document.body.childNodes];
 try{
  if(!pages.has(page))throw Error(page+'.js');
  await api.load(page);
  pages.get(page)();
  document.body.classList.add('live');
  if(page==='歌詞資料'&&location.hash)requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
 }catch(e){
  document.body.replaceChildren(...old);
  if(page==='歌詞資料'&&api.motionOnly){
   try{api.motionOnly()}catch(err){document.querySelectorAll('figure').forEach(api.still)}
  }
  const notice=document.getElementById('notice');
  if(location.protocol!=='file:')notice.textContent=(page==='歌詞集'?'読み込めませんでした。':'读取失败。')+e.message;
 }finally{
  if(startingReader)delete document.documentElement.dataset.readerLoading;
 }
},{once:true});
})();

// Reports and the reader share one set of short, offline link descriptions.
// Resolve the language at interaction time, including for dynamically mounted pages.
(()=>{
'use strict';
const select='a[href],.post-toggle,.song-title,.sidenote,.reference,.extras [data-context],.extras [data-sources]';
function describe(a){
 const lang=document.documentElement.lang;
 const msg=(zh,ja,en)=>lang==='ja'?ja:lang==='en'?en:zh;
 const href=a.getAttribute('href')||'';
 // Leave chapter navigation and in-page anchors unobstructed.
 if(a.closest('#terms-copy,#officialSources'))return a.title;
 if(a.closest('nav.rail')||a.matches('.chapter,.brandmark')||href.startsWith('#'))return '';
 if(a.matches('[data-context]'))return msg('选一个词，查看它附近的明暗词和歌词原句。','語を選び、前後の明暗を表す語と歌詞の原文を確認できます。','Pick a word to see the light and dark terms around it in the lyrics.');
 if(a.matches('[data-sources]'))return '查阅逐曲统计表、原始资料和复核说明。';
 if(a.matches('[data-lyric],.song-title,.reference,.sidenote')){
  const line=a.dataset.line||a.dataset.from||a.dataset.lines?.split(',')[0];
  if(line)return msg('打开歌词，定位到第 '+line+' 行并查看上下文。','歌詞の '+line+' 行目とその前後を表示します。','Read line '+line+' in context in the lyrics panel.');
  return msg('在侧栏查看这首歌的歌词。','サイドパネルでこの曲の歌詞を読みます。','Read this song’s lyrics in the side panel.');
 }
 if(a.matches('.post-toggle'))return msg('展开投稿版本，按演唱者或版本选择视频。','投稿された動画を歌い手やバージョンから選べます。','Choose a video by performer or version.');
 if(a.matches('.post-link')){
  const site=a.hostname.includes('youtube')?'YouTube':a.hostname.includes('nicovideo')?'Niconico':'bilibili';
  if(a.dataset.private==='true')return msg('该视频已标为非公开。链接保留原投稿地址。','非公開と記録されている動画です。元の投稿先へのリンクを残しています。','Marked as private. This link retains the original video address.');
  return msg('在 '+site+' 打开这首歌的投稿视频。',site+' でこの曲の投稿動画を開きます。','Watch this song on '+site+'.');
 }
 if(/^mailto:/i.test(href))return msg('给若芽写邮件，反馈歌词或资料中的问题。','歌詞や資料について若芽にメールを送ります。','Email Wakame with corrections or questions.');
 if(href.includes('498487414571036673'))return msg('查看まふまふ在 2014 年谈到心脏的原帖。','まふまふが2014年に心臓について書いた投稿を読みます。','Read Mafumafu’s 2014 post about the heart.');
 if(href.includes('BV1y541157Z7'))return msg('打开《ひともどき》的 MV，查看苹果出现的画面。','《ひともどき》のMVでリンゴが登場する場面を確認できます。','Watch the music video for 《ひともどき》 and look for the apple.');
 if(href.includes('shunkashuutou'))return msg('查看《春夏秋冬》的官方曲目表和曲序。','『春夏秋冬』の公式サイトで収録曲と曲順を確認できます。','See the official track list for 春夏秋冬.');
 if(href.includes('atr-202605222130'))return msg('查看官方对《ジェミニ》与五月关系的说明。','《ジェミニ》と5月の関係について公式の紹介文を読みます。','Read the official note on how 《ジェミニ》 relates to May.');
 if(a.hasAttribute('download'))return msg('保存这份文件到本机。','このファイルを端末に保存します。','Download this file to your device.');
 if(href.startsWith('data:')||href.startsWith('blob:'))return '';
 let path=href;
 try{path=decodeURI(href)}catch{}
 const fig=path.match(/#fig-(\d+)/);
 if(fig)return msg('回到歌词分析，查看图 '+fig[1]+' 和相关正文。','歌詞分析の図 '+fig[1]+' とその解説を開きます。','Open Figure '+fig[1]+' and its discussion in the analysis.');
 if(path.includes('#song='))return msg('在歌词集中打开这首歌，查看完整歌词和作品信息。','歌詞集でこの曲の歌詞とクレジットを確認できます。','Open this song in the library with its full lyrics and credits.');
 const name=path.split(/[?#]/)[0].split('/').pop();
 switch(name){
 case 'index.html':return msg('按歌名、歌词或创作者搜索歌曲，查看完整歌词和投稿链接。','曲名・歌詞・作者名で検索し、歌詞の全文や投稿動画を確認できます。','Search by title, lyrics or creator to find full lyrics and video links.');
 case 'report_full.html':return msg('用图表和歌词原句对照历年的用词、意象和修辞。','図表と歌詞の原文から、言葉選びやイメージ、比喩の変化をたどります。','Explore how vocabulary, imagery and metaphor change over time through charts and lyric examples.');
 case 'theme_growth_tree.html':return msg('沿时间展开歌曲之间的分支，比较哪些词让两首歌相连。','曲のつながりを年代順にたどり、枝を結ぶ共通の語を確認できます。','Follow the branches over time and see which words connect two songs.');
 case 'metaphor_atlas.html':return msg('按比喻的对象和取材查找原句，也可以对照不同感官的写法。','何を何にたとえたかで歌詞を探し、異なる感覚を結ぶ表現も読めます。','Look up what is compared to what and read examples of imagery that crosses the senses.');
 case 'food_menu.html':return msg('按甜点、饮品和餐食浏览出现次数，查看写到它们的歌词。','お菓子や飲み物、料理が登場する回数と、その歌詞を紹介します。','Browse desserts, drinks and dishes, see how often they appear and read the lines that mention them.');
 case 'ink_notes.html':return msg('逐幅查看页边的动态图案和对应的歌词出处。','余白で動く文字絵と、もとになった歌詞を一つずつ見られます。','See each animated margin illustration alongside the lyric that inspired it.');
 }
 if(name.includes('色卡'))return '查看歌词中的颜色、色值与对应曲目。';
 if(name.endsWith('.txt'))return msg('打开本地纯文本。','テキストファイルを開きます。','Open the local text file.');
 if(!name)return '打开本地资料目录。';
 if(/\.(csv|json|xlsx|sqlite3|py|md)$/i.test(name))return (/\.py$/.test(name)?'查看分析脚本 ':/\.md$/.test(name)?'查看说明文档 ':'查阅本地数据 ')+name;
 return '';
}
let anchor,tip,timer,oldTitle,oldDescription;
function clear(){
 clearTimeout(timer);
 if(!anchor)return;
 if(oldTitle!==null)anchor.setAttribute('title',oldTitle);
 if(oldDescription!==null)anchor.setAttribute('aria-describedby',oldDescription);
 else anchor.removeAttribute('aria-describedby');
 tip?.remove();tip=null;anchor=null;
}
function enter(a,keyboard){
 if(a===anchor)return;
 clear();
 if(!a)return;
 const text=describe(a);
 if(!text)return;
 anchor=a;oldTitle=a.getAttribute('title');oldDescription=a.getAttribute('aria-describedby');
 a.removeAttribute('title');
 timer=setTimeout(()=>{
  if(!a.isConnected){clear();return}
  const dark=document.documentElement.dataset.tone==='dark'||document.documentElement.classList.contains('dark');
  tip=document.createElement('span');tip.id='mf-link-hint';tip.setAttribute('role','tooltip');tip.textContent=text;
  tip.style.cssText='position:fixed;display:block;pointer-events:none;box-sizing:border-box;z-index:2147483647;inset:auto;margin:0;padding:8px 12px;border-radius:5px;border:1px solid '+(dark?'#516c89':'#c1d2e3')+';background:'+(dark?'#192b40':'#f7f9fc')+';color:'+(dark?'#e5edf6':'#192d4b')+';font:13px/1.65 -apple-system,"Hiragino Sans","PingFang SC",sans-serif;letter-spacing:normal;text-align:start;white-space:normal;text-wrap:balance;overflow-wrap:anywhere;width:max-content;max-width:min(288px,calc(100vw - 24px))';
  const pop=typeof tip.showPopover==='function';
  if(pop)tip.setAttribute('popover','manual');
  (a.closest('dialog[open]')||document.body).append(tip);
  if(pop)tip.showPopover();
  a.setAttribute('aria-describedby',((oldDescription||'')+' '+tip.id).trim());
  const r=a.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
  tip.style.left=Math.max(12,Math.min(innerWidth-w-12,r.left+(r.width-w)/2))+'px';
  tip.style.top=Math.max(8,Math.min(innerHeight-h-8,r.bottom+h+18<=innerHeight?r.bottom+8:r.top-h-8))+'px';
 },keyboard?80:300);
}
document.addEventListener('pointerover',e=>{if(e.pointerType!=='touch')enter(e.target.closest(select),false)});
document.addEventListener('pointerout',e=>{if(anchor&&!anchor.contains(e.relatedTarget))clear()});
document.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))enter(e.target.closest(select),true)});
for(const event of ['focusout','pointerdown','click','scroll','close'])document.addEventListener(event,clear,true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')clear()});
window.addEventListener('resize',clear);
window.addEventListener('blur',clear);
})();
