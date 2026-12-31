// The edit key only lives in this page. Reading, search and export never require it.
let editKey='',saving=false,editingDraft=false;
const maintenance=el('details','maintenance'),summary=el('summary'),warning=el('p'),enable=el('input'),ack=el('label'),consent=el('span');
maintenance.id='maintenance';enable.type='checkbox';enable.id='allowEdit';ack.append(enable,consent);
const enterEdit=btn('',toggleEditing,null,'textbtn'),leaveEdit=btn('',lockBook,null,'leaveEdit'),problem=el('p','editProblem');
enterEdit.id='enterEdit';leaveEdit.id='leaveEdit';problem.setAttribute('role','alert');
maintenance.append(summary,warning,ack,enterEdit,problem);
$('#about .credits').before(maintenance);$('#pending').after(leaveEdit);
const editor=el('dialog');editor.id='editor';editor.setAttribute('aria-labelledby','editName');document.body.append(editor);
const labelBtn=(b,t)=>{b.textContent=b.title=t;b.setAttribute('aria-label',t)};
function maintenanceLabels(){
 const active=!!editKey;
 maintenance.hidden=!MAFU.canEdit;
 $('#add').hidden=leaveEdit.hidden=!active;
 summary.textContent=msg('数据维护','データ管理','Data maintenance');
 warning.textContent=msg('保存会改写本地文件，并在「data/backups」保留修改前的副本。刷新页面即退出编辑。','保存するとこのフォルダのデータを更新し、変更前の控えを「data/backups」に残します。再読み込みで編集を終了します。','Changes are written locally. Copies are kept in data/backups. Reloading locks the book.');
 consent.textContent=msg('允许在此页修改和删除数据','このページで変更と削除を許可する','Allow edits and deletions in this tab');
 ack.hidden=active;
 const off=msg('退出编辑','編集を終了','Exit editing');
 labelBtn(enterEdit,active?off:msg('开启编辑','編集を開始','Enable editing'));
 labelBtn(leaveEdit,off);
 enterEdit.disabled=!active&&!enable.checked;
 $('#save').textContent=msg('导出','書き出し','Export');
 $('#importer p.dim').textContent=msg('确认添加后会写入本地歌词集，同时更新搜索索引。','追加を確定すると歌詞集に保存し、検索索引も更新します。','Adding songs saves them locally and updates the index.');
}
enable.onchange=maintenanceLabels;
$('#about').addEventListener('close',()=>{maintenance.open=false;enable.checked=false;problem.textContent='';maintenanceLabels()});
function notice(text){
 const box=el('div','noticeBox');box.setAttribute('role','status');
 box.append(el('p','',text),btn(tr('閉じる'),()=>box.remove(),'close'));
 document.querySelector('.noticeBox')?.remove();document.body.append(box);
 setTimeout(()=>box.remove(),4000)
}
async function apiEdit(path,payload,key=editKey){
 const r=await fetch('./edit/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Songbook':'edit','X-Edit-Key':key},
  body:JSON.stringify(payload||{}),cache:'no-store',credentials:'omit',keepalive:path==='lock'});
 if(!r.ok)throw Object.assign(Error(String(r.status)),{status:r.status});
 return r.status===204?null:r.json()
}
function explain(err){
 if(err.status===409)return msg('数据库或 TXT 在别处有修改。请先复制草稿，核对本地文件并刷新。','データまたは TXT が変更されています。下書きをコピーし、ファイルを確認して再読み込みしてください。','The catalogue or a TXT changed. Copy your draft, check the files and reload.');
 if(err.status===422)return msg('请检查歌名、日期、投稿链接及歌词文件名。','曲名、日付、投稿先の URL、ファイル名をご確認ください。','Check the title, date, links and TXT filenames.');
 if(err.status===403)return msg('编辑已锁定。请复制草稿，重新开启编辑。','編集はロックされています。下書きをコピーし、編集を開始し直してください。','Editing is locked. Copy your draft and enable editing again.');
 return msg('无法确认写入结果。请保留草稿，检查启动器和文件夹权限后刷新。','保存を確認できません。下書きを保管し、アプリと書き込み権限を確認してください。','Could not confirm the save. Keep your draft, check the launcher and permissions, then reload.')
}
function appendEdit(){
 if(!editKey||!current||$('#editSong'))return;
 const button=btn(msg('编辑歌曲','曲を編集','Edit song'),openEditor,null,'editSong');button.id='editSong';tools.append(button)
}
async function toggleEditing(){
 if(editKey){lockBook();$('#about').close();return}
 if(!enable.checked||!MAFU.canEdit||enterEdit.disabled)return;
 enterEdit.disabled=true;
 try{
  editKey=(await apiEdit('unlock')).key;
  if(!$('#about').open){lockBook();return}
  $('#about').close();maintenanceLabels();appendEdit();
  if(current&&!items.find(s=>s.id===current)?.files.length)show();
  notice(msg('已开启编辑，刷新页面即可锁定。','編集を開始しました。再読み込みでロックされます。','Editing enabled. Reload to lock.'))
 }catch(err){problem.textContent=explain(err);enterEdit.disabled=false}
}
function lockBook(){
 if(!editKey||saving)return;
 const old=editKey;editKey='';apiEdit('lock',{},old).catch(()=>{});
 $('#editSong')?.remove();if(current&&!items.find(s=>s.id===current)?.files.length)tools.replaceChildren();
 maintenanceLabels()
}
window.addEventListener('pagehide',lockBook);
window.addEventListener('beforeunload',e=>{if(editingDraft||hasAddDraft()||saving){e.preventDefault();e.returnValue=''}});
// Match the launcher's partial dates without normalizing impossible days.
function dateProblem(value){
 if(!value)return '';
 if(!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value))return msg('日期请用 YYYY、YYYY-MM 或 YYYY-MM-DD。','日付は YYYY、YYYY-MM、YYYY-MM-DD のいずれかで入力してください。','Use YYYY, YYYY-MM or YYYY-MM-DD.');
 const [year,month=1,day=1]=value.split('-').map(Number);
 if(month<1||month>12)return msg('月份应为 01 至 12。','月は 01 から 12 までです。','Use a month from 01 to 12.');
 const leap=year%4===0&&(year%100!==0||year%400===0);
 const last=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
 if(day<1||day>last)return msg(value+' 不是有效日期。该月日期范围为 01 至 '+last+' 日。',value+' は無効です。この月は 01 日から '+last+' 日までです。',value+' is invalid. Choose a day from 01 to '+last+' for this month.');
 return ''
}
function makeFile(x,text){
 let i=0,label,name;
 do{
  label=i?'別稿 '+i:'本文';
  name=code(x.id)+' '+safe(x.title)+(i?'（'+label+'）':'')+'.txt';i++;
 }while(x.files.some(f=>f.name===name||f.label===label));
 return {name,label,text}
}
// Ownership is per TXT. An imported original can have exactly the same layout
// as a generated heading, so formatting alone never authorizes an update.
function txtHeading(song,nl){
 const rule='-'.repeat(40);
 const groups=song.versions?.length?song.versions:[song];
 const credits=groups.map(group=>Object.entries(roles).map(([key,label])=>
  label+'：'+(group[key]||'').trim()
 ).join(nl)).join(nl+nl);
 return [song.title,rule,'',credits,'',rule,'',''].join(nl)
}
function suppliedHeading(text){
 if(bodyOf(text)!==text.replace(/\r\n?/g,'\n').trim())return true;
 // Some lyric sheets start with plain credit lines and have no separator.
 return text.trimStart().split(/\r\n?|\n/,12).some(line=>
  /^\s*(?:曲名|歌名|歌|唄|歌唱|演唱|歌手|作詞|作词|作曲|編曲|编曲|詞曲|词曲|作[詞词][・、／/ ]*作曲(?:[・、／/ ]*[編编]曲)?|title|artist|vocals?|lyrics?(?: by)?|music(?: by)?|composer|arrange(?:d by|ment|r)?)\s*[:：]/i.test(line))
}
function syncTxtHeading(song,file,previous){
 if(previous&&file.autoHeader!==true)return true;
 const nl=file.text.match(/\r\n?|\n/)?.[0]||'\n';
 const old=previous&&txtHeading(previous,nl);
 let body=file.text;
 if(old&&body.startsWith(old))body=body.slice(old.length);
 else if(suppliedHeading(body)){
  // A hand-edited heading becomes an original and stays as entered.
  delete file.autoHeader;return true
 }
 const heading=txtHeading(song,nl);
 // Both the reader and the native index must be able to skip the heading.
 if(bodyOf(heading+'x')!=='x')return false;
 file.text=heading+body;file.autoHeader=true;
 return true
}
function headingError(title){
 return msg('《'+title+'》的歌名或署名过长，请缩短后再保存。','「'+title+'」の曲名またはクレジットを短くしてから保存してください。','Shorten the title or credits for “'+title+'” before saving.')
}
async function writeBook(updated,id,version,modal,status,remove=null){
 if(!editKey||saving)return false;
 saving=true;
 const enabled=[...modal.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled)')];
 for(const f of enabled)f.disabled=true;
 status.textContent=msg('正在备份并更新索引…','バックアップと索引を作成中…','Backing up and updating the index…');
 let next;
 try{
  MAFU.validate(updated);
  const payload={songs:updated,revision:MAFU.revision,delete:remove?.id||0,confirm:remove?.title||''};
  try{next=await apiEdit('commit',payload)}
  catch(err){
   if(err.status!==403)throw err;
   if(!confirm(msg('编辑授权已过期。重新开启编辑并保存这次修改？','編集の許可が切れました。再開して変更を保存しますか？','Editing expired. Enable editing again and save these changes?')))throw err;
   editKey=(await apiEdit('unlock')).key;
   next=await apiEdit('commit',payload)
  }
 }catch(error){
  status.textContent=explain(error);
  if(error.status===403)editKey='';
  return false
 }finally{
  saving=false;for(const f of enabled)f.disabled=false;
  if(!editKey){$('#editSong')?.remove();maintenanceLabels()}
 }
 editingDraft=false;modal.close();if(editor.open)editor.close();
 MAFU.revision=next.revision;MAFU.searchIndex=next;
 items.splice(0,items.length,...updated);lookup=createLookup();
 const year=$('#year').value;
 current=id;build();
 if(modal===dialog){clear();expandedSongs.clear()}
 else if([...$('#year').options].some(o=>o.value===year))$('#year').value=year;
 draw(version);
 if(current!==id){clear();current=id;draw(version)}
 enterReader(id);persistSong();revealCurrent();
 notice(msg('已保存，搜索索引已更新。','保存し、検索索引を更新しました。','Saved and reindexed.'));
 return true
}
for(const d of [editor,dialog])d.addEventListener('cancel',e=>{if(!discard(d))e.preventDefault()});
dialog.addEventListener('close',()=>{
 if(dialog.open)return;
 loadSerial++;draft=[];linked=null;manualDraft=retryBatch=false;
 $('#title').value=$('#paste').value=$('#files').value='';
 $('#preview').replaceChildren()
});
function discard(modal=editor){
 if(saving)return false;
 const unsaved=modal===dialog?hasAddDraft():editingDraft;
 if(!unsaved)return true;
 if(!confirm(msg('放弃尚未保存的修改？','保存せずに変更を破棄しますか？','Discard unsaved edits?')))return false;
 if(modal===editor)editingDraft=false;
 return true
}
editor.addEventListener('input',e=>{if(e.target.id!=='editVersion')editingDraft=true});
editor.addEventListener('close',()=>{editingDraft=false;editor.replaceChildren()});
function openEditor(){
 const original=items.find(s=>s.id===current);
 if(!editKey||!original||saving)return;
 const x=structuredClone(original);let selected=v;document.querySelector('.noticeBox')?.remove();
 const existingFiles=new Set(x.files);
 const head=el('div','editorHead'),heading=el('h2','',original.title),close=btn(tr('閉じる'),()=>{if(discard())editor.close()},'close');
 heading.id='editName';head.append(heading,close);
 const tabs=el('div','editTabs'),main=el('div','editContent'),foot=el('div','editorFoot'),status=el('div','editProblem');
 status.setAttribute('role','status');status.id='editStatus';
 const sections=[],nav=[];
 function tab(label){
  const pane=el('section'),n=sections.length;sections.push(pane);pane.setAttribute('aria-label',label);
  const b=btn(label,()=>select(n));
 if(lang==='en'){b.textContent=['Lyrics','Details','Credits & links'][n]}
 tabs.append(b);nav.push(b);main.append(pane);return pane
 }
 function select(i){
  sections.forEach((s,k)=>{s.hidden=i!==k;nav[k].setAttribute('aria-pressed',String(k===i))});
  main.scrollTop=0
 }
 const words=tab(msg('歌词','歌詞','Lyrics')),meta=tab(msg('歌曲信息','曲の情報','Song details')),credits=tab(msg('署名与投稿','クレジット・投稿','Credits & posts'));
 function field(parent,label,value,fn,id='',large=false){
  const wrap=el('label','edField',label),input=el(large?'textarea':'input');
  if(id)input.id=id;
  input.spellcheck=false;input.autocomplete='off';input.value=value||'';
  input.oninput=()=>fn(input.value);wrap.append(input);parent.append(wrap);return input
 }
 const title=field(meta,tr('曲名'),x.title,val=>x.title=val,'editTitle');
 title.maxLength=150;
 field(meta,tr('別題'),x.alias,val=>{if(val)x.alias=val;else delete x.alias},'editAlias');
 const dateInput=field(meta,msg('公开日期','公開日','Release date'),x.date,val=>x.date=val.trim(),'editDate');
 dateInput.placeholder='YYYY-MM-DD';
 dateInput.addEventListener('input',()=>{
  if(dateInput.hasAttribute('aria-invalid')){
   dateInput.removeAttribute('aria-invalid');dateInput.removeAttribute('aria-describedby');status.textContent=''
  }
 });
 field(meta,msg('收录与投稿（用 / 分隔）','収録・公開（ / で区切る）','Albums and posts (separate with /)'),x.release,val=>x.release=val,'editRelease',true).rows=2;
 const check=el('label','edCheckbox'),cb=el('input');cb.type='checkbox';cb.checked=!!x.check;cb.onchange=()=>x.check=cb.checked;check.append(cb,tr('要確認'));meta.append(check);
 const tags=el('div','editTags'),tagNote=el('h3','',msg('筛选标签','絞り込みタグ','Filter tags'));
 meta.append(tagNote,tags);
 function renderTags(){
  tags.replaceChildren();
  for(const t of new Set([...allTags(),...x.tags])){
   const b=btn(tagName(t),()=>{
    editingDraft=true;
    x.tags=x.tags.includes(t)?x.tags.filter(a=>a!==t):[...x.tags,t];
    b.setAttribute('aria-pressed',String(x.tags.includes(t)))
   });
   b.setAttribute('aria-pressed',String(x.tags.includes(t)));tags.append(fitTag(b))
  }
 }
 renderTags();
 const custom=el('div','edInline'),tagInput=el('input');
 tagInput.placeholder=msg('自定义标签','新しいタグ','Custom tag');tagInput.setAttribute('aria-label',tagInput.placeholder);tagInput.maxLength=80;
 function addTag(){const t=clean(tagInput.value);if(!t)return;if(!x.tags.includes(t))x.tags.push(t);editingDraft=true;tagInput.value='';renderTags()}
 tagInput.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();addTag()}};
 custom.append(tagInput,btn(msg('添加标签','タグを追加','Add tag'),addTag,null,'textbtn'));meta.append(custom);
 function renderWords(){
  words.replaceChildren();
  const row=el('div','edInline');words.append(row);
  if(x.files.length){
   const versions=el('select');versions.id='editVersion';versions.setAttribute('aria-label',tr('版を選択'));
   x.files.forEach((f,i)=>versions.add(new Option(fileLabel(f.label),String(i))));
   versions.selectedIndex=selected;versions.onchange=()=>{selected=versions.selectedIndex;renderWords()};
   row.append(versions)
  }
  row.append(btn(msg('新增一版','歌詞を追加','Add lyrics'),()=>{
   x.files.push(makeFile(x,''));selected=x.files.length-1;editingDraft=true;renderWords();$('#editText').focus()
  },null,'textbtn'));
  const f=x.files[selected];
  if(!f){words.append(el('p','dim',tr('歌詞はまだ収録されていません。')));return}
  row.append(btn(msg('移除此版歌词','この歌詞を外す','Remove lyrics'),()=>{
   if(!confirm(msg('移除「'+f.label+'」的歌词？点击保存后生效，歌曲信息保留。','「'+f.label+'」を外しますか？ 保存後も曲の情報は残ります。','Remove “'+f.label+'” on save? Song details will remain.')))return;
   x.files.splice(selected,1);selected=Math.max(0,selected-1);editingDraft=true;renderWords();
   status.textContent=msg('保存后移除，取消可恢复。','保存時に削除します。キャンセルで戻せます。','Removal pending. Cancel to undo.')
  },null,'edDanger'));
  const name=field(words,msg('版本名','版名','Version'),f.label,val=>{f.label=val;versionsUpdate()},'editLabel');
  function versionsUpdate(){words.querySelector('select').options[selected].text=fileLabel(f.label)}
  name.maxLength=60;
  const linebreak=f.text.includes('\r\n')?'\r\n':'\n';
  const raw=field(words,msg('原始 TXT（保留文件头）','TXT 原文（ヘッダーを含む）','Raw TXT including any header'),f.text,val=>{f.text=val.replaceAll('\n',linebreak)},'editText',true);
  raw.lang='ja';raw.rows=12;
  words.append(el('small','edHint',f.name))
  if(f.autoHeader)words.append(el('small','edHint',msg('题头随歌名和署名更新。手动改写题头后将保留你的版本。','曲名とクレジットは自動で反映されます。ヘッダーを手直しすると、以後はその内容を保持します。','The heading follows title and credit changes. Editing the heading by hand keeps your version.')))
 }
 renderWords();
 const creditsBox=el('div');credits.append(creditsBox);
 const group=()=>el('div','edGrid');
 function renderCredits(){
  creditsBox.replaceChildren();
  const list=x.versions||[x];
  list.forEach((part,i)=>{
   const row=el('div','edInline');row.append(el('h3','',msg('署名','クレジット','Credits')+(list.length>1?' '+(i+1):'')));
   if(list.length>1)row.append(btn(msg('移除','外す','Remove'),()=>{
    list.splice(i,1);editingDraft=true;
    if(list.length===1){Object.assign(x,list[0]);delete x.versions}renderCredits()
   },null,'edDanger'));
   const grid=group();creditsBox.append(row,grid);
   for(const k of Object.keys(roles))field(grid,tr(roles[k]),part[k],v=>part[k]=v,'edit-'+k+'-'+i)
  });
  creditsBox.append(btn(msg('另加一组署名','クレジットを追加','Add another credit group'),()=>{
   if(!x.versions)x.versions=[Object.fromEntries(Object.keys(roles).map(k=>[k,x[k]]))];
   x.versions.push({artist:'',words:'',composer:'',arranger:''});editingDraft=true;renderCredits()
  },null,'textbtn'))
 }
 renderCredits();
 const links=el('div');credits.append(el('h3','',msg('投稿链接','投稿先','Video links')),links);
 const posts=Object.entries(x.videos||{}).flatMap(([site,arr])=>arr.map(t=>({site,...t})));
 const oldPosts=JSON.stringify(posts);
 function renderPosts(){
  links.replaceChildren();
  posts.forEach((p,i)=>{
   const row=el('div','edInline'),platform=el('select');
   for(const k of Object.keys(videoURLs))platform.add(new Option(k,k));
   platform.setAttribute('aria-label',msg('平台','投稿先','Platform'));platform.value=p.site;platform.onchange=()=>p.site=platform.value;
   row.append(platform,btn(msg('移除链接','リンクを外す','Remove link'),()=>{posts.splice(i,1);editingDraft=true;renderPosts()},null,'edDanger'));
   const grid=group();links.append(row,grid);
   field(grid,tr('歌'),p.artist,val=>p.artist=val);
   field(grid,msg('版本','バージョン','Version'),p.version,val=>p.version=val);
   field(links,'URL',p.url,val=>p.url=val.trim(),'editURL'+i).placeholder='https://…'
  });
  links.append(btn(msg('添加投稿链接','投稿先を追加','Add link'),()=>{
   posts.push({site:'YouTube',artist:'',version:'',url:''});editingDraft=true;renderPosts();$('#editURL'+(posts.length-1)).focus()
  },null,'textbtn'))
 }
 renderPosts();
 function fail(page,text,field){
  select(page);status.textContent=text;
  if(field===dateInput){field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby',status.id)}
  field?.focus()
 }
 async function save(){
  x.title=x.title.trim();
  if(!x.title)return fail(1,msg('请输入歌名。','曲名を入力してください。','Enter a title.'),title);
  const issue=dateProblem(x.date);
  if(issue)return fail(1,issue,dateInput);
  const empty=x.files.findIndex(f=>!f.label.trim()||!bodyOf(f.text).trim());
  if(empty!==-1){selected=empty;renderWords();return fail(0,msg('请填写版本名和歌词，或移除此版。','版名と歌詞を入力するか、この版を外してください。','Enter lyrics and version, or remove this version.'),$('#editText'))}
  for(const [i,p] of posts.entries()){
   if(!videoURLs[p.site].test(p.url))return fail(2,msg('请填写对应平台的完整视频链接。','投稿先の正式な動画 URL を入力してください。','Enter the full video URL for this platform.'),$('#editURL'+i))
  }
  if(x.versions&&JSON.stringify(x.versions)!==JSON.stringify(original.versions)){
   for(const k of Object.keys(roles))x[k]=[...new Set(x.versions.map(t=>t[k]).filter(Boolean))].join(' / ')
  }
  const next=structuredClone(x);
  if(oldPosts!==JSON.stringify(posts)){
   next.videos={};
   for(const {site,...entry} of posts)(next.videos[site]??=[]).push(entry);
   if(!posts.length)delete next.videos
  }
  if(oldPosts!==JSON.stringify(posts)||x.release!==original.release){
   const releases=(x.release||'').split(/\s+\/\s+/).map(s=>s.trim()).filter(Boolean);
   const extra=[...new Set(posts.map(p=>p.site))].filter(site=>!releases.some(t=>/^(動画投稿|試聴)（/.test(t)&&t.includes(site)));
   if(extra.length){
    const spot=releases.findIndex(t=>/^動画投稿（.*）$/.test(t));
    if(spot>=0)releases[spot]=releases[spot].slice(0,-1)+' & '+extra.join(' & ')+'）';
    else releases.unshift('動画投稿（'+extra.join(' & ')+'）');
    if(!next.tags.includes('動画投稿'))next.tags.push('動画投稿')
   }
   next.release=releases.join(' / ')
  }
  for(const [i,f] of next.files.entries()){
   if(!syncTxtHeading(next,f,existingFiles.has(x.files[i])?original:null))return fail(2,headingError(next.title));
   if(x.title!==original.title){
    const old=f.name,newName=old.replace(/^(\d+ )(.*)$/,(_,num,t)=>num+t.replace(original.title,()=>safe(x.title)));
    if(newName.normalize('NFC').toLowerCase()!==old.normalize('NFC').toLowerCase())f.name=newName
   }
  }
  if(JSON.stringify(next)===JSON.stringify(original)){editingDraft=false;editor.close();return}
  await writeBook(items.map(s=>s.id===x.id?next:s),x.id,selected,editor,status)
 }
 const remove=btn(msg('删除整首歌','曲を削除','Delete song'),()=>deleteSong(original),null,'edDanger');
 remove.id='deleteSong';remove.disabled=items.length===1;
 const apply=btn(msg('保存修改','変更を保存','Save changes'),save,null,'primary');apply.id='saveSong';
 if(lang==='en')apply.textContent='Save';
  foot.append(remove,btn(tr('キャンセル'),()=>{if(discard())editor.close()}),apply);
 editor.replaceChildren(head,tabs,main,status,foot);select(0);editor.showModal();
}
function deleteSong(song){
 if(!editKey||saving||items.length<2)return;
 const d=el('dialog');d.id='deleteDialog';d.setAttribute('aria-labelledby','deleteHeading');
 const heading=el('h2','',msg('删除整首歌','曲を削除','Delete song'));heading.id='deleteHeading';
 const input=el('input'),label=el('label','edField',msg('输入完整歌名以确认','確認のため曲名を入力','Type the exact title to confirm'));
 input.id='confirmTitle';input.autocomplete='off';label.append(input);
 const status=el('p','editProblem'),row=el('div','editorFoot');
 const go=btn(msg('确认删除','削除する','Confirm deletion'),async()=>{
  if(input.value!==song.title)return;
  const next=items.filter(t=>t.id!==song.id),pos=tracks.indexOf(song),id=(tracks[pos+1]||tracks[pos-1]||next[Math.min(items.indexOf(song),next.length-1)]).id;
  await writeBook(next,id,0,d,status,song)
 },null,'edDanger');
 go.id='confirmDelete';go.disabled=true;input.oninput=()=>go.disabled=input.value!==song.title;
 row.append(btn(tr('キャンセル'),()=>d.close()),go);
 d.append(heading,el('p','',msg('将删除歌曲信息及所有版本的歌词。修改前会自动备份。','すべての版の歌詞と曲の情報を削除します。削除前にバックアップを作成します。','All lyrics and song details will be removed after a backup.')),el('strong','deleteName',song.title),label,status,row);
 document.body.append(d);d.onclose=()=>d.remove();d.oncancel=e=>{if(saving)e.preventDefault()};d.showModal();input.focus()
}
