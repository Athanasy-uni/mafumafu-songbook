const article=$('article'), lyricsBox=$('#lyrics'), tools=$('#tools'), header=$('.top');
const narrow=matchMedia('(max-width:820px)'),compact=matchMedia('(max-width:760px)');
const previewStyle=el('style'),switchStyle=el('style');
const msg=(zh,ja,en)=>lang==='ja'?ja:lang==='en'?en:zh;
let refined=true,activeMark=null,spot=-1,linked=null,manualDraft=false,showLines=false;
const glyphs={top:'M5 4h14M6 13l6-6 6 6M12 7v13',prev:'M15.5 5 8.5 12l7 7',next:'M8.5 5l7 7-7 7',up:'m5 15.5 7-7 7 7',down:'m5 8.5 7 7 7-7',external:'M6 18 18 6M7 6h11v11',more:'M4 12h1m6.5 0h1m6.5 0h1',download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',close:'M6 6l12 12M6 18 18 6',line:'M3 5h1m5 0h12M3 12h1m5 0h12M3 19h1m5 0h12',back:'M4 12h16M11 5l-7 7 7 7',plus:'M12 5v14M5 12h14',minus:'M5 12h14',mark:'M5 3h14v18l-7-5-7 5z'};
function icon(name,n=16){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:n,height:n,fill:'none',stroke:'currentColor','stroke-width':name==='more'?3:1.65,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
 p.setAttribute('d',glyphs[name]);svg.append(p);return svg
}
function btn(text,action,ic,cls=''){
 const b=el('button',cls);b.type='button';b.onclick=action;b.title=text;b.setAttribute('aria-label',text);
 b.append(ic?icon(ic):text);return b
}
const more=btn('',()=>menu.hidden?openMenu():closeMenu(),'more');more.id='actions';more.setAttribute('aria-expanded','false');
const menu=el('div','actionsPopup');menu.hidden=true;header.append(more,menu);
const under=btn('',toList,null,'returnEnd');$('.foot [data-terms]').after(under);
const hint=el('kbd','slash','/');$('.query-field').append(hint);
input.setAttribute('aria-keyshortcuts','/ Control+k Meta+k');
const commandKey=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl';
const saveKey=commandKey+' S';
function shortcutHints(){
 const searchKey=commandKey+' K';
 return [
  msg('/ 或 '+searchKey+' 搜索　'+saveKey+' 保存当前歌词 TXT','/ または '+searchKey+' で検索　'+saveKey+' で表示中の歌詞を TXT で保存','/ or '+searchKey+' to search · '+saveKey+' to save the current lyrics as TXT'),
  msg('F1 分词　F2 多语　F3 读音　F4 原形　I 信息','F1 分割　F2 多言語　F3 読み　F4 原形　I 情報','F1 Split words · F2 Multilingual · F3 Readings · F4 Base form · I Info'),
  msg('+ / − 调整字号　0 恢复默认字号','+ / − で文字サイズ変更　0 で元に戻す','+ / − to resize · 0 to reset'),
  msg('T 歌词回到顶部　Shift + T 搜索列表回到顶部，保留当前歌曲','T 歌詞の先頭へ　Shift + T 曲を変えずに検索結果の先頭へ','T to go to the top of the lyrics · Shift + T to scroll to the top of the results without changing songs'),
  msg('← → 换歌','← → 曲を切り替え','← → Change song'),
  msg('Esc 每次退出一层，依次关闭弹窗或菜单、清除歌词高亮、收起当前曲目的匹配歌词、退出搜索框。搜索词会保留。','Esc を押すたびに、ダイアログやメニューを閉じる、歌詞の強調を解除する、今の曲の一致行を折りたたむ、検索欄から離れる、の順で操作します。検索語は残ります。','Esc takes one step at a time. It closes a dialog or menu, clears lyric highlights, collapses matches for this song, then leaves the search field without clearing the query.'),
  msg('按 J 切换 ↑ ↓ 的用途，逐句跳转或滚动正文。','J で ↑ ↓ の動作を一致行の移動とスクロールに切り替えます。','Press J to switch ↑ ↓ between matching lines and scrolling.')
 ].map(t=>el('p','',t))
}
const searchTools=el('div','searchTools'),splitCheck=el('input'),crossCheck=el('input'),readingCheck=el('input'),lemmaCheck=el('input');
splitCheck.type=crossCheck.type=readingCheck.type=lemmaCheck.type='checkbox';
splitCheck.id='splitSearch';crossCheck.id='multilingual';readingCheck.id='kanaSearch';lemmaCheck.id='lemmaSearch';
splitCheck.checked=crossCheck.checked=readingCheck.checked=true;
const splitLabel=el('span'),crossLabel=el('span'),readingLabel=el('span'),lemmaLabel=el('span');
function searchOption(input,label){
 const box=el('label');box.append(input,label);return box
}
function optionName(input,label,full,short=full){
 input.setAttribute('aria-label',full);
 label.textContent=short;
 if(short!==full)label.append(el('span','optionSuffix',full.slice(short.length)))
}
const searchGuide=el('div','searchGuide');searchGuide.id='searchGuide';searchGuide.hidden=true;
function toggleGuide(){
 searchGuide.hidden=!searchGuide.hidden;guideToggle.setAttribute('aria-expanded',String(!searchGuide.hidden))
}
const guideToggle=btn('',toggleGuide,null,'guideToggle');
guideToggle.append(el('span','','?'));guideToggle.setAttribute('aria-controls','searchGuide');guideToggle.setAttribute('aria-expanded','false');
searchTools.append(searchOption(splitCheck,splitLabel),searchOption(crossCheck,crossLabel),searchOption(readingCheck,readingLabel),searchOption(lemmaCheck,lemmaLabel),guideToggle);
$('.searchrow').after(searchTools,searchGuide);
const searchOptions=()=>({split:splitCheck.checked,cross:crossCheck.checked,reading:readingCheck.checked,lemma:lemmaCheck.checked});
const searchKeys=new Map([['F1',splitCheck],['F2',crossCheck],['F3',readingCheck],['F4',lemmaCheck]]);
for(const [key,control] of searchKeys){
 control.setAttribute('aria-keyshortcuts',key);
 control.onchange=()=>refreshSearch()
}
$('#info').setAttribute('aria-keyshortcuts','i');
function labelSearch(){
 searchTools.hidden=!refined;
 if(!refined&&!searchGuide.hidden)toggleGuide();
 optionName(splitCheck,splitLabel,msg('分词检索','分割検索','Split words'),msg('分词','分割','Split'));
 splitLabel.parentNode.title=msg('按空格分词，同一首歌须包含每个词。关闭后按整段搜索。','空白で区切った語をすべて含む曲を検索します。オフで入力全体をひとつのフレーズとして検索します。','Match every space-separated word in the same song. Turn off to search as one phrase.');
 optionName(crossCheck,crossLabel,msg('多语检索','多言語','Multilingual'),msg('多语','多言語','Multi'));
 optionName(readingCheck,readingLabel,msg('读音检索','読み検索','Readings'),msg('读音','読み','Readings'));
 optionName(lemmaCheck,lemmaLabel,msg('原形检索','原形検索','Base form'),msg('原形','原形','Base'));
 lemmaLabel.parentNode.title=msg('输入原形，也能找到活用和异写。关闭后按原有方式搜索。','辞書形で活用形や表記の違いも検索します。','Use the dictionary form to include inflections and spelling variants.');
 crossLabel.parentNode.title=msg('支持简繁汉字、中英文常用词句、歌手别名和外来词原拼。','異体字、中国語・英語の語句、歌い手の別名、外来語の原綴りで検索できます。','Search by common English or Chinese phrases, Chinese character variants, artist aliases and loanword spellings.');
 readingLabel.parentNode.title=msg('可用假名、罗马字或汉字与假名混写。关闭后区分平假名和片假名。','かな、ローマ字、漢字とかなの混ぜ書きに対応。オフではひらがなとカタカナを区別します。','Search by kana, romaji or a mix of kanji and kana. Turn off to distinguish hiragana from katakana.');
 for(const [key,control] of searchKeys)control.parentNode.title+=' ('+key+')';
 guideToggle.title=msg('搜索用法与快捷键','検索のヒントとショートカット','Search tips and shortcuts');guideToggle.setAttribute('aria-label',guideToggle.title);
 const shortcuts=el('details');
 shortcuts.open=!!searchGuide.querySelector('details[open]');
 shortcuts.append(el('summary','',msg('键盘快捷键','キーボードショートカット','Keyboard shortcuts')),...shortcutHints());
 searchGuide.replaceChildren(...[
  msg('分词　花火 きみ yume 夏天，四个词在同一首歌里。关闭后搜索整句。','分割　花火 きみ yume 夏天 の全語を含む曲を検索。オフでフレーズ検索。','Split words　花火 きみ yume 夏天 finds all four in one song. Turn off for an exact phrase.'),
  msg('多语　用「想见你」或 I miss you 搜「会いたい」。','多言語　想见你 や I miss you で「会いたい」を検索。','Multilingual　Try I miss you or 想见你 for 会いたい.'),
  msg('读音　用 はなび 或 hanabi 搜「花火」。','読み　はなび や hanabi で「花火」を検索。','Readings　Try はなび or hanabi for 花火.'),
  msg('原形　用「泣く」搜「泣いた」「泣いて」。','原形　「泣く」で「泣いた」「泣いて」も検索。','Base form　Try 泣く to find 泣いた and 泣いて.')
 ].map(t=>el('p','',t)),shortcuts);
}
const help=el('div','shortcuts');$('#about .aboutHelp').append(help);
const preferences=el('div','displayPrefs');
function preference(id,change){
 const row=el('label'),control=el('input'),caption=el('span');
 control.id=id;control.type='checkbox';control.setAttribute('role','switch');
 control.onchange=()=>change(control.checked);
 row.append(caption,control);preferences.append(row);
 return {control,caption}
}
const follow=preference('followSystem',checked=>display.set({
 mode:checked?'system':document.documentElement.classList.contains('dark')?'dark':'light'
}));
const tips=preference('showHints',hints=>display.set({hints}));
$('#about .aboutHelp').before(preferences);
function showPreferences(){
 follow.control.checked=display.auto;
 tips.control.checked=display.hints;
 labelTone()
}
window.addEventListener('mf-display',showPreferences);
showPreferences();

// Keep the result count and reset action in view when filters scroll.
list.before($('#count'));
const listTop=el('button','listTop');
listTop.type='button';listTop.append(icon('top',19));listTop.hidden=true;
listTop.setAttribute('aria-keyshortcuts','Shift+t');
list.after(listTop);
function updateListTop(){listTop.hidden=list.scrollTop<1}
list.addEventListener('scroll',updateListTop,{passive:true});
listTop.onclick=()=>list.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
const infoLabel=el('span','infoLabel');$('#info').append(infoLabel);
for(const [trigger,id] of [['add','importer'],['save','exporter'],['info','about']]){
 const opener=$('#'+trigger);
 opener.addEventListener('click',()=>{
  if(!refined||!menu.contains(opener))return;
  $('#'+id).addEventListener('close',()=>{
   if(!document.querySelector('dialog[open]'))(more.hidden?opener:more).focus({preventScroll:true})
  },{once:true});
  closeMenu()
 })
}
const floating=el('div','floating');article.prepend(floating);
const anchor=btn('',()=>{article.scrollTop=0;$('#hero h2')?.focus({preventScroll:true})},null,'now');
anchor.setAttribute('aria-keyshortcuts','t');
const toIndex=btn('',toList,'back','toIndex');
floating.append(el('span','titlePaper'),toIndex,anchor);
let landedAt=null;
function atMatch(){return refined&&landedAt!==null&&spot>=0&&Math.abs(article.scrollTop-landedAt)<1}
function releaseLanding(){
 landedAt=null;
 $('.foot').style.removeProperty('margin-bottom')
}
const entryURL=location.href;
const lineIndexes=new Map(),expandedSongs=new Set();
let expansionQuery='';
function syncExpansion(q){
 if(q!==expansionQuery){expandedSongs.clear();expansionQuery=q}
}
switchStyle.textContent=__SWITCH__;previewStyle.textContent=__STYLE__;document.head.append(switchStyle,previewStyle);
function closeMenu(){menu.hidden=true;more.setAttribute('aria-expanded','false')}
function openMenu(){menu.hidden=false;more.setAttribute('aria-expanded','true');menu.querySelector('button:not([hidden])')?.focus()}
function setHeader(){
 closeMenu();const squeeze=refined&&compact.matches;
 if(squeeze){menu.append($('#add'),$('#save'),$('#info'))}
 else if(menu.children.length){header.insertBefore($('#add'),$('.languages'));header.insertBefore($('#save'),$('.languages'));header.insertBefore($('#info'),more)}
 infoLabel.hidden=!squeeze;more.hidden=!squeeze;under.hidden=hint.hidden=help.hidden=!refined;
 previewStyle.disabled=!refined;floating.hidden=!refined;
 document.body.classList.toggle('newLook',refined)
}
function updateLabels(){
 $('#aboutHeading').textContent='Mafumafu Songbook';
 $('#aboutSummary').textContent=msg(
  '在这里可以离线阅读日文歌词、查看创作署名和投稿链接。支持多语检索和读音检索，也可以按年份、专辑或演唱企划筛选。',
  '日本語の歌詞やクレジット、投稿先をオフラインで確認できる歌詞集です。多言語検索や読み検索のほか、公開年・アルバム・ユニットでの絞り込みができます。',
  'Browse Japanese lyrics, credits and video links offline. Search in multiple languages or by pronunciation, and filter by year, album or group.'
 );
 $('#aboutScope').textContent=msg(
  '收录まふまふ独立作词或与他人共同作词的歌曲，包括由其他歌手演唱的作品。',
  'まふまふが単独または共同で作詞した楽曲を収録しています。他の歌い手やアーティストが歌う曲も含みます。',
  'The collection covers songs whose lyrics Mafumafu wrote or co-wrote, including songs performed by other artists.'
 );
 follow.caption.textContent=msg('昼夜跟随系统','システムの外観に合わせる','Follow system appearance');
 tips.caption.textContent=msg('显示指引标签','ツールチップを表示','Show tooltips');
 listTop.setAttribute('aria-label',msg('回到搜索列表顶部，不切歌（Shift + T）','曲を変えずに検索結果の先頭へ（Shift + T）','Scroll to the top of the results without changing songs (Shift + T)'));
 labelSearch();
 maintenanceLabels();
 more.title=msg('更多操作','その他の操作','More options');more.setAttribute('aria-label',more.title);
 under.textContent=under.title=toIndex.title=msg('回到曲目','曲目に戻る','Back to list');
 for(const b of [under,toIndex])b.setAttribute('aria-label',under.title);
 infoLabel.textContent=msg('关于与使用条款','この歌詞集と利用条件','About and terms');
 help.replaceChildren(el('p','',msg(
  '点歌名从头读，点歌名下方的歌词跳到原句。点 Aa 恢复默认字号，左侧行号按钮只标每段的第一行。',
  '曲名を押すと曲の先頭へ、一致した歌詞を押すとその行へ移動します。Aa で文字サイズを戻せます。左のボタンで各段落の先頭に行番号を表示できます。',
  'Select a title to read from the start, or a matching line to jump to it. Aa resets the text size. The button on the left numbers the first line of each stanza.'
 )),el('p','',msg(
  '搜索后自动选中第一首。当前歌曲有匹配歌词时，按 ↓ 跳到第一句，再按 ↓ 展开其余几句。用 ↑ ↓ 逐句跳转。',
  '検索すると先頭の曲が選ばれます。歌詞に一致する行があるときは、↓ で最初の行に移動します。もう一度 ↓ で一覧を開き、↑ ↓ で前後の一致行に移動できます。',
  'Search selects the first song. Press ↓ to jump to its first matching line. Press ↓ again to show all matching lines, then use ↑ and ↓ to move between them.'
 )),...shortcutHints());
 setHeader()
}
compact.addEventListener('change',setHeader);
document.addEventListener('click',e=>{if(!menu.hidden&&!more.contains(e.target))closeMenu()});
function locatedLine(){return list.querySelector('.lineJump[aria-current="location"]')}
function currentEntry(){return locatedLine()||list.querySelector('.item[aria-current] .songLink')}
function revealCurrent(){currentEntry()?.scrollIntoView({block:'nearest'})}
// Anchor the title's first line, independent of wrapped credits and open lyrics.
let songPosition=null;
function titleOffset(id){
 const title=list.querySelector('.item[data-id="'+id+'"] .songHead');
 if(!title||!list.clientHeight)return null;
 const rect=title.getBoundingClientRect(),y=rect.top-list.getBoundingClientRect().top;
 // Retain the requested position across rounding and list-end clamping.
 // A manual scroll or a new selection establishes a new position.
 if(songPosition?.title===title&&Math.abs(songPosition.actual-y)<1)return songPosition.target;
 return y+rect.height>0&&y<list.clientHeight?y:null
}
function placeSongTitle(){
 if(!songPosition?.pending||!list.clientHeight)return;
 const title=list.querySelector('.item[aria-current] .songHead');
 if(!title||locatedLine()){songPosition=null;revealCurrent();return}
 const area=list.getBoundingClientRect(),rect=title.getBoundingClientRect();
 const inset=rect.top-title.parentElement.getBoundingClientRect().top;
 const target=songPosition.target??(list.clientHeight-rect.height)/2;
 const y=Math.max(inset,Math.min(target,list.clientHeight-rect.height-4));
 list.scrollTop+=rect.top-area.top-y;
 songPosition={target,title,actual:title.getBoundingClientRect().top-area.top}
}
function stepSong(song){
 const target=list.clientHeight?titleOffset(current):songPosition?.target;
 openRow(song);
 songPosition={target,pending:true};
 placeSongTitle()
}
function toList(){
 if(narrow.matches&&history.state?.mfPane==='reader'&&document.body.classList.contains('read')){
  history.back();return
 }
 showList()
}
function showList(){
 document.body.classList.remove('read');
 if(songPosition?.pending)placeSongTitle();else revealCurrent();
 (currentEntry()||input).focus({preventScroll:true})
}
// Give the mobile reader one history entry, preserving the actual list DOM on return.
function persistSong(){
 const u=new URL(location.href);u.hash=current?'song='+current:'';
 if(u.href!==location.href)history.replaceState(history.state,'',u.href)
}
function enterReader(id){
 if(narrow.matches&&!document.body.classList.contains('read')){
  songPosition={target:titleOffset(id)};
  const u=new URL(location.href);u.hash='song='+id;
  history.replaceState({mfPane:'list'},'',location.href);
  history.pushState({mfPane:'reader'},'',u.href)
 }
 document.body.classList.add('read')
}
window.addEventListener('popstate',e=>{
 if(!refined||!e.state?.mfPane)return;
 const u=new URL(location.href);
 if(u.searchParams.has('lang'))u.searchParams.set('lang',lang);
 if(u.href!==location.href)history.replaceState(e.state,'',u.href);
 if(e.state.mfPane==='list'){showList();persistSong();return}
 if(!tracks.length){showList();persistSong();return}
 const id=Number(u.hash.slice(6));
 if(id!==current&&tracks.some(x=>x.id===id)){current=id;show()}
 document.body.classList.add('read');persistSong();updateBar()
});
function openRow(x){
 songPosition=null;
 enterReader(x.id);current=x.id;show();persistSong();
 $('#hero h2')?.focus({preventScroll:true})
}
function refreshSearch(keepSong=false){
 const old=current,y=article.scrollTop,lastHit=spot,landed=atMatch();
 if(input.value.trim())keepSong=false;
 draw(keepSong?v:undefined,!keepSong);
 if(keepSong&&old===current){
  if(lastHit>=0)selectHit(lastHit);
  if(landed&&activeMark)positionMatch(activeMark);else article.scrollTop=y;
  revealCurrent()
 }
 updateBar()
}
function resetSearch(){
 active.clear();openPanels.clear();
 for(const id of ['scope','year','status'])$('#'+id).selectedIndex=0;
 refreshSearch(true);input.focus()
}
function formatRow(row,x,name,title,q,scope){
 const year=x.date.slice(0,4),sub=name.querySelector('small');
 const button=el('button','songLink'),cap=el('span','songHead');
 const when=el('time','',year);
 cap.append(title,when);sub.replaceChildren(creditText(lookup.mark(x.artist,x)));if(tag(x))sub.append('　'+tr(tag(x)));
 button.append(el('i','',code(x.no)),cap,sub);
 button.title=msg('从歌首阅读','曲の先頭から読む','Read from the beginning');
 button.onclick=()=>openRow(x);
 row.replaceChildren(button);
 const meta=name.querySelector('.clue');
 if(meta)button.append(meta);
 if(!q||(scope&&scope!=='lyrics'))return;
 const matches=matchingLines(x);
 if(!matches.length)return;
 const strip=el('div','lineStrip');
 const caption=msg('定位到歌词原句','歌詞の該当箇所へ','Jump to the matching line');
 const versions=matches.some(m=>m.version!==matches[0].version);
 let position=0;
 function renderLine(button,i){
  const match=matches[i],clue=el('span','clue'),text=match.text.trim();
  clue.lang='ja';clue.append(markedText(text,match.ranges.map(([a,b])=>[a-match.start,b-match.start]),match.start));
  const version=versions?fileLabel(x.files[match.version].label):'';
  if(version)clue.append(el('span','matchVersion',version));
  button.replaceChildren(clue,icon('next',15));
  button.title=text;
  button.setAttribute('aria-label',[caption,version,text].filter(Boolean).join(' · '))
 }
 function paint(i){
  position=i;renderLine(jump,i)
 }
 function markPosition(){
  locatedLine()?.removeAttribute('aria-current');
  const active=jump.hidden?strip.querySelector('.matchList').children[position]:jump;
  active.setAttribute('aria-current','location');
  if(!narrow.matches&&jump.hidden)active.scrollIntoView({block:'nearest'})
 }
 function locate(i){
  const match=matches[i];
  enterReader(x.id);
  if(current!==x.id||v!==match.version){current=x.id;show(match.version)}
  persistSong();goToHit(match.first,narrow.matches);
  // Clicks do not focus buttons in every browser. Keep keys on the visible pane.
  if(!narrow.matches){
   locatedLine()?.focus({preventScroll:true});
   if(!jump.hidden)jump.scrollIntoView({block:'nearest'})
  }
 }
 const jump=btn(caption,()=>locate(position),null,'lineJump');
 strip.append(jump);row.append(strip);
 const navigation={
  first:()=>locate(0),
  select(version,hit){
   const i=matches.findIndex(m=>m.version===version&&hit>=m.first&&hit<=m.last);
   if(i<0)return;
   if(position!==i)paint(i);
   markPosition();return matches[i]
  }
 };
 lineIndexes.set(x.id,navigation);
 if(matches.length>1){
  const label=msg('展开其余几句','一致した歌詞をすべて表示','Show all matching lines');
  const collapse=msg('收起其余几句','一致した歌詞を折りたたむ','Collapse matching lines');
  const toggle=btn(label,expand,'down','matchToggle');
  const choices=el('div','matchList');choices.id='matched-'+x.id;
  choices.setAttribute('role','group');choices.setAttribute('aria-label',x.title);
  toggle.setAttribute('aria-controls',choices.id);
  strip.prepend(toggle);strip.append(choices);
  function setExpanded(open){
   if(open)expandedSongs.add(x.id);else expandedSongs.delete(x.id);
   jump.hidden=open;choices.hidden=!open;
   if(strip.querySelector('[aria-current="location"]'))markPosition();
   toggle.title=open?collapse:label;
   toggle.setAttribute('aria-label',x.title+' · '+toggle.title);
   toggle.setAttribute('aria-expanded',String(open))
  }
  if(expandedSongs.has(x.id))buildChoices();
  setExpanded(expandedSongs.has(x.id));
  function buildChoices(){
   if(!choices.childElementCount){
    const entries=document.createDocumentFragment();
    matches.forEach((m,i)=>{
     const entry=btn(caption,()=>locate(i),null,'lineJump matchChoice');
     renderLine(entry,i);entries.append(entry)
    });
    choices.append(entries)
   }
  }
  function openChoices(){
   buildChoices();setExpanded(true);
   // Keep the song heading in view while revealing as many lines as fit.
   const area=list.getBoundingClientRect(),box=row.getBoundingClientRect();
   const overflow=box.bottom-area.bottom;
   if(box.top<area.top||overflow>0)list.scrollTop+=Math.min(box.top-area.top,Math.max(0,overflow));
  }
  function expand(event){
   if(!choices.hidden){setExpanded(false);return}
   openChoices();
   if(event.detail===0)choices.children[position].focus();
   else toggle.focus({preventScroll:true})
  }
  navigation.collapse=()=>setExpanded(false);
  navigation.keydown=e=>{
   if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
   const reading=e.target===activeMark;
   const target=reading?locatedLine():e.target.closest('.lineJump,.matchToggle');
   if(!target||!strip.contains(target))return;
   if(choices.hidden){
    if(e.key!=='ArrowDown'||(target!==toggle&&!target.hasAttribute('aria-current')))return;
    e.preventDefault();e.stopPropagation();
    openChoices();
    if(reading&&narrow.matches)toList();
    else choices.children[position].focus();
    hintMatchList(e,true);return
   }
   if(!reading&&target!==toggle&&(e.key==='Home'||e.key==='End')){
    e.preventDefault();e.stopPropagation();
    const first=e.key==='Home';
    (first?choices.firstElementChild:choices.lastElementChild).focus();
    showKeyHint(e,first?msg('选中第一句','最初の行を選択','Select first match'):msg('选中最后一句','最後の行を選択','Select last match'));return
   }
   if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
   e.preventDefault();e.stopPropagation();
   const from=target===toggle?choices.querySelector('[aria-current="location"]'):target;
   const down=e.key==='ArrowDown';
   const dest=from?(down?from.nextElementSibling:from.previousElementSibling)
                  :(down?choices.firstElementChild:choices.lastElementChild);
   // Reuse the click path, including lyric versions and repeated occurrences.
   if(dest){dest.click();hintLyricMove(e,down)}
  };
  strip.addEventListener('keydown',navigation.keydown)
 }
 paint(0);
}
// Group by the source line, not its wording. A repeated chorus is a different destination.
function matchingLines(song){
 const result=[];
 lookup.results.get(song.id)?.lines.forEach((hits,version)=>{
  const text=bodyOf(song.files[version].text);
  let last=null;
  hits.forEach(([start,end],hit)=>{
   const lineStart=text.lastIndexOf('\n',start)+1;
   if(last&&last.source===lineStart){last.last=hit;last.ranges.push([start,end]);return}
   const next=text.indexOf('\n',end),line=text.slice(lineStart,next<0?text.length:next);
   last={version,source:lineStart,start:lineStart+line.length-line.trimStart().length,first:hit,last:hit,ranges:[[start,end]],text:line.trim()};
   result.push(last)
  })
 });
 return result
}
// A song can have highlighted matches without a selected line.
let highlightsDismissed=false;
function restoreHighlights(){
 if(!highlightsDismissed)return;
 const file=tracks.find(song=>song.id===current)?.files[v];
 if(file)renderLyrics(bodyOf(file.text))
}
function clearLocation(){
 locatedLine()?.removeAttribute('aria-current');
 activeMark=null;spot=-1;landedAt=null
}
function dismissMatch(event){
 if(event.defaultPrevented)return;
 const selection=window.getSelection();
 if(selection&&!selection.isCollapsed&&event.currentTarget.contains(selection.anchorNode))return;
 // Return arrow keys to the browser's native scroll container, even when
 // the reader was opened at a song title without selecting a match.
 if(event.currentTarget===article)article.focus({preventScroll:true});
 if(lyricsBox.querySelector('mark'))clearHighlight()
}
function clearHighlight(reveal=true){
 // Keep stanza markers, scroll position and any space reserved for a jump.
 const hadLocation=!!activeMark;
 clearLocation();
 highlightsDismissed=true;
 for(const mark of lyricsBox.querySelectorAll('mark'))mark.replaceWith(...mark.childNodes);
 if(reveal&&hadLocation&&!narrow.matches)revealCurrent()
}
article.tabIndex=-1;
article.addEventListener('click',event=>{
 if(event.target===article||lyricsBox.contains(event.target))dismissMatch(event)
});
// Clear the old location before a tag filter can restore it during redraw.
$('#hero').addEventListener('click',dismissMatch,true);
function resetReading(){
 highlightsDismissed=false;
 clearKeyHint();
 clearLocation();
 releaseLanding();
 floating.classList.remove('visible');anchor.textContent='';
 article.classList.toggle('blank',!tracks.length);
 $('.foot').hidden=!tracks.length;
 $('#hero').classList.remove('withDetails');
}
function showEmpty(){
 if(narrow.matches)document.body.classList.remove('read');
 const title=msg('没有匹配的歌曲','該当する曲がありません','No matching songs');
 const text=msg('保留关键词或筛选条件，放宽另一项再找。','キーワードか絞り込み条件を変えてください。','Change your search or remove a filter.');
 const box=el('div','noResults'),titleEl=el('h2','',title);box.append(titleEl);
 const hasFilter=active.size||$('#year').value||$('#status').value||$('#scope').value;
 if(input.value&&hasFilter)box.append(el('p','dim',text));
 if(input.value)box.append(btn(msg('清除关键词','検索語を消す','Clear search'),()=>{input.value='';refreshSearch();input.focus()}));
 if(hasFilter)box.append(btn(msg('移除筛选','絞り込みを解除','Remove filters'),resetSearch));
 if(narrow.matches)list.replaceChildren(box);else $('#hero').append(box);
}
// Each picker shares the active platform's anchor. Shift only when close to the edge.
function alignPostOptions(){
 const toggle=document.querySelector('#hero .post-toggle[aria-expanded="true"]');
 if(!refined||!toggle)return;
 const menu=toggle.nextElementSibling;
 if(!menu?.matches('.post-options:not([hidden])'))return;
 const bounds=article.getBoundingClientRect(),button=toggle.getBoundingClientRect();
 const width=menu.offsetWidth;
 const left=Math.max(bounds.left+5,Math.min(button.left,bounds.left+article.clientWidth-width-5));
 menu.style.left=(left-button.left)+'px';
 menu.style.setProperty('--pointer',button.left-left+button.width/2+'px')
}
window.addEventListener('resize',alignPostOptions);
document.addEventListener('focusin',e=>{
 if(refined&&!e.target.closest('.postAnchor'))closeEditions()
});
function formatSong(x){
 const hero=$('#hero'),heading=hero.querySelector('h2'),id=hero.querySelector('.idnum');
 if(lineIndexes.has(x.id))heading.setAttribute('aria-keyshortcuts','ArrowDown');
 heading.classList.toggle('latinTitle',/^[a-z0-9]/i.test(x.title)&&!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(x.title));
 heading.classList.toggle('longTitle',Array.from(x.title).length>16);heading.tabIndex=-1;anchor.textContent=x.title;anchor.lang='ja';anchor.append(icon('up',13));
 anchor.title=msg('回到歌词顶部（T）','歌詞の先頭へ（T）','Back to the top of the lyrics (T)');anchor.setAttribute('aria-label',x.title+' · '+anchor.title);
 // Keep the two phrases intact without changing the searchable or copied title.
 const pair=x.title.match(/^(.{1,8}と)([\p{Script=Katakana}ー]{2,}.{0,6})$/u);
 if(pair&&Array.from(x.title).length<=16){
  heading.replaceChildren(el('span','',pair[1]),el('wbr'),el('span','',pair[2]));
  heading.classList.add('phraseTitle')
 }
 const titleLine=el('div','titleLine');titleLine.append(heading,id);hero.prepend(titleLine);
 id.textContent='No. '+code(x.no);if(x.date)id.append(el('time','',x.date.replaceAll('-','.')));
 for(const line of hero.querySelectorAll('.roles')){
  const byName=new Map();
  for(const item of [...line.children]){
   const author=item.lastChild.textContent,first=byName.get(author);
   if(first){first.firstChild.append((lang==='en'?' / ':'・')+item.firstChild.textContent);item.remove()}else byName.set(author,item)
  }
  const singer=line.previousElementSibling;if(singer?.classList.contains('meta'))line.prepend(singer)
 }
 const ed=hero.querySelector('.ed'),tags=hero.querySelector('.badges');
 if(ed){
  const entries=ed.querySelector('.release-list');
  if(!entries.childElementCount)entries.remove();
  for(const a of ed.querySelectorAll('a.post-link'))a.append(icon('external',12))
 }
 if(tags&&!tags.childElementCount)tags.remove();
}
function selectHit(i){
 // Reuse offsets from the selected source line, even when a chorus repeats verbatim.
 const line=lineIndexes.get(current)?.select(v,i);
 if(!line)return;
 restoreHighlights();
 // The index is relative to this lyric version, including repeated choruses.
 const marks=lyricsBox.querySelectorAll('mark');
 activeMark?.removeAttribute('tabindex');
 for(const mark of lyricsBox.querySelectorAll('mark.exact'))mark.classList.remove('exact');
 for(let n=line.first;n<=line.last;n++)marks[n].classList.add('exact');
 spot=i;activeMark=marks[i];
 activeMark.tabIndex=-1;
 return activeMark
}
// A search jump may land at the full masthead or in the lyrics, never halfway through the credits.
function positionMatch(mark){
 const height=article.clientHeight;
 if(!height||!mark)return;
 releaseLanding();
 const origin=article.getBoundingClientRect().top-article.scrollTop;
 const rect=mark.getBoundingClientRect();
 const line=parseFloat(getComputedStyle(lyricsBox).lineHeight);
 const bottom=rect.bottom-origin;
 const bar=floating.offsetHeight;
 const boundary=Math.ceil(tools.getBoundingClientRect().bottom-origin-bar)+1;
 const fits=bottom+line<=height || (bottom<=height-5 && article.scrollHeight-height<boundary);
 if(fits){
  article.scrollTop=0
 }else{
  // With short texts allow the toolbar to scroll entirely behind the compact title.
  const shortage=boundary-(article.scrollHeight-height);
  if(shortage>0)$('.foot').style.marginBottom=(shortage+1)+'px';
  const top=rect.top-origin;
  const target=Math.max(bar+8,Math.min(height*.35,height-rect.height-8));
  article.scrollTop=Math.max(boundary,top-target)
 }
 landedAt=article.scrollTop;
 updateBar()
}
function goToHit(i,focus){
 const m=selectHit(i);if(!m)return;
 positionMatch(m);
 if(focus)m.focus({preventScroll:true});
}
function formatReading(text,smaller,larger,save){
 const controls=el('div','sizing');
 for(const [button,g] of [[smaller,'minus'],[larger,'plus']]){
  const plus=button===larger;
  button.classList.add(plus?'larger':'smaller');
  button.setAttribute('aria-label',button.textContent);button.title=button.textContent+(plus?' (+)':' (−)');
  button.setAttribute('aria-keyshortcuts',plus?'= Plus':'-');button.replaceChildren(icon(g,15))
 }
 const reset=btn(msg('恢复默认字号','文字サイズを戻す','Reset font size'),()=>{size=18;lyricsBox.style.removeProperty('--text')},null,'defaultSize');
 reset.title+=' (0)';reset.setAttribute('aria-keyshortcuts','0');
 reset.textContent='Aa';controls.append(smaller,reset,larger);
 save.classList.add('saveTxt');save.setAttribute('aria-keyshortcuts','Meta+s Control+s');
 save.setAttribute('aria-label',save.textContent);save.title=save.textContent+' ('+saveKey+')';save.replaceChildren(icon('download',15),'TXT');
 const lineBtn=btn(msg('显示或隐藏段首行号','段落の行番号','Toggle stanza line numbers'),()=>{showLines=!showLines;applyLines()},'line','lineBtn');
 const applyLines=()=>{lyricsBox.classList.toggle('numbers',showLines);lineBtn.setAttribute('aria-pressed',String(showLines))};
 applyLines();
 const choose=tools.querySelector('select');
 tools.replaceChildren(lineBtn,controls);
 if(choose)tools.append(choose);
 tools.append(save);
 renderLyrics(text)
}
function renderLyrics(original){
 highlightsDismissed=false;
 const ranges=lookup.results.get(current)?.lines[v];
 lyricsBox.replaceChildren(ranges?markedText(original,ranges):original);
 // Resolve line numbers and search offsets against the original body.
 const anchors=[];
 let number=0,previousBlank=true,pos=0;
 for(const line of original.split('\n')){
  if(line.trim()){number++;if(previousBlank)anchors.push({pos,number})}
  previousBlank=!line.trim();pos+=line.length+1
 }
 const nodes=[...lyricsBox.childNodes];pos=0;
 for(const node of nodes){
  const end=pos+node.textContent.length;
  let fragment=node,offset=pos;
  while(anchors.length&&anchors[0].pos<end){
   const point=anchors.shift(),no=el('span','stanza');no.dataset.line=String(point.number).padStart(2,'0');no.setAttribute('aria-hidden','true');
   if(fragment.nodeType===3&&point.pos>offset){fragment=fragment.splitText(point.pos-offset);offset=point.pos}
   fragment.before(no)
  }
  pos=end
 }
 // Only the reader collapses stanza gaps. Keep indentation on the next line.
 for(const node of lyricsBox.childNodes){
  if(node.nodeType===3)node.data=node.data.replace(/\n(?:[^\S\n]*\n)+/g,'\n\n')
 }
 updateBar()
}
function updateBar(){
 const visible=refined&&tracks.length&&article.scrollTop>0&&article.scrollTop+floating.offsetHeight>=tools.offsetTop+tools.offsetHeight;
 floating.classList.toggle('visible',!!visible);
}
article.addEventListener('scroll',()=>{
 if(landedAt!==null&&!atMatch())landedAt=null;
 updateBar()
},{passive:true});
// Re-evaluate after wrapping, font changes or viewport resizing. Manual scrolling stays free.
const layoutObserver=new ResizeObserver(()=>{
 if(atMatch())positionMatch(activeMark);
 else updateBar()
});
for(const node of [article,$('#hero'),tools,lyricsBox])layoutObserver.observe(node);
function plainArrow(e){
 return !e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&
  (e.key==='ArrowUp'||e.key==='ArrowDown')
}
// Focus determines the arrow mode. Switching it never redraws the current
// lyric or discards the location, unlike dismissing a match with a click.
const modeHint=el('div','modeHint');
modeHint.setAttribute('role','status');modeHint.setAttribute('aria-atomic','true');
// A manual popover stays above the Info dialog without taking keyboard focus.
if(modeHint.showPopover)modeHint.setAttribute('popover','manual');
document.body.append(modeHint);
let modeTimer;
function clearKeyHint(){
 clearTimeout(modeTimer);
 if(modeHint.showPopover&&modeHint.matches(':popover-open'))modeHint.hidePopover();
 modeHint.textContent=''
}
window.addEventListener('mf-display',()=>{if(!display.hints)clearKeyHint()});
function shortcutLabel(event){
 if(typeof event==='string')return event;
 const names={Escape:'Esc',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',' ':'Space'};
 let key=names[event.key]||event.key;
 if(key.length===1)key=key.toUpperCase();
 if(key==='+'&&event.shiftKey&&event.code==='Equal')key='=';
 return [event.metaKey&&'⌘',event.ctrlKey&&'Ctrl',event.shiftKey&&'Shift',key].filter(Boolean).join(' + ')
}
function showKeyHint(e,message,warning=false){
 if(!display.hints&&!warning)return;
 clearTimeout(modeTimer);
 const shortcut=shortcutLabel(e);
 if(modeHint.textContent!==shortcut+' '+message){
  modeHint.replaceChildren(el('kbd','',shortcut),' ',el('span','',message))
 }
 if(modeHint.showPopover&&!modeHint.matches(':popover-open'))modeHint.showPopover();
 modeTimer=setTimeout(clearKeyHint,1500)
}
function hintSearch(e,select=false){
 showKeyHint(e,select&&input.value?msg('选中搜索词','検索語を選択','Select search text'):msg('搜索歌曲和歌词','曲名・歌詞を検索','Search songs and lyrics'))
}
function hintInfo(e,open){
 showKeyHint(e,open?msg('打开信息','情報を開く','Open info'):msg('关闭信息','情報を閉じる','Close info'))
}
function hintMatchList(e,open){
 showKeyHint(e,open?msg('展开相关歌词','一致した歌詞を展開','Expand matching lines'):msg('收起相关歌词','一致した歌詞を折りたたむ','Collapse matching lines'))
}
function hintLyricMove(e,down){
 showKeyHint(e,down?msg('下一句','次の行','Next match'):msg('上一句','前の行','Previous match'))
}
// One Escape press handles one layer. Native dialogs keep their own cancel
// handlers, including the unsaved draft confirmation.
function exitCurrentAction(e){
 if(e.repeat){e.preventDefault();return}
 if(document.querySelector('dialog[open]')||e.target.isContentEditable)return;
 if(e.target!==input&&e.target.matches('input,textarea,select'))return;
 const inSearch=e.target===input;
 const listVisible=!narrow.matches||!document.body.classList.contains('read');
 // Browsers otherwise clear a search input before the next Escape.
 if(inSearch)e.preventDefault();
 if(!menu.hidden){
  closeMenu();more.focus({preventScroll:true});
  showKeyHint(e,msg('关闭菜单','メニューを閉じる','Close menu'))
 }else if($('#hero .post-toggle[aria-expanded=true]')){
  closeEditions(!inSearch);
  showKeyHint(e,msg('收起投稿版本','投稿一覧を閉じる','Close video versions'))
 }else if(listVisible&&!searchGuide.hidden){
  toggleGuide();
  if(searchGuide.contains(e.target))guideToggle.focus({preventScroll:true});
  showKeyHint(e,msg('收起搜索用法','検索のヒントを閉じる','Close search tips'))
 }else if(listVisible&&openPanels.size){
  const id=[...openPanels].pop(),fromTags=e.target.closest('#tags');
  openPanels.delete(id);tagbar();
  if(fromTags)$('#tags .'+id).focus({preventScroll:true});
  showKeyHint(e,id==='albums'?msg('收起专辑','アルバムを折りたたむ','Collapse albums'):msg('收起更多标签','タグを折りたたむ','Collapse tags'))
 }else if(lyricsBox.querySelector('mark')&&article.clientHeight){
  clearHighlight();
  if(!inSearch)focusSelectedTitle();
  showKeyHint(e,msg('清除歌词高亮','歌詞の強調を解除','Clear lyric highlights'))
 }else if(expandedSongs.has(current)&&lineIndexes.get(current)?.collapse){
  lineIndexes.get(current).collapse();
  if(!inSearch)focusSelectedTitle();
  hintMatchList(e,false)
 }else if(inSearch){
  input.blur();
  showKeyHint(e,msg('退出搜索框','検索欄から移動','Leave search field'))
 }else return;
 e.preventDefault()
}
function focusSelectedTitle(){
 const target=narrow.matches&&!document.body.classList.contains('read')?currentEntry():$('#hero h2');
 target?.focus({preventScroll:true})
}
function pageShortcut(e){
 if(e.shiftKey||e.target.isContentEditable)return false;
 if(e.ctrlKey||e.metaKey){
  if(e.ctrlKey===e.metaKey||e.key.toLowerCase()!=='s'||document.querySelector('dialog[open]'))return false;
  e.preventDefault();
  if(e.repeat)return true;
  // Reuse the displayed version's TXT action, never the library export or editor.
  const save=tools.querySelector('.saveTxt');
  if(save?.getClientRects().length){
   save.click();
   showKeyHint(e,msg('下载当前歌词 TXT','表示中の歌詞を TXT で保存','Download lyrics as TXT'))
  }
  else showKeyHint(e,msg('请先打开有歌词的歌曲','歌詞のある曲を開いてください','Open a song with lyrics first'),true);
  return true
 }
 const about=$('#about');
 const info=e.key.toLowerCase()==='i';
 if(info&&about.open&&!document.querySelector('dialog[open]:not(#about)')){
  e.preventDefault();if(!e.repeat){about.close();hintInfo(e,false)}return true
 }
 if(document.querySelector('dialog[open]'))return false;
 const control=searchKeys.get(e.key);
 if(control){
  e.preventDefault();if(e.repeat)return true;
  const fromTitle=e.target.closest('.songLink');
  const wasJump=e.target===activeMark||e.target.matches('#hero h2,.lineJump,.matchToggle');
  control.click();
  // The search field survives filtering, but match buttons are rebuilt.
  if(fromTitle){
   const title=currentEntry();
   (title||input).focus({preventScroll:true});
   title?.scrollIntoView({block:'nearest'})
  }else if(wasJump){
   const inList=narrow.matches&&!document.body.classList.contains('read');
   const heading=inList?null:$('#hero h2[tabindex]');
   (heading||input).focus({preventScroll:true})
  }
  const state=control.checked?msg('已开启','オン','On'):msg('已关闭','オフ','Off');
  showKeyHint(e,control.getAttribute('aria-label')+'　'+state);
  return true
 }
 if(!info||e.target.matches('input,textarea,select'))return false;
 e.preventDefault();
 if(!e.repeat){closeMenu();openInfo();hintInfo(e,true)}
 return true
}
// Title selection belongs to the displayed song, not just to the heading.
function onCurrentTitle(target){
 return !activeMark&&(target===document.body||target.matches('#hero h2,.item[aria-current] .songLink'))
}
function firstLyric(e){
 const navigation=lineIndexes.get(current);
 if(!navigation||activeMark)return false;
 navigation.first();
 showKeyHint(e,msg('跳到第一句','最初の一致箇所へ','Jump to first match'));
 return true
}
function toggleArrowMode(e){
 const hasMatches=lineIndexes.has(current);
 const jumping=hasMatches&&(onCurrentTitle(document.activeElement)||document.activeElement===activeMark||
  document.activeElement===locatedLine()||document.activeElement.matches('.matchToggle,.matchChoice'));
 const scroll=jumping||!hasMatches;
 const mark=narrow.matches?activeMark:locatedLine();
 if(!scroll)restoreHighlights();
 const target=scroll?article:mark||$('#hero h2');
 target.focus({preventScroll:true});
 if(!scroll&&!narrow.matches&&mark)revealCurrent();
 showKeyHint(e,!hasMatches?msg('没有可跳转的歌词，↑ ↓ 滚动正文','一致する行なし　↑ ↓ スクロール','No matching lines · ↑ ↓ Scroll'):
  scroll?msg('↑ ↓　滚动正文','↑ ↓　スクロール','↑ ↓　Scroll lyrics'):
         msg('↑ ↓　逐句跳转','↑ ↓　一致行へ移動','↑ ↓　Jump between matches'))
}
function readerShortcut(e){
 if(plainArrow(e)&&onCurrentTitle(e.target)&&lineIndexes.has(current)){
  e.preventDefault();
  if(e.key==='ArrowDown')firstLyric(e);
  return
 }
 if(!tracks.length||!menu.hidden)return;
 if(e.key.toLowerCase()==='t'){
  // Scroll only the requested pane. Selecting the first result would change songs.
  const pane=e.shiftKey?list:article;
  if(!pane.clientHeight)return;
  e.preventDefault();
  if(e.repeat)return;
  pane.scrollTop=0;
  showKeyHint(e,e.shiftKey?msg('搜索列表回到顶部','検索結果の先頭へ','Top of search results'):
   msg('歌词回到顶部','歌詞の先頭へ','Top of lyrics'));
  return
 }
 if(e.shiftKey&&e.key!=='+'&&e.key!=='=')return;
 const toggle=e.key.toLowerCase()==='j';
 const control=e.key==='+'||e.key==='='?'larger':e.key==='-'?'smaller':e.key==='0'?'defaultSize':'';
 if(!toggle&&!control)return;
 if(narrow.matches&&!document.body.classList.contains('read')){
  if(!toggle||e.target!==locatedLine())return;
  enterReader(current)
 }
 e.preventDefault();
 if(toggle){if(!e.repeat)toggleArrowMode(e)}
 else{
  const action=tools.querySelector('.sizing .'+control);
  if(!action)return;
  action.click();
  const px=getComputedStyle(lyricsBox).fontSize;
  const label=control==='defaultSize'?msg('恢复默认字号','標準の文字サイズ','Reset text size'):msg('字号','文字サイズ','Text size');
  showKeyHint(e,label+'　'+px)
 }
}
// In single-pane mode the selected lyric owns focus while the index is hidden.
lyricsBox.addEventListener('keydown',e=>{
 if(e.target!==activeMark)return;
 lineIndexes.get(current)?.keydown?.(e);
 if(plainArrow(e))e.preventDefault()
});
input.addEventListener('keydown',e=>{
 if(!refined||e.isComposing||!tracks.length)return;
 if(e.key==='Enter'||e.key==='ArrowDown'){
  if(e.key==='ArrowDown'&&!plainArrow(e))return;
  e.preventDefault();
  if(e.key==='ArrowDown'){
   // Continue typing until Down. A visible first title already owns the selection.
   if(!narrow.matches&&input.value.trim()&&current===tracks[0].id&&firstLyric(e))return;
   // If the reader was on another song, enter the list at the first title.
   songPosition=null;
   if(current!==tracks[0].id){current=tracks[0].id;show()}
   else if(activeMark)show(v);
   else restoreHighlights();
   list.scrollTop=0;
   list.querySelector('.item .songLink').focus({preventScroll:true});
   showKeyHint(e,msg('进入曲目列表','曲目一覧へ','Focus song list'))
  }else{
   const row=list.querySelector('.item[aria-current]')||list.querySelector('.item');
   row.querySelector('.songLink').click();if(!narrow.matches)revealCurrent();
   showKeyHint(e,msg('打开歌曲','曲を開く','Open song'))
  }
 }
});
// Leave title selection to ←/→. Keep ↑/↓ within the current song's matches.
list.addEventListener('keydown',e=>{
 if(refined&&plainArrow(e)&&e.target.closest('.lineStrip'))e.preventDefault()
});
// Native keyboard activation of a result is distinct from a mouse click
// and from the synthetic clicks used by the arrow handlers.
// A native button click has no key. Remember Enter vs Space only for
// the button that received the key, not for unrelated or synthetic clicks.
const activationKeys=new WeakMap();
list.addEventListener('keydown',e=>{
 const button=e.target.closest('button');
 if(button&&(e.key==='Enter'||e.key===' '))activationKeys.set(button,shortcutLabel(e))
});
list.addEventListener('click',e=>{
 const control=e.target.closest('button');
 if(!control||!e.isTrusted)return;
 const key=activationKeys.get(control);
 activationKeys.delete(control);
 if(e.detail!==0||!key)return;
 if(control.matches('.songLink'))showKeyHint(key,msg('打开歌曲','曲を開く','Open song'));
 if(control.matches('.lineJump'))showKeyHint(key,msg('跳到歌词原句','歌詞の該当箇所へ','Jump to matching line'));
 if(control.matches('.matchToggle'))hintMatchList(key,control.getAttribute('aria-expanded')==='true')
});
article.addEventListener('keydown',e=>{
 if(!plainArrow(e)||!e.target.matches('article,#hero h2')||(onCurrentTitle(e.target)&&lineIndexes.has(current)))return;
 const down=e.key==='ArrowDown';
 if(down?article.scrollTop+article.clientHeight<article.scrollHeight:article.scrollTop>0){
  showKeyHint(e,down?msg('向下滚动','下にスクロール','Scroll down'):msg('向上滚动','上にスクロール','Scroll up'))
 }
});
function reportAdded(total,skipped){
 const report=el('div','noticeBox');report.setAttribute('role','status');
 report.append(el('p','',msg('已添加 '+total+' 首','追加 '+total+' 曲',total+' added')));
 for(const s of skipped)report.append(el('p','',s));
 report.append(btn(tr('閉じる'),()=>report.remove(),'close'));
 document.querySelector('.noticeBox')?.remove();document.body.append(report);
 if(!skipped.length)setTimeout(()=>report.remove(),3500)
}
function promptConfirm(){
 const status=$('#saved');status.textContent=msg('已发起下载，请检查文件。','ダウンロードを開始しました。保存先をご確認ください。','Download requested. Check your files.');
 const ok=btn(msg('确认已保存','保存を確認しました','File saved'),()=>{dirty=false;$('#pending').hidden=true;status.textContent=ok.textContent},null,'textbtn');
 ok.id='confirmDownload';status.append(ok)
}
for(const n of [$('#title'),$('#paste')])n.addEventListener('input',()=>{
 if(!refined||!manualDraft)return;
 $('#commit').disabled=true;$('#preview').replaceChildren();$('#notice').textContent=msg('内容已改动，请重新预览。','内容を変更しました。もう一度確認してください。','Text changed. Preview again.')
});
// Keep a character offset, not a copy of the lyrics. Marks can split a line
// into multiple text nodes, and its wrap points can change across a reload.
function readingAnchor(saved){
 if(!article.clientHeight||!lyricsBox.clientHeight)return;
 if(saved&&(!Number.isInteger(saved.offset)||saved.offset<0||!Number.isFinite(saved.delta)))return;
 const top=article.getBoundingClientRect().top+floating.offsetHeight;
 const nodes=document.createTreeWalker(lyricsBox,NodeFilter.SHOW_TEXT);
 const range=document.createRange();
 function rect(node,i){
  range.setStart(node,i);range.setEnd(node,i+1);
  return range.getBoundingClientRect()
 }
 let offset=0;
 for(let node;node=nodes.nextNode();offset+=node.length){
  if(!node.length)continue;
  if(saved){
   const i=saved.offset-offset;
   if(i>=node.length)continue;
   article.scrollTop+=rect(node,i).top-top-saved.delta;
   return
  }
  if(rect(node,node.length-1).top<top)continue;
  let lo=0,hi=node.length-1;
  while(lo<hi){
   const mid=(lo+hi)>>1;
   if(rect(node,mid).top<top)lo=mid+1;else hi=mid
  }
  while(lo<node.length&&/\s/.test(node.data[lo]))lo++;
  if(lo===node.length)continue;
  const delta=rect(node,lo).top-top;
  if(delta<article.clientHeight-floating.offsetHeight)return {offset:offset+lo,delta};
  break
 }
}
function restoreView(){
 if(!refined)return;
 let state;
 try{
  if(performance.getEntriesByType('navigation')[0]?.type==='reload'){
   const old=JSON.parse(sessionStorage.getItem('mf.preview.position')||'null');
   if(old&&old.url===entryURL)state=old.reader
  }
  sessionStorage.removeItem('mf.preview.position')
 }catch{}
 if(state&&index.has(state.id))current=state.id;
 if(state&&(state.id===current||state.id==null)){
  input.value=state.q;for(const tag of state.tags)active.add(tag);
  if(state.search){
   splitCheck.checked=state.search.split??true;crossCheck.checked=state.search.cross;
   lemmaCheck.checked=!!state.search.lemma;
   readingCheck.checked=state.search.reading??state.search.kana??true;
  }
  lookup.prepare(input.value,searchOptions());syncExpansion(lookup.signature);
  for(const id of state.expanded||[])expandedSongs.add(id);
  for(const id of state.panels??[state.panel]){
   if(id==='albums'||id==='other')openPanels.add(id)
  }
  for(const [id,value] of Object.entries(state.filters))$('#'+id).value=value;
  document.body.classList.toggle('read',state.read&&state.id!=null);
  showLines=state.showLines===true;
  if(state.fontSize>=14&&state.fontSize<=31){
   size=state.fontSize;lyricsBox.style.setProperty('--text',size+'px')
  }
  draw(state.version);
  if(state.hit>=0)selectHit(state.hit);
  else if(state.highlightsDismissed)clearHighlight(false);
  if(state.landed!==false&&activeMark)positionMatch(activeMark);
  else{
   article.scrollTop=state.scroll;
   if(state.anchor)readingAnchor(state.anchor)
  }
  list.scrollTop=state.list;
  if(state.hit>=0&&(!narrow.matches||!state.read))revealCurrent();
  updateBar()
 }
}
window.addEventListener('pagehide',()=>{
 if(!refined)return;
 const filters={};for(const id of ['scope','year','status','sort'])filters[id]=$('#'+id).value;
 const state={id:current,search:searchOptions(),expanded:[...expandedSongs],panels:[...openPanels],version:v,q:input.value,filters,tags:[...active],scroll:article.scrollTop,list:list.scrollTop,read:document.body.classList.contains('read'),hit:spot,landed:atMatch()};
 state.highlightsDismissed=highlightsDismissed;
 state.showLines=showLines;
 state.fontSize=parseFloat(lyricsBox.style.getPropertyValue('--text'))||null;
 if(!state.landed&&floating.classList.contains('visible'))state.anchor=readingAnchor();
 try{sessionStorage.setItem('mf.preview.position',JSON.stringify({reader:state,url:location.href}))}catch{}
});

function describeSave(){
 const guide=$('#exporter .dim');
 guide.textContent=msg('导出当前歌词集副本，包含搜索索引，不含历史备份。','現在の歌詞集を書き出します。検索索引を含み、過去のバックアップは含みません。','Export a copy with the search index. Backups are excluded.')
}
$('#save').addEventListener('click',describeSave);
narrow.addEventListener('change',()=>{
 if(!refined)return;
 if(!tracks.length){draw();return}
 if(!narrow.matches)placeSongTitle();
 // A hidden index loses focus at the single-pane breakpoint. Hand the keys
 // to the same match in the visible pane, leaving reader scroll mode alone.
 if(!activeMark||!document.body.classList.contains('read'))return;
 const line=locatedLine(),focused=document.activeElement;
 if(narrow.matches&&(focused===line||focused===document.body))activeMark.focus({preventScroll:true});
 if(!narrow.matches&&focused===activeMark){line?.focus({preventScroll:true});revealCurrent()}
});
