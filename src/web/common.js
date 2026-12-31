// All independent pages use the same UTF-8 song catalogue.
(function(){
'use strict';
// The reader loads this script in the head before painting the fallback index.
const startingReader=document.currentScript?.hasAttribute('data-reader-start');
function readerSettings(){
 const root=document.documentElement,system=matchMedia('(prefers-color-scheme: dark)');
 const key='mf.lyric.display';
 let mode='system',hints=true;
 function apply(){
  root.classList.toggle('dark',mode==='system'?system.matches:mode==='dark');
  root.classList.toggle('hideHints',!hints);
  window.dispatchEvent(new Event('mf-display'));
 }
 function restore(){
  try{
   const saved=JSON.parse(localStorage.getItem(key)||'{}');
   mode=['dark','light'].includes(saved?.mode)?saved.mode:'system';
   hints=saved?.hints!==false;
  }catch{}
  apply()
 }
 function set(next){
  mode=next.mode??mode;hints=next.hints??hints;
  try{localStorage.setItem(key,JSON.stringify({mode,hints}))}catch{}
  apply()
 }
 restore();
 system.addEventListener('change',()=>{if(mode==='system')apply()});
 window.addEventListener('pageshow',e=>{if(e.persisted)restore()});
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null)restore()});
 return {set,get auto(){return mode==='system'},get hints(){return hints}}
}
const display=startingReader?readerSettings():null;
if(startingReader&&location.protocol!=='file:')document.documentElement.dataset.readerLoading='';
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
 display,language,rememberLanguage,bodyOf,asset,validate,register(name,start){pages.set(name,start)},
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
function showReaderFallback(error){
 const lang=language(),file=location.protocol==='file:';
 const msg=(zh,ja,en)=>lang==='zh'?zh:lang==='en'?en:ja;
 const start=document.getElementById('launcher');
 if(!start)return;
 document.documentElement.lang=lang==='zh'?'zh-CN':lang;
 document.title=start.querySelector('h1').textContent=msg('まふまふ　歌词集','まふまふ　歌詞集','Mafumafu Songbook');
 for(const row of start.querySelectorAll('details>div:not(:has(a))')){
  row.textContent=row.textContent.replace(/　(?:楽曲情報のみ|未収録)$/,msg('　仅有曲目信息','　楽曲情報のみ','　Track details only'))
 }
 start.querySelector('summary').textContent=msg('简易目录','簡易目次','Quick index');
 const notice=start.querySelector('#notice');
 notice.textContent=file?
  msg('请用文件夹里的启动器打开歌词集，启用搜索和编辑。也可以从下方简易目录直接阅读 TXT。','検索や編集にはフォルダ内の起動アプリから歌詞集を開いてください。下の簡易目次からも TXT を読めます。','Use the launcher in this folder to search and edit. You can also open TXT files from the quick index below.'):
  msg('未能读取完整的歌词数据。请确认「data」文件夹与网页放在一起，再重试或重新打开启动器。仍可从简易目录打开 TXT。','歌詞データを読み込めませんでした。「data」フォルダと HTML が同じ場所にあることを確認し、再試行するか起動アプリを開き直してください。簡易目次から TXT を読めます。','Could not load the songbook. Keep the data folder next to the HTML file, then retry or reopen the launcher. The quick index below still links to TXT files.');
 if(file)return;
 const retry=document.createElement('button');
 retry.textContent=msg('重试','再試行','Retry');
 retry.style.cssText='font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:4px;padding:2px 16px;margin-bottom:1em;cursor:pointer';
 retry.onclick=()=>location.reload();
 const details=document.createElement('details'),summary=document.createElement('summary'),reason=document.createElement('p');
 summary.textContent=msg('错误详情','エラーの詳細','Error details');
 reason.textContent=error.message;details.append(summary,reason);
 notice.after(retry,details)
}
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
  if(page==='歌詞集')showReaderFallback(e);
  else if(location.protocol!=='file:')notice.textContent='读取失败。'+e.message;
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
// Resolve at hover time so changing language, expanding panels and replacing
// search results never leave an outdated action attached to a control.
function readerHint(a,msg){
 const pressed=a.getAttribute('aria-pressed')==='true',expanded=a.getAttribute('aria-expanded')==='true';
 switch(a.matches('.languages')?'language':a.id){
 case 'save':return msg('导出整本歌词集或单独保存 JSON 数据。','歌詞集一式または曲データだけを書き出します。','Export the songbook or just the JSON data.');
 case 'add':return msg('导入 TXT、LRC 文件，或直接输入歌词。','TXT・LRC ファイルを読み込むか、歌詞を直接入力します。','Import TXT or LRC files, or paste lyrics.');
 case 'language':return msg('切换界面语言，歌词保留原文。','画面の言語を変更します。歌詞は原文のままです。','Change the interface language. Lyrics stay in the original language.');
 case 'tone':{
  const dark=document.documentElement.classList.contains('dark');
  const next=dark?msg('切换到白天模式','昼モードに切り替えます','Switch to day mode'):msg('切换到夜间模式','夜モードに切り替えます','Switch to night mode');
  return MAFU.display.auto?next+msg('，并暂停跟随系统。','。システムとの連動は解除されます。',' and stop following the system.'):next
 }
 case 'info':return msg('查看显示设置、快捷键和使用条款（I）','表示設定・ショートカット・利用条件を確認（I）','Display settings, shortcuts and terms (I)');
 case 'scope':return msg('选择要搜索的内容，如歌名、歌词或作词人。','曲名・歌詞・作詞者など、検索する項目を選びます。','Choose where to search, such as titles, lyrics or lyricists.');
 case 'year':return msg('按歌曲首次公开的年份筛选。','曲の初公開年で絞り込みます。','Filter by the year a song was first released.');
 case 'status':return msg('查找已有歌词、缺少歌词、待核对或有多个版本的歌曲。','歌詞の有無、要確認、別稿の有無で絞り込みます。','Filter by lyrics availability, review status or alternate versions.');
 case 'sort':return msg('按曲号、公开日期或歌名排序。','曲番号・公開日・曲名で並べ替えます。','Sort by song number, release date or title.');
 case 'reset':return msg('清除筛选条件，保留搜索词和排序。','検索語と並び順を残して、絞り込みを解除します。','Clear filters without changing the search text or sort order.');
 case 'back':return msg('返回搜索和曲目列表（Esc）','曲目と検索に戻る（Esc）','Back to search and the song list (Esc)');
 case 'prev':return msg('打开列表中的上一首（←）','一覧の前の曲を開く（←）','Previous song in the list (←)');
 case 'next':return msg('打开列表中的下一首（→）','一覧の次の曲を開く（→）','Next song in the list (→)');
 case 'zip':return msg('保存歌词集和检索索引，不含历史备份。','歌詞集と検索索引を保存します。過去のバックアップは含みません。','Save the songbook and search index without older backups.');
 case 'dbSave':return msg('仅保存歌词和曲目信息，不含网页和索引。','歌詞と曲情報だけを保存します。画面や索引は含みません。','Save lyrics and song details without the interface or index.');
 case 'drop':return msg('选择一个或多个 TXT、LRC 文件。','TXT・LRC ファイルを選びます。複数選択もできます。','Choose one or more TXT or LRC files.');
 case 'review':return msg('预览待添加的歌词和曲目信息。','追加する歌詞と曲情報を確認します。','Preview lyrics and song details before adding them.');
 case 'commit':return msg('将勾选的歌曲写入本地歌词集并更新索引。','選んだ曲を保存し、検索索引を更新します。','Save the selected songs locally and update the search index.');
 case 'editVersion':return msg('选择要修改的歌词版本。','編集する歌詞の版を選びます。','Choose which version of the lyrics to edit.');
 case 'saveSong':return msg('同步更新本地数据、歌词文件和检索索引。','曲データ・歌詞ファイル・検索索引を更新します。','Update local song data, lyrics files and the search index.');
 }
 if(a.matches('.query-field')&&!a.contains(document.activeElement))return msg('按 / 开始搜索。','/ キーで検索欄に移動します。','Press / to focus the search field.');
 if(a.matches('.listTop'))return a.getAttribute('aria-label');
 if(a.matches('#tags .albums'))return expanded?msg('收起专辑列表，保留已选专辑。','選択を残してアルバム一覧を閉じます。','Collapse albums and keep the selection.'):msg('展开专辑列表，按收录专辑筛选。','アルバム一覧を開いて収録作品で絞り込みます。','Show albums to filter songs by release.');
 if(a.matches('#tags .other'))return expanded?msg('收起更多标签，保留已选标签。','選択を残してタグ一覧を閉じます。','Collapse tags and keep the selection.'):msg('展开更多筛选标签。','ほかの絞り込みタグを表示します。','Show more filter tags.');
 if(a.matches('#tags [data-tag],#hero button[aria-pressed]')){
  if(pressed)return msg('取消这项筛选。','この絞り込みを解除します。','Remove this filter.');
  if(a.hasAttribute('title'))return ''; // Keep the review note and album descriptions.
  return a.closest('.album-list')?msg('只看收录在这张专辑里的歌曲。','このアルバムの収録曲に絞り込みます。','Show songs on this album.'):msg('只看带有此标签的歌曲。多选时须同时符合。','このタグで絞り込みます。複数選ぶとすべてに合う曲を表示します。','Filter by this tag. Songs must match all selected tags.')
 }
 if(a.matches('#tools select'))return msg('切换这首歌的歌词版本。','この曲の歌詞の版を切り替えます。','Switch between versions of these lyrics.');
 if(a.matches('.lineBtn'))return pressed?msg('隐藏段首行号。','段落の行番号を非表示にします。','Hide stanza line numbers.'):msg('在每段首行显示行号。','各段落の先頭に行番号を表示します。','Show the line number at the start of each stanza.');
 if(a.matches('#tools .textbtn'))return msg('为这首歌补充歌词。','この曲に歌詞を追加します。','Add lyrics to this song.');
 if(a.matches('[data-mit]'))return msg('查看代码的 MIT 许可证。','コードの MIT ライセンスを確認します。','Read the MIT license for the code.');
 if(a.matches('[data-terms]'))return msg('阅读完整使用条款。','利用条件の全文を読みます。','Read the full terms of use.');
 if(a.matches('[data-close]'))return msg('关闭此窗口（Esc）','この画面を閉じる（Esc）','Close this dialog (Esc)');
 if(a.matches('.displayPrefs label')){
  if(a.querySelector('#followSystem'))return MAFU.display.auto?msg('固定当前昼夜模式。','現在の配色に固定します。','Keep the current day or night mode.'):msg('系统外观变化时自动切换昼夜。','システムの外観に合わせて昼夜を切り替えます。','Switch modes when the system appearance changes.');
  return msg('关闭后，悬停时不再显示这些提示。','オフにすると、ポインターを重ねても説明を表示しません。','Turn off to hide these tips when hovering.')
 }
 if(a.matches('#maintenance summary'))return a.parentElement.open?msg('收起数据维护选项。','管理項目を閉じます。','Collapse data maintenance.'):msg('查看本地编辑选项。展开后仍需确认才能编辑。','管理項目を開きます。編集には別途確認が必要です。','Show local editing options. Editing still requires confirmation.');
 if(a.matches('#maintenance label'))return msg('仅允许当前标签页进入编辑模式。','このタブだけで編集を許可します。','Allow editing in this tab only.');
 if(a.matches('#manual summary'))return msg('展开或收起歌名和歌词输入框。','曲名と歌詞の入力欄を開閉します。','Show or hide the title and lyrics fields.');
 if(a.matches('.editTags button'))return pressed?msg('从这首歌移除标签。','この曲からタグを外します。','Remove this tag from the song.'):msg('给这首歌添加标签。','この曲にタグを付けます。','Add this tag to the song.');
 if(a.matches('.edCheckbox'))return msg('标记歌词中有待核对的听写内容。','聞き取りに確認が必要な曲として記録します。','Flag this transcription for review.');
 if(a.matches('#editor select'))return msg('选择投稿平台。','投稿先を選びます。','Choose the video platform.');
 if(a.matches('summary'))return a.parentElement.open?msg('收起详情。','詳細を閉じます。','Hide details.'):msg('展开详情。','詳細を表示します。','Show details.');
 return ''
}
function describe(a){
 const lang=document.documentElement.lang;
 const msg=(zh,ja,en)=>lang==='ja'?ja:lang==='en'?en:zh;
 if(MAFU.display&&!a.matches(select))return readerHint(a,msg);
 const href=a.getAttribute('href')||'';
 // Leave chapter navigation and in-page anchors unobstructed.
 if(a.closest('#terms-copy,#officialSources'))return msg('在新标签页打开まふまふ的官方页面','まふまふの公式ページを新しいタブで開きます','Open Mafumafu’s official page in a new tab');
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
const hoverTargets=MAFU.display?select+',[title],button,select,summary,.languages,.query-field,.displayPrefs label,#maintenance label,.edCheckbox,#drop':select;
let anchor,tip,timer,oldDescription;
function clear(){
 clearTimeout(timer);
 if(!anchor)return;
 if(oldDescription!==null)anchor.setAttribute('aria-describedby',oldDescription);
 else anchor.removeAttribute('aria-describedby');
 tip?.remove();tip=null;anchor=null;
}
// Hold the native title until pointer exit, even after the popover closes
// on click or scroll. Do not overwrite a new title supplied by localization.
let hovered=null,nativeText='';
// A toggle can replace its title without the pointer ever leaving it.
const titleChanges=new MutationObserver(()=>{
 const text=hovered?.getAttribute('title');
 if(text){nativeText=text;hovered.setAttribute('title','');clear()}
});
function releaseTitle(){
 titleChanges.disconnect();
 if(hovered?.getAttribute('title')==='')hovered.setAttribute('title',nativeText);
 hovered=null;nativeText=''
}
function hover(a){
 if(a!==hovered)releaseTitle();
 const text=a?.getAttribute('title');
 if(text){
  hovered=a;nativeText=text;a.setAttribute('title','');
  titleChanges.observe(a,{attributes:true,attributeFilter:['title']})
 }
 enter(a,false)
}
window.addEventListener('mf-display',clear);
function enter(a,keyboard){
 if(MAFU.display?.hints===false||a===anchor)return;
 clear();
 if(!a)return;
 const text=describe(a)||(a===hovered?nativeText:a.getAttribute('title'));
 if(!text)return;
 anchor=a;oldDescription=a.getAttribute('aria-describedby');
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
document.addEventListener('pointerover',e=>{if(e.pointerType!=='touch')hover(e.target.closest(hoverTargets))});
document.addEventListener('pointerout',e=>{
 if(hovered&&!hovered.contains(e.relatedTarget))releaseTitle();
 if(anchor&&!anchor.contains(e.relatedTarget))clear()
});
document.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))enter(e.target.closest(select),true)});
for(const event of ['focusout','pointerdown','click','scroll','close'])document.addEventListener(event,clear,true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'||MAFU.display)clear()});
window.addEventListener('resize',clear);
window.addEventListener('blur',()=>{clear();releaseTitle()});
})();
