(()=>{
'use strict';
const $=s=>document.querySelector(s), el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const {bodyOf}=MAFU;
const items=MAFU.songs;
const input=$('#query'),list=$('#list'),dialog=$('#importer');
const withReport=!!release.archive;
if(!withReport)document.querySelector('.archive-jump')?.remove();
const display=MAFU.display;
let lang=MAFU.language();
function labelTone(){
 const dark=document.documentElement.classList.contains('dark');
 $('#tone').textContent=lang==='en'?(dark?'Day':'Night'):(dark?'昼':'夜');
}
const key=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/\s+/gu,'');
const code=i=>String(i).padStart(3,'0');
const sameText=s=>bodyOf(s).replace(/\s+/gu,'');
const split=s=>s.split(/\r\n?|\n/);
const tagOrder=__TAG_ORDER__,primaryTags=tagOrder.slice(0,3),active=new Set(),index=new Map();
const albumGroups=__ALBUM_GROUPS__,albums=new Set(Object.values(albumGroups).flat());
const roles={artist:'歌',words:'作詞',composer:'作曲',arranger:'編曲'};
const fields=x=>[x.artist,x.words,x.composer,x.arranger,x.title,x.alias,x.release,...songTags(x),...(x.versions||[]).flatMap(t=>Object.values(t))];
const allTags=()=>[...new Set([...tagOrder,...items.flatMap(x=>x.tags)])];
const openPanels=new Set();
let current=items[0].id,v=0,tracks=[],draft=[],dirty=false,size=18;
// Keep one mounted reader. Editing, filters and the open lyric version survive language changes.
const strings=__READER_LOCALES__;
// Derive this filter from the live catalogue. Never write a stale status to
// the song's stored tags when a lyric is added or a transcription is checked.
const reviewTag='要補完・要確認';
strings[reviewTag]=['待补全或核对','Needs review'];
const creditFields=['date',...Object.keys(roles),'release'];
function missingInfo(x){return creditFields.filter(k=>!x[k]?.trim())}
function songTags(x){
 if(x.tags.includes(reviewTag))return x.tags;
 return (x.files.length&&x.check)||missingInfo(x).length?[...x.tags,reviewTag]:x.tags
}
function reviewHint(){
 return msg('曲目信息不全，或已收录歌词的听写内容尚待核对。','曲情報に不明な点があるか、収録した歌詞に確認が必要な箇所があります。','Incomplete song details or a transcription that needs checking.')
}
const language=$('#language');
function tr(key){
 return lang==='ja'||!Object.hasOwn(strings,key)?key:strings[key][lang==='zh'?0:1];
}
const tagName=t=>albums.has(t)?t:tr(t);
// Keep original names apart from adjacent translated labels, including marked search results.
function creditText(content){
 const node=el('bdi');node.lang='ja';node.append(content);return node
}
const fileLabel=s=>s.replace(/^(本文|別稿)(?=\s|$)/,tr);
const stamp=$('#about time'),terms=$('#terms-copy'),legal=__LEGAL_TEXT__;
// Keep every localized line of the agreement intact, even when a title wraps.
function renderTerms(copy,mit=false){
 const lines=copy.split('\n'),parts=document.createDocumentFragment();
 for(const [i,line] of lines.entries()){
  if(i)parts.append('\n');
  if(!line)continue;
  const element=el(!i?'h2':mit||lines[i-1]?'p':'h3','',line);
  const source=line.match(/^(.+?)  (https:\/\/\S+)$/);
  if(source){
   const link=el('a','',source[1]);
   link.href=source[2];link.target='_blank';link.rel='noopener noreferrer';
   link.title=msg('在新标签页打开まふまふ的官方页面','まふまふの公式ページを新しいタブで開きます','Open Mafumafu’s official page in a new tab');
   element.replaceChildren(link)
  }
  if(!i){element.id='termsHeading';element.tabIndex=-1}
  parts.append(element)
 }
 terms.replaceChildren(parts);
 $('#terms').setAttribute('aria-labelledby','termsHeading')
}
function openTerms(event){
 const mit=event.currentTarget.hasAttribute('data-mit');
 terms.lang=mit?'en':document.documentElement.lang;
 renderTerms(mit?legal.mit.replace(/([^\n])\n(?=[^\n])/g,'$1 '):legal[lang],mit);
 const d=$('#terms');d.showModal();
 $('#termsHeading').focus({preventScroll:true});
 d.scrollTop=0
}
const staticLabels=[];
// Record only the initial UI. Never scan loaded lyrics, metadata or typed text for translations.
const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
for(let node=walker.nextNode();node;node=walker.nextNode()){
 const raw=node.data,k=raw.trim();
 if(Object.hasOwn(strings,k))staticLabels.push(()=>node.data=raw.replace(k,()=>tr(k)));
}
for(const node of document.querySelectorAll('[aria-label],[title]')){
 for(const attr of ['aria-label','title']){
  const k=node.getAttribute(attr);
  if(k&&Object.hasOwn(strings,k))staticLabels.push(()=>node.setAttribute(attr,tr(k)));
 }
}
function localize(){
 updateLabels();
 document.documentElement.lang=lang==='zh'?'zh-Hans':lang;
 document.title='まふまふ　'+tr('歌詞集');
 language.value=lang;
 if(withReport)document.querySelector('.archive-jump').href='./report_full.html?lang='+lang;
 $('#language-mark').textContent=({ja:'日',zh:'中',en:'EN'})[lang]+'⌄';
 staticLabels.forEach(fn=>fn());
 labelTone();
 renderTerms(legal[lang]);
 $('#officialSources').replaceChildren(...Array.from(terms.querySelectorAll('a'),a=>a.cloneNode(true)));
 const [y,m,d]=stamp.dateTime.split('-').map(Number);
 stamp.textContent='v'+release.version+'　·　'+(lang==='en'?'Last updated '+new Date(y,m-1,d).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}):
   (lang==='ja'?'最終更新':'最后更新')+'　'+y+'年'+m+'月'+d+'日');
 for(const option of $('#year').options)option.textContent=option.value?option.value+(lang==='en'?'':'年'):tr('すべての年');
}
language.onchange=()=>{
 const landed=atMatch(),priorSpot=spot,listY=list.scrollTop,article=$('article'),textY=article.scrollTop,oldOffset=$('#lyrics').offsetTop;
 lang=language.value;
 MAFU.rememberLanguage(lang);
 const url=new URL(location.href);
 if(url.searchParams.has('lang')){
  url.searchParams.set('lang',lang);
  history.replaceState(history.state,'',url.href);
 }
 localize();
 draw(v);
 list.scrollTop=listY;if(refined&&priorSpot>=0)selectHit(priorSpot);
 if(landed&&activeMark)positionMatch(activeMark);
 else article.scrollTop=textY>=oldOffset?textY+$('#lyrics').offsetTop-oldOffset:textY;
 if(refined){updateBar();if(priorSpot>=0&&!narrow.matches)revealCurrent()}
};

function albumList(make){
 const box=el('div','album-list');
 for(const [artist,titles] of Object.entries(albumGroups)){
  const group=el('div','tagset');
  group.setAttribute('role','group');group.setAttribute('aria-label',artist);
  const label=el('small','',artist);label.lang='ja';
  group.append(label,...titles.map(make));box.append(group)
 }
 return box
}
// Keep the label's bold footprint, including when a matching fragment is marked.
function fitTag(control,measure=control.textContent){
 if(albums.has(measure))control.lang='ja';
 const box=el('span','tagText'),text=el('bdi');
 box.dataset.measure=measure;
 text.append(...control.childNodes);box.append(text);control.append(box);
 return control
}
function tagbar(){
 const out=$('#tags'),albumScroll=out.querySelector('.album-list')?.scrollTop;
 out.replaceChildren();
 function tagButton(t){
  const b=fitTag(el('button','',tagName(t)));b.dataset.tag=t;b.setAttribute('aria-pressed',String(active.has(t)));
  if(t===reviewTag)b.title=reviewHint();
  b.onclick=()=>{
   toggleTag(t);
   const next=[...out.querySelectorAll('[data-tag]')].find(o=>o.dataset.tag===t)||out.querySelector(albums.has(t)?'.albums':'.other');
   next?.focus({preventScroll:true})
  };
  return b
 }
 for(const t of new Set([...allTags(),reviewTag])){
  if(albums.has(t)?!openPanels.has('albums')&&active.has(t):openPanels.has('other')||primaryTags.includes(t)||active.has(t))out.append(tagButton(t))
 }
 for(const [id,title] of [['other','ほか'],['albums','アルバム']]){
  const open=openPanels.has(id),b=el('button','more '+id,tr(title)+(open?' −':' ＋'));
  fitTag(b,tr(title)+' ＋');
  b.setAttribute('aria-expanded',String(open));
  b.onclick=()=>{
   if(open)openPanels.delete(id);else openPanels.add(id);
   tagbar();
   const control=out.querySelector('.'+id);
   control.focus({preventScroll:true});
   control.scrollIntoView({block:'nearest'});
   if(!open&&openPanels.has('albums'))out.querySelector('.album-list button')?.scrollIntoView({block:'nearest'})
  };
  out.append(b)
 }
 if(openPanels.has('albums')){
  if(refined)for(const id of ['year','status']){
   const field=$('#'+id);
   if(!field.value)continue;
   const label=field.selectedOptions[0].textContent;
   const clearOne=btn(msg('取消筛选','絞り込みを解除','Remove filter')+' · '+label,()=>{
    field.selectedIndex=0;refreshSearch(true);$('#tags .albums').focus({preventScroll:true})
   },null,'activeFilter');
   clearOne.dataset.field=id;clearOne.replaceChildren(label,icon('close',12));out.append(clearOne)
  }
  const choices=albumList(tagButton);out.append(choices);
  if(albumScroll)choices.scrollTop=albumScroll
 }
 $('#criteria').textContent=active.size>1?tr('選んだタグをすべて含む曲'):'';
}
function toggleTag(t){
 if(active.has(t))active.delete(t);else active.add(t);
 if(refined)refreshSearch(true);else draw()
}
/* multilingual lookup */
function build(){
 lookup.buildIndex();
 index.clear();
 for(const x of items)index.set(x.id,{meta:[...fields(x),...songTags(x).flatMap(t=>albums.has(t)||!Object.hasOwn(strings,t)?[]:strings[t])].map(key),versions:x.files.map(f=>key(bodyOf(f.text)))});
 const box=$('#year');box.replaceChildren(new Option(tr('すべての年'),''));
 for(const y of new Set(items.map(x=>x.date.slice(0,4)).filter(Boolean).sort().reverse()))box.add(new Option(y+(lang==='en'?'':'年'),y));
}
function matchesNumber(x,q){return /^\d{1,3}$/.test(q)&&Number(q)===x.no}
function matches(x,q,scope){
 if(!q)return true;
 const m=index.get(x.id);
 if(scope==='lyrics')return m.versions.some(a=>a.includes(q));
 const numberedTitle=refined&&/^\d+$/.test(q)&&key(x.title).replaceAll('・','')===q;
 if(scope==='title')return numberedTitle||[x.title,x.alias].some(t=>key(t).includes(q));
 if(scope)return [x,...(x.versions||[])].some(t=>key(t[scope]).includes(q));
 if(/^\d{3,}$/.test(q)&&!refined)return code(x.no)===q;
 if(numberedTitle||refined&&matchesNumber(x,q))return true;
 return m.meta.some(a=>a.includes(q))||m.versions.some(a=>a.includes(q));
}
function matchRanges(s,q){
 if(!q||!key(s).includes(q))return [];
 let flat='',starts=[],ends=[],j=0;
 for(const ch of s){
  const k=key(ch);flat+=k;
  for(let t=0;t<k.length;t++){starts.push(j);ends.push(j+ch.length)}
  j+=ch.length;
 }
 const ranges=[];let from=0,p=0;
 while((p=flat.indexOf(q,p))>=0){
  if(starts[p]>=from){from=ends[p+q.length-1];ranges.push([starts[p],from])}
  p+=q.length;
 }
 return ranges
}
function highlight(s,q){
 if(refined&&q&&(!$('#scope').value||$('#scope').value==='release'))return lookup.markRelease(s);
 return markedText(s,refined?[]:matchRanges(s,q))
}
function markedText(s,ranges){
 const part=document.createDocumentFragment();let from=0;
 for(const [start,end] of ranges){
  part.append(s.slice(from,start),el('mark','',s.slice(start,end)));from=end
 }
 part.append(s.slice(from));return part;
}
function tag(x){return !x.files.length?'未収録':x.check?'要確認':missingInfo(x).length?reviewTag:x.files.length>1?'別稿あり':''}
function draw(version){
 tagbar();
 const scope=$('#scope').value;
 input.placeholder=roles[scope]?roles[scope]+'者名を入力':scope==='release'?'アルバム・投稿先':scope==='title'?'曲名を入力':scope==='lyrics'?'歌詞を入力':'曲名・歌詞・人名・曲番号';
 if(scope==='artist')input.placeholder='歌い手の名前';
 input.placeholder=tr(input.placeholder);
 const q=key(input.value),yr=$('#year').value,state=$('#status').value;
 if(refined)lookup.prepare(input.value,searchOptions());
 tracks=items.filter(x=>{
  if(active.size){
   const tags=songTags(x);
   if([...active].some(t=>!tags.includes(t)))return false
  }
  if(yr&&!x.date.startsWith(yr))return false;
  if(state==='要確認'&&(!x.files.length||!x.check)||state==='別稿あり'&&x.files.length<2||state==='収録済み'&&!x.files.length||state==='未収録'&&x.files.length)return false;
  return refined?lookup.test(x,scope):matches(x,q,scope);
 });
 const how=$('#sort').selectedIndex;
 tracks.sort((x,y)=>(how===1?y.date.localeCompare(x.date):how===2?(x.date||'9999').localeCompare(y.date||'9999'):how===3?x.title.localeCompare(y.title,'ja'):0)||x.no-y.no);
 if(refined&&!scope&&/^\d+$/.test(lookup.singleTerm)){
  const pos=tracks.findIndex(x=>matchesNumber(x,lookup.singleTerm));
  if(pos>0)tracks.unshift(tracks.splice(pos,1)[0]);
  if(pos>=0&&input===document.activeElement)current=tracks[0].id
 }
 if(!tracks.find(x=>x.id===current)){
  const firstTitle=refined&&q&&!scope&&lookup.singleTerm&&!/^\d+$/.test(lookup.singleTerm)&&tracks.find(x=>{
   const r=lookup.results.get(x.id);
   return r?.byField.get(x.title)?.some(([a,b])=>a===0&&b===x.title.length)
  });
  current=firstTitle?firstTitle.id:tracks[0]?.id
 }
 const n=tracks.length,has=tracks.filter(x=>x.files.length).length;
 $('#amount').textContent=lang==='ja'?n+' 曲　／　歌詞あり '+has+' 曲':lang==='zh'?n+' 首　／　有歌词 '+has+' 首':n+(n===1?' song':' songs')+' · '+has+' with lyrics';
 const frag=document.createDocumentFragment();
 lineIndexes.clear();songPosition=null;if(refined)syncExpansion(lookup.signature);
 for(const x of tracks){
  const row=el(refined?'div':'button','item');row.dataset.id=x.id;
  const name=el('span'),title=el('b');title.lang='ja';title.append(refined?lookup.mark(x.title,x):highlight(x.title,q));
  name.append(title,el('small','',[x.date.slice(0,4),x.artist,tr(tag(x))].filter(Boolean).join('　')));
  const result=refined&&lookup.results.get(x.id);
  const by=Object.entries(roles).filter(([k])=>q&&(!scope||scope===k)&&(refined?result?.byField.has(x[k]):key(x[k]).includes(q)));
  if(result?.release){
   const hint=el('span','clue');
   hint.append(tr('収録作品')+'　',creditText(result.release));name.append(hint)
  }else if(by.length&&scope!=='artist'&&(!refined||!result?.lines.length&&!result?.byField.has(x.title)&&!result?.byField.has(x.artist))){
   const hint=el('span','clue');const [k,label]=by.find(([k])=>k!=='artist')||by[0];
   hint.append(tr(label)+'　',creditText(refined?lookup.mark(x[k],x):highlight(x[k],q)));name.append(hint)
  }else if(!refined&&q&&(scope==='lyrics'||!scope&&!index.get(x.id).meta.some(s=>s.includes(q)))){
   const line=x.files.flatMap(f=>split(bodyOf(f.text))).find(y=>key(y).includes(q));
   if(line){const clue=el('span','clue');clue.append(highlight(line,q));name.append(clue)}
  }
  row.append(el('i','',code(x.no)),name);
  if(refined)formatRow(row,x,name,title,q,scope);else row.onclick=()=>{current=x.id;document.body.classList.add('read');show()};
  frag.append(row);
 }
 list.replaceChildren(frag);list.scrollTop=0;
 if(!refined&&!tracks.length)list.append(el('p','empty',tr('該当する曲がありません。条件を変えてみてください。')));
 show(Number.isInteger(version)&&items.find(x=>x.id===current)?.files[version]?version:undefined);
}
const videoURLs={
 YouTube:/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/,
 Niconico:/^https:\/\/www\.nicovideo\.jp\/watch\/s[mo]\d+$/,
 bilibili:/^https:\/\/www\.bilibili\.com\/video\/BV[A-Za-z0-9]{10}\/$/
};
function closeEditions(focus=false){
 const open=$('#hero .post-toggle[aria-expanded="true"]');
 if(!open)return;
 open.setAttribute('aria-expanded','false');
 $('#post-options').hidden=true;
 if(focus)open.focus({preventScroll:true});
}
document.addEventListener('click',e=>{
 if(!e.target.closest('.post-toggle,#post-options'))closeEditions();
});
function postControl(song,site,q,options){
 // Older JSON exports only included the bilibili array.
 const source=song.videos?.[site]??(site==='bilibili'?song.bilibili:[]);
 const links=Array.isArray(source)?source.filter(t=>t&&videoURLs[site].test(t.url)):[];
 if(!links.length)return highlight(site,q);
 function link(v,showSite=false){
  const a=el('a','post-link');
  if(v.version==='現在非公開')a.dataset.private='true';
  a.href=v.url;a.target='_blank';a.rel='noopener noreferrer';
  a.title=[site,v.artist,tr(v.version)].filter(Boolean).join(' ／ ');
  a.setAttribute('aria-label',song.title+' ／ '+a.title);
  if(showSite)a.append(highlight(site,q));
  else{
   if(v.artist)a.append(creditText(highlight(v.artist,q)));
   if(v.artist&&v.version)a.append(' ／ ');
   if(v.version)a.append(highlight(tr(v.version),q))
  }
  return a
 }
 if(links.length===1){
  const v=links[0],a=link(v,true);
  // YouTube's special formats already appear in the release description.
  if(site==='bilibili'&&v.version)a.append(' '+tr(v.version));
  return a
 }
 const toggle=el('button','post-toggle');
 toggle.type='button';toggle.append(highlight(site,q));
 toggle.setAttribute('aria-expanded','false');
 toggle.setAttribute('aria-controls',options.id);
 toggle.title=lang==='ja'?site+' のバージョンを選択':lang==='zh'?'选择 '+site+' 版本':'Choose a version on '+site;
 toggle.onclick=e=>{
  const opening=toggle.getAttribute('aria-expanded')!=='true';
  closeEditions();
  if(!opening)return;
  toggle.setAttribute('aria-expanded','true');
  options.setAttribute('aria-label',toggle.title);
  options.replaceChildren(...links.map(v=>link(v)));
  if(refined)toggle.after(options);
  options.hidden=false;
  if(refined)alignPostOptions();
  if(e.detail===0)options.firstElementChild.focus()
 };
 if(!refined)return toggle;
 const anchor=el('div','postAnchor');anchor.append(toggle);return anchor
}
function releaseInfo(song,ed,entries,badge,q){
 const group=el('div','release-body'),options=el('div','post-options');
 options.id='post-options';options.hidden=true;options.setAttribute('role','group');
 options.onclick=e=>{if(e.target.closest('a'))closeEditions(true)};
 group.append(entries,options);
 if(refined)ed.append(group);
 else ed.append(el('span','',tr('収録・公開')),group);
 const tagged=document.createDocumentFragment(),other=document.createDocumentFragment();
 for(const text of song.release.split(' / ')){
  if(albums.has(text)&&song.tags.includes(text)){tagged.append(badge(text));continue}
  const title=el('div');
  if(/^(動画投稿|試聴)（/.test(text)){
   const video=refined&&text.startsWith('動画投稿（');
   const combine=video&&song.tags.includes('動画投稿');
   if(combine){
    title.className='videoGroup';
    const filter=badge('動画投稿');filter.className='videoFilter';title.append(filter)
   }
   const label=(combine?text.slice('動画投稿（'.length,-1):text).replace(/^(動画投稿|試聴)/,tr)
    .replace(/、([^、）]+)/g,(_,version)=>(lang==='en'?', ':'、')+tr(version))
    .replace(/[（）]/g,c=>lang==='en'?(c==='（'?' (':')'):c);
   for(const part of label.split(/(YouTube|Niconico|bilibili)/g)){
    if(combine&&part.trim()==='&')continue;
    title.append(Object.hasOwn(videoURLs,part)?postControl(song,part,q,options):highlight(part,q))
   }
   if(video){title.classList.add('postRow');group.insertBefore(title,entries);continue}
  }else{title.lang='ja';title.append(highlight(text,q))}
  other.append(title)
 }
 entries.append(tagged,other)
}

function show(version){
 const pos=tracks.findIndex(x=>x.id===current),x=tracks[pos];
 list.querySelector('[aria-current]')?.removeAttribute('aria-current');
 if(refined){resetReading();persistSong()}
 const hero=$('#hero'),tools=$('#tools'),lyrics=$('#lyrics'),q=key(input.value);
 [hero,tools,lyrics].forEach(e=>e.replaceChildren());
 $('article').scrollTop=0;
 $('#prev').disabled=pos<=0;$('#next').disabled=pos<0||pos===tracks.length-1;
 if(!x&&refined){showEmpty();return}
 if(!x){hero.append(el('p','dim',tr('曲目から歌詞を選んでください。')));return}
 if(!refined&&/^#song=\d+$/.test(location.hash)&&location.hash!=='#song='+x.id){
  try{history.replaceState(null,'','#song='+x.id)}catch{}
 }
 list.querySelector('[data-id="'+x.id+'"]').setAttribute('aria-current','true');
 v=version??(refined?Math.max(0,lookup.results.get(x.id)?.lines.findIndex(a=>a?.length)??0):Math.max(0,index.get(x.id).versions.findIndex(t=>t.includes(q))));
 hero.append(el('div','idnum',[code(x.no),x.date.replaceAll('-','.')].filter(Boolean).join('　 /　')),el('h2','',x.title));
 hero.querySelector('h2').lang='ja';
 const scope=$('#scope').value,meta=(c,t,parent=hero)=>{
  if(!t)return;
  const l=el('div','meta');const body=el('div');body.append(refined?lookup.mark(t,x):highlight(t,scope==='lyrics'?'':q));
  if(c!=='要確認')body.lang='ja';
  l.append(el('span','',tr(c)),body);parent.append(l)
 };
 for(const part of x.versions||[x]){
  meta('歌',part.artist);
  const names=el('div','roles');hero.append(names);
  for(const k of ['words','composer','arranger'])meta(roles[k],part[k],names);
 }
 meta('別題',x.alias);
 function badge(t){
  const b=el('button');b.append(refined?lookup.mark(tagName(t),x):highlight(tagName(t),q));b.title=albums.has(t)?tr('このアルバムで絞り込む'):tr('このタグで絞り込む');
  fitTag(b);b.setAttribute('aria-pressed',String(active.has(t)));
  b.onclick=()=>{
   toggleTag(t);
   if(refined&&narrow.matches)toList();else document.body.classList.remove('read')
  };return b
 }
 const releases=x.release?.split(' / ')||[];
 if(releases.length){
  const ed=el('div','meta ed'),entries=el('div','release-list');
  releaseInfo(x,ed,entries,badge,q);
  hero.append(ed)
 }
 const badges=el('div','badges');
 for(const t of songTags(x)){
  if(t==='動画投稿'&&hero.querySelector('.videoFilter'))continue;
  if(!albums.has(t)||!releases.includes(t))badges.append(badge(t))
 }
 hero.append(badges);
 const missing=missingInfo(x);
 if(missing.length){
  const names=missing.map(k=>k==='date'?msg('公开日期','公開日','Release date'):tr(roles[k]||'収録・公開'));
  meta('要確認',msg('待补全的资料有'+names.join('、')+'。',names.join('、')+'が未入力です。','Missing details include '+names.join(', ')+'.'))
 }
 if(x.files.length&&x.check)meta('要確認',tr('聞き取りに不確かな箇所があります。'));
 if(refined)formatSong(x);
 if(!x.files.length){
  lyrics.append(el('p','dim',msg('这首歌仅收录曲目信息。','この曲は楽曲情報のみ収録しています。','Only track details are available for this song.')));
  if(!editKey)return;
  const a=el('button','textbtn',tr('この曲の歌詞を追加'));a.onclick=()=>openAdd(x);tools.append(a);appendEdit();return
 }
 if(x.files.length>1){
  const choose=el('select');choose.setAttribute('aria-label',tr('版を選択'));
  x.files.forEach((f,i)=>choose.add(new Option(fileLabel(f.label),String(i))));choose.selectedIndex=v;choose.onchange=()=>show(choose.selectedIndex);tools.append(choose)
 }
 const text=x.files[v].text;
 const smaller=el('button','',tr('小さく')),larger=el('button','',tr('大きく')),save=el('button','push',tr('TXT を保存 ↓'));
 function resize(n){
  const base=refined?parseFloat(getComputedStyle(lyrics).fontSize):size;
  size=Math.min(31,Math.max(14,base+n));lyrics.style.setProperty('--text',size+'px')}
 smaller.onclick=()=>resize(-2);larger.onclick=()=>resize(2);
 save.onclick=()=>download(new Blob([text],{type:'text/plain;charset=utf-8'}),x.files[v].name);
 tools.append(smaller,larger,save);
 if(refined)formatReading(bodyOf(text),smaller,larger,save);
 else lyrics.append(highlight(bodyOf(text),q));
 appendEdit();
}
function step(n){
 const x=tracks[tracks.findIndex(t=>t.id===current)+n];if(!x)return;
 if(refined){stepSong(x);return}
 current=x.id;show();list.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
}
$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
$('#back').onclick=()=>{if(refined){toList();return}document.body.classList.remove('read');list.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'})};
$('#tone').onclick=()=>{
 const value=document.documentElement.classList.contains('dark')?'light':'dark';
 display.set({mode:value});
};
function clear(){
 input.value='';active.clear();openPanels.clear();for(const e of document.querySelectorAll('aside select'))e.selectedIndex=0;
}
$('#reset').onclick=()=>{if(refined){resetSearch();return}clear();current=items[0].id;draw()};
input.oninput=e=>{if(!e.isComposing)refined?refreshSearch():draw()};
input.addEventListener('compositionend',()=>refined?refreshSearch():draw());
document.querySelectorAll('aside select').forEach(e=>e.onchange=()=>refined?refreshSearch(e.id!=='scope'):draw());
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.altKey||e.defaultPrevented)return;
 if(refined&&pageShortcut(e))return;
 const modified=e.ctrlKey||e.metaKey;
 const searchKey=modified&&!e.shiftKey&&e.key.toLowerCase()==='k';
 if(document.querySelector('dialog[open]')||e.target.isContentEditable)return;
 if(e.target.matches('input,textarea,select')&&!(searchKey&&e.target===input))return;
 if(e.key==='Escape'&&refined&&!searchGuide.hidden){toggleGuide();guideToggle.focus();return}
 if(modified&&!searchKey)return;
 if(e.key==='/'||searchKey){
  e.preventDefault();
  const focusSearch=()=>{input.focus();if(searchKey)input.select()};
  if(refined)closeMenu();
  if(refined&&narrow.matches&&history.state?.mfPane==='reader'&&document.body.classList.contains('read')){
   window.addEventListener('popstate',focusSearch,{once:true});toList()
  }else{document.body.classList.remove('read');focusSearch()}
  return
 }
 if(refined)readerShortcut(e);
 if(e.key==='Escape'&&$('#hero .post-toggle[aria-expanded=true]')){closeEditions(true);return}
 if(e.key==='Escape'){
  if(!refined)document.body.classList.remove('read');
  else if(openPanels.size&&!(narrow.matches&&document.body.classList.contains('read'))){
   const id=[...openPanels].pop(),fromTags=e.target.closest('#tags');
   openPanels.delete(id);tagbar();
   if(fromTags)$('#tags .'+id).focus()
  }else toList()
 }
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
  e.preventDefault();step(e.key==='ArrowRight'?1:-1)
 }
});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{
 const modal=b.closest('dialog');
 if(modal!==dialog||discard(dialog))modal.close()
});
let initialTitle='';
function hasManualInput(){
 return $('#title').value!==initialTitle||!!$('#paste').value
}
function hasAddDraft(){
 return dialog.open&&(draft.length>0||hasManualInput())
}
function openAdd(x){
 if(!editKey||saving)return;
 document.querySelector('.noticeBox')?.remove();
 linked=x;manualDraft=false;retryBatch=false;loadSerial++;
 draft=[];$('#manual').open=!!x;$('#files').value='';$('#paste').value='';initialTitle=$('#title').value=x?(refined?x.title:code(x.id)+' '+x.title):'';
 $('#preview').replaceChildren();$('#commit').disabled=true;$('#notice').textContent='';dialog.showModal()
}
$('#add').onclick=()=>openAdd(null);
const clean=s=>s.normalize('NFC').trim().replace(/[\x00-\x1f]/g,'').slice(0,150);
function candidate(name,text,artist='',words='',composer='',arranger=''){
 let title=clean(name);const m=title.match(/^(\d{3,5})[ \u3000]+(.+)/);
 const id=m?Number(m[1]):null;
 if(m)title=m[2].replace(/（(?:要確認|別稿(?: \d+)?)）$/,'');return {title,id,text,artist,words,composer,arranger,tags:[],year:'',keep:true};
}
function resolve(d,source=items){
 const fields=source.filter(x=>key(x.title)===key(d.title)||(x.alias&&key(x.alias)===key(d.title)));
 const existing=fields.find(x=>x.id===d.id)||(fields.length===1?fields[0]:null);
 if(!d.title||!d.text.trim())return ['曲名と歌詞を入力してください。'];
 if(d.year&&!/^(19|20)\d{2}$/.test(d.year))return ['年は西暦 4 桁で入力してください。'];
 if(fields.length>1&&!existing)return ['同名の曲があります。番号付きのファイル名にしてください。'];
 const incoming=sameText(d.text);
 if(source.some(x=>x.files.some(f=>sameText(f.text)===incoming)))return ['同じ歌詞が収録済みです。'];
 return [existing?(existing.files.length?'別稿として追加':'未収録の曲に追加'):'新しい曲として追加',existing||true];
}
function preview(){
 const out=$('#preview');out.replaceChildren();
 for(const d of draft){
  const z=el('div','addrow'),check=el('input');check.type='checkbox';check.checked=d.keep;check.onchange=()=>{d.keep=check.checked;refresh()};
  const cap=el('label');d.status=el('span');cap.append(check,' ',d.status);z.append(cap);
  function field(k,label,parent){
   const wrap=el('label','',tr(label)),box=el('input');box.dataset.field=k;box.value=d[k];box.maxLength=150;box.oninput=()=>{d[k]=clean(box.value);refresh()};wrap.append(box);parent.append(wrap)
  }
  field('title','曲名',z);
  const row=el('div','row');field('artist','歌',row);field('words','作詞',row);field('year','年（任意）',row);
  const detail=el('div');d.options=detail;
  const cr=el('div','row');field('composer','作曲',cr);field('arranger','編曲',cr);
  const tg=el('div','tagset');
  function checkbox(t){
   const lb=el('label'),cb=el('input');cb.type='checkbox';cb.checked=d.tags.includes(t);
   cb.onchange=()=>{d.tags=cb.checked?[...d.tags,t]:d.tags.filter(a=>a!==t)};lb.append(tagName(t));fitTag(lb);lb.prepend(cb);return lb
  }
  for(const t of allTags())if(t!=='追加した曲'&&!albums.has(t))tg.append(checkbox(t));
  const extra=el('details');extra.append(el('summary','',tr('アルバム（任意・複数選択可）')),albumList(checkbox));
  detail.append(row,cr,el('small','',tr('タグ（複数選択可）')),tg,extra);
  z.append(detail,el('pre','',d.text));out.append(z)
 }
 refresh();
}
function refresh(){
 let count=0; const chosen=new Set();
 for(const d of draft){let [message,ok]=resolve(d);if(refined&&d.keep&&ok){const k=sameText(d.text);if(chosen.has(k)){ok=false;message=msg('本批次歌词重复，将跳过','今回の追加分と重複・スキップ','Repeated in this batch · skipped')}else chosen.add(k)}d.options.hidden=!!ok&&ok!==true;d.status.textContent=tr(message)+(d.options.hidden?tr('（曲の情報はそのまま残ります）'):'');if(ok&&d.keep)count++}
 $('#commit').disabled=!count;
}
function fileIssue(kind){
 return new Error({
  type:msg('格式不支持，请选择 TXT 或 LRC 文件。','TXT または LRC ファイルを選んでください。','Choose a TXT or LRC file.'),
  size:msg('超过 512 KB，请缩小文件后重试。','512 KB を超えています。サイズを小さくして再度お試しください。','File exceeds 512 KB. Reduce its size and try again.'),
  empty:msg('没有歌词正文，请补充后重试。','歌詞がありません。本文を追加してください。','Add lyrics to this file and try again.'),
  encoding:msg('无法识别文字编码，请另存为 UTF-8 后重试。','文字コードを判別できません。UTF-8 で保存し直してください。','Cannot read the text encoding. Save as UTF-8 and try again.'),
  read:msg('无法读取，请确认文件可打开后重新选择。','ファイルを開けることを確認し、選び直してください。','Check that the file opens, then select it again.')
 }[kind])
}
function decode(buf){
 const x=new Uint8Array(buf),enc=x[0]===255&&x[1]===254?'utf-16le':x[0]===254&&x[1]===255?'utf-16be':'utf-8';
 let s;try{s=new TextDecoder(enc,{fatal:true}).decode(buf)}catch{ s=new TextDecoder('shift_jis',{fatal:true}).decode(buf) }
 if(s.includes('\0'))throw fileIssue('encoding');
 if(!s.trim())throw fileIssue('empty');return s;
}
let retryBatch=false,loadSerial=0;
function replacePreview(){
 return !draft.length||confirm(msg('要替换当前预览吗？未保存的预览修改将丢失。','現在のプレビューを置き換えますか？未保存の変更は失われます。','Replace the current preview? Unsaved preview edits will be lost.'))
}
async function load(files){
 if(!files.length||saving||(!retryBatch&&!replacePreview())){$('#files').value='';return}
 const serial=++loadSerial;
 const next=retryBatch?[...draft]:[],bad=[];
 retryBatch=false;manualDraft=false;$('#commit').disabled=true;
 for(const f of files){
  try{
   if(!/\.(txt|lrc)$/i.test(f.name))throw fileIssue('type');
   if(f.size>524288)throw fileIssue('size');
   let buf;try{buf=await f.arrayBuffer()}catch{throw fileIssue('read')}
   let text=decode(buf),title=f.name.replace(/\.(txt|lrc)$/i,''),artist='',words='',composer='',arranger='';
   if(/\.lrc$/i.test(f.name)){
    const meta=name=>text.match(new RegExp('^\\['+name+':([^\\]]+)\\]','im'))?.[1]?.trim()||'';
    title=meta('ti')||title;artist=meta('ar');words=meta('au');composer=meta('composer');arranger=meta('arranger');
    text=split(text).filter(x=>!/^\s*\[[a-z]+:/i.test(x)).map(x=>x.replace(/\[\d+:\d+(?:[.:]\d+)?\]|<\d+:\d+(?:[.:]\d+)?>/g,'')).join('\n').trim();
   }
   if(!text.trim())throw fileIssue('empty');
   next.push(candidate(title,text,artist,words,composer,arranger))
  }catch(e){bad.push([f.name,e instanceof TypeError?fileIssue('encoding').message:e.message])}
 }
 if(serial!==loadSerial)return;
 draft=next;
 const notice=$('#notice');notice.replaceChildren();
 if(refined&&bad.length){
  for(const [file,reason] of bad){
   const row=el('p');row.append(el('strong','',file),' · ',reason);notice.append(row)
  }
  const retry=btn(msg('重新选择文件','ファイルを選び直す','Choose files again'),()=>{retryBatch=true;$('#files').click()},null,'textbtn');
  notice.append(retry)
 }else if(bad.length)notice.textContent=tr('読み込めませんでした（TXT・LRC、各 512 KB まで）')+' '+bad.map(b=>b[0]).join(lang==='en'?', ':'、');
 $('#files').value='';preview()
}
$('#files').onchange=e=>load(Array.from(e.target.files));
$('#files').oncancel=()=>{retryBatch=false};
const drop=$('#drop');drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
drop.ondragleave=()=>drop.classList.remove('over');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');load(Array.from(e.dataTransfer.files))};
$('#review').onclick=()=>{
 if(saving||(!manualDraft&&!replacePreview()))return;
 loadSerial++;retryBatch=false;
 const name=$('#title').value,entry=candidate(name,$('#paste').value);
 if(refined&&linked&&linked.title===name){entry.title=name;entry.id=linked.id}
 if(manualDraft&&draft.length){
  const previous=draft[0];
  if(name===previous.sourceTitle){entry.title=previous.title;entry.id=previous.id}
  Object.assign(previous,{title:entry.title,id:entry.id,text:entry.text})
 }else draft=[entry];
 draft[0].sourceTitle=name;manualDraft=true;
 $('#notice').textContent='';preview()
};
function safe(t){return Array.from(t.replace(/[\\/:*?"<>|\x00-\x1f]/g,'＿')).slice(0,54).join('')}
$('#commit').onclick=async()=>{
 if(!editKey||saving)return;
 if(!manualDraft&&hasManualInput()&&!confirm(msg(
  '手动输入的内容不在本次文件预览中。放弃手动输入，只保存已勾选的文件？',
  '手入力の内容はファイルのプレビューに含まれていません。手入力を破棄し、選択したファイルだけを保存しますか？',
  'The text you typed is outside this file preview. Discard it and save only the selected files?'
 )))return;
 const updated=structuredClone(items);
 let last=null,added=0;const skipped=[];
 for(const d of draft){
  if(!d.keep)continue;
  const [why,ok]=resolve(d,updated);if(!ok){skipped.push(d.title+' · '+tr(why));continue}added++;
  let x=ok;
  if(ok===true){
   const id=d.id&&d.id<100000&&!updated.some(t=>t.id===d.id)?d.id:Math.max(...updated.map(t=>t.id))+1;
   const tags=new Set(d.tags);
   if(d.artist.split(/\s*[/／]\s*/).includes('まふまふ'))tags.add('まふまふ ソロ');
   if(/初音ミク|鏡音(?:レン|リン)|蒼姫ラピス|巡音ルカ|MEIKO|KAITO|\b(?:IA|GUMI)\b/i.test(d.artist))tags.add('VOCALOID');
   tags.add('追加した曲');
   x={id,no:Math.max(...updated.map(t=>t.no))+1,title:d.title,artist:d.artist,words:d.words,composer:d.composer,arranger:d.arranger,date:d.year,release:[...albums].filter(t=>tags.has(t)).join(' / '),tags:[...new Set([...tagOrder,...tags])].filter(t=>tags.has(t)),files:[]};updated.push(x)
  }
  const file=makeFile(x,d.text);
  if(!syncTxtHeading(x,file,null)){$('#notice').textContent=headingError(x.title);return}
  x.files.push(file);last=x
 }
 if(!last)return;
 const ok=await writeBook(updated,last.id,last.files.length-1,dialog,$('#notice'));
 if(ok)reportAdded(added,skipped);
};
function download(blob,filename){
 const a=el('a'),u=URL.createObjectURL(blob);a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);
}
async function output(bundle){
 $('#confirmDownload')?.remove();$('#zip').disabled=$('#dbSave').disabled=true;
 $('#saved').textContent=tr('保存の準備をしています…');
 try{
  const json=MAFU.exportJSON();
  if(bundle)download(await MAFU.saveBook(json),release.localZip);else download(new Blob([json],{type:'application/json;charset=utf-8'}),'catalog.json');
  if(refined&&dirty)promptConfirm();else{dirty=false;$('#pending').hidden=true;$('#saved').textContent=tr('保存先をご確認ください。')}
 }catch(error){
  const saved=$('#saved');
  if(!refined)saved.textContent=tr('保存できませんでした。')+error.message;
  else{
   const message=bundle?msg('完整歌词集未能导出。请先保存 JSON 数据，再检查歌词集文件夹是否完整、启动器是否仍在运行。','歌詞集を保存できませんでした。先に JSON を保存し、フォルダの内容と起動アプリをご確認ください。','Could not export the songbook. Save JSON first, then check the folder and the launcher.'):
    msg('歌词数据未能导出。请检查下载权限和可用空间后重试。','データを保存できませんでした。ダウンロードの許可と空き容量をご確認ください。','Could not save the data. Check download permissions and free space, then retry.');
   const details=el('details');details.append(el('summary','',msg('错误详情','エラーの詳細','Error details')),el('p','',error.message));
   saved.replaceChildren(el('p','',message),btn(msg('重试','再試行','Retry'),()=>output(bundle),null,'textbtn'),details)
  }
 }
 finally{$('#zip').disabled=$('#dbSave').disabled=false}
}
document.querySelectorAll('[data-terms],[data-mit]').forEach(b=>b.onclick=openTerms);
const infoDialog=$('#about');
function openInfo(){
 infoDialog.querySelector('.aboutHelp').open=false;
 const total=items.length,withLyrics=items.filter(song=>song.files.length).length,missing=total-withLyrics;
 $('#aboutCount').textContent=msg(
  '共 '+total+' 首，其中 '+withLyrics+' 首有歌词，'+missing+' 首仅有曲目信息。',
  '全 '+total+' 曲のうち、歌詞あり '+withLyrics+' 曲、曲情報のみ '+missing+' 曲。',
  total+' songs · '+withLyrics+' with lyrics · '+missing+' with song details only'
 );
 infoDialog.showModal();
 $('#aboutHeading').focus({preventScroll:true});
 infoDialog.scrollTop=0
}
// A backdrop click targets the dialog too. Ignore clicks in its padding and
// drags that begin inside the dialog, including text selection.
function onBackdrop(e){
 if(e.target!==infoDialog)return false;
 const r=infoDialog.getBoundingClientRect();
 return e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom
}
let backdropDown=false;
infoDialog.addEventListener('pointerdown',e=>{backdropDown=e.button===0&&onBackdrop(e)});
infoDialog.addEventListener('pointercancel',()=>{backdropDown=false});
infoDialog.addEventListener('click',e=>{
 if(backdropDown&&onBackdrop(e))infoDialog.close();
 backdropDown=false
});
infoDialog.addEventListener('close',()=>{backdropDown=false});
$('#info').onclick=openInfo;
$('#save').onclick=()=>{$('#confirmDownload')?.remove();$('#saved').textContent='';$('#exporter').showModal()};
$('#zip').onclick=()=>output(true);$('#dbSave').onclick=()=>output(false);
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
function openLinkedSong(){
 const match=location.hash.match(/^#song=(\d+)$/);
 if(!match||!index.has(Number(match[1])))return false;
 clear();current=Number(match[1]);draw();document.body.classList.add('read');
 list.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
 return true;
}
function route(){
 if(location.hash==='#analysis'&&withReport&&!dirty){location.replace('./report_full.html');return}
 openLinkedSong();
}
window.addEventListener('hashchange',()=>{
 if(refined&&history.state?.mfPane)return;
 route()
});
/* preview functions */
localize();build();if(!openLinkedSong()){
 const analysis=location.hash==='#analysis';draw();document.body.classList.add('read');
 if(analysis&&withReport)location.replace('./report_full.html')
}
restoreView();
})();
