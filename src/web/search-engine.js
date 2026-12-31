// Search overlays never change the original catalogue. Offsets refer to UTF-16 in the source.
let lookup=createLookup();
function createLookup(){
 const {edges:savedEdges,readings,forms,terms:dictionary,supplement}=MAFU.searchIndex;
 const latin=s=>s.replace(/\p{Script=Latin}/gu,ch=>ch.normalize('NFD').replace(/\p{M}/gu,''));
 const fold=s=>latin(s).replace(/’/g,"'").replace(/[一-鿿]/gu,ch=>forms[ch]||ch);
 const maps={terms:new Map(),people:new Map(),loans:new Map(),sounds:new Map(),nameSounds:new Map()};
 // The shared dictionary includes phonetic spellings alongside translation keys.
 // Keep their origins separate so a disabled reading cannot leak back as an alias.
 const readingTerms=new Set('ohayo sekai sayonara arigato oyasumi aishiteru dai2ji dai3ji'.split(' '));
 const creditAliases=new Set('mfmf atr aftertherain srmf srmfursk megpoid usss retort irregulardice nightcord gibson'.split(' '));
 function bucket(section,k){
  const kanaOnly=/^[ぁ-ゖー]+$/u.test(k);
  if(section==='terms'&&(kanaOnly||readingTerms.has(k)))return maps.sounds;
  if(section==='people'&&(kanaOnly||(/^[a-z]+$/.test(k)&&!creditAliases.has(k))))return maps.nameSounds;
  return maps[section]
 }
 const loanKana=new Set(),latinNames=new Set(),latinWords=new Set(),spacedNames=new Set();
 // Keep word spacing for English and never treat a translation as a credit.
 const english=new Map(),englishKey=s=>s.toLowerCase().replace(/’/g,"'").replace(/\s+/gu,' ').replace(/[.!?,…]+$/u,'');
 let longest=1;
 const [baseTerms,glosses=__ENGLISH_FALLBACK__]=dictionary.split('[english]');
 for(const line of glosses.split(/\r?\n/)){
  if(!line||line.startsWith('#'))continue;
  const [from,to]=line.split('='),targets=new Set(to.split('|').map(key));
  for(const input of from.split('|')){
   const phrase=englishKey(input);
   english.set(phrase,targets);
   longest=Math.max(longest,phrase.split(' ').length)
  }
 }
 let section='';
 for(const line of baseTerms.split(/\r?\n/)){
  if(!line||line.startsWith('#'))continue;
  if(line.startsWith('[')){section=line.slice(1,-1);continue}
  const [from,to]=line.split('=');
  for(const src of from.split('|')){
   const k=fold(key(src)),targetMap=bucket(section,k),words=targetMap.get(k)||new Set();
   for(const target of to.split('|')){
    const normalized=key(target);
    words.add(normalized);
    if(section==='loans'&&/^[ァ-ヺー]+$/u.test(target))loanKana.add(normalized);
    if(/[a-z]\s+[a-z]/i.test(target))spacedNames.add(normalized)
   }
   targetMap.set(k,words)
  }
 }
 const syllables=new Map();
 for(const line of [
  'あいうえお a i u e o','かきくけこ ka ki ku ke ko','さしすせそ sa shi su se so','たちつてと ta chi tsu te to',
  'なにぬねの na ni nu ne no','はひふへほ ha hi fu he ho','まみむめも ma mi mu me mo','やゆよ ya yu yo',
  'らりるれろ ra ri ru re ro','わゐゑをん wa i e wo n','がぎぐげご ga gi gu ge go','ざじずぜぞ za ji zu ze zo',
  'だぢづでど da ji zu de do','ばびぶべぼ ba bi bu be bo','ぱぴぷぺぽ pa pi pu pe po','ぁぃぅぇぉゃゅょゔゎゕゖ a i u e o ya yu yo vu wa ka ke'
 ]){
  const [chars,...sounds]=line.split(' ');[...chars].forEach((c,i)=>syllables.set(c,sounds[i]))
 }
 for(const [start,base] of Object.entries({き:'ky',ぎ:'gy',し:'sh',じ:'j',ち:'ch',ぢ:'j',に:'ny',ひ:'hy',び:'by',ぴ:'py',み:'my',り:'ry',ふ:'fy',ゔ:'vy'})){
  for(const [k,v] of Object.entries({ゃ:'a',ゅ:'u',ょ:'o',ぇ:'e'}))syllables.set(start+k,base+v)
 }
 for(const pair of 'ふぁfa ふぃfi ふぇfe ふぉfo うぃwi うぇwe うぉwo ゔぁva ゔぃvi ゔぇve ゔぉvo でぃdi でゅdyu てぃti てゅtyu とぅtu どぅdu つぁtsa つぃtsi つぇtse つぉtso いぇye'.split(' '))syllables.set(pair.slice(0,2),pair.slice(2));
 const compact=s=>s.replace(/ou|oo|uu|aa|ii|ee/g,v=>v[0]);
 const romanKey=s=>s.replace(/[’'‐‑-]/gu,'').replace(/m(?=[bp])/g,'n');
 const romanVariants={cch:'tch',si:'shi',ti:'chi',tu:'tsu',hu:'fu',zi:'ji',sy:'sh',ty:'ch',zy:'j'};
 const hepburn=s=>s.replace(/cch|si|ti|tu|hu|zi|[stz]y(?=[auo])/g,m=>romanVariants[m]);
 // Keep phonetic spelling separate from literal text and translation keys.
 const morae=new Set(syllables.values());
 const macrons={ā:'aa',ī:'ii',ū:'uu',ē:'ee',ō:'ou'};
 const expandLong=s=>s.replace(/[āīūēō]/g,ch=>macrons[ch]);
 const longO=s=>s.replace(/oo/g,'ou');
 const greetings=new Map([['konnichiwa','こんにちは'],['konbanwa','こんばんは']]);
 const particles={no:'の',ni:'に',ha:'は',wa:'は',he:'へ',e:'へ',wo:'を',o:'を',to:'と',mo:'も',ga:'が',de:'で',ya:'や',ka:'か',na:'な',kana:'かな'};
 const spokenParticles={'は':'wa','へ':'e','を':'o'};
 // Keep a projection onto the source for each searchable representation.
 function project(){
  let text='';const a=[],b=[];
  return {add(value,start,end){text+=value;for(let n=0;n<value.length;n++){a.push(start);b.push(end)}},
   finish(){return {text,a,b}}}
 }
 function field(raw,lyrics=false){
  const base=project();
  let written='';
  for(let i=0;i<raw.length;){
   const start=i;
   i+=raw.codePointAt(i)>65535?2:1;
   while(i<raw.length&&/[\u3099\u309a\uff9e\uff9f\u0300-\u036f]/u.test(raw[i]))i++;
   const ch=raw.slice(start,i);
   const original=ch==='\n'?'\n':ch.normalize('NFKC').toLowerCase().replace(/\s+/gu,'');
   written+=original;
   base.add(ch==='\n'?'\n':key(ch),start,i)
  }
  const direct=base.finish();
  // Same inline-reading convention as src/01_clean_and_audit.py. Apply it
  // only to this occurrence, never to other songs or album/artist metadata.
  const notes=new Map();
  if(lyrics)for(const m of raw.matchAll(/([一-鿿々]+|痛い|XYZ)[（(]([ぁ-ゖァ-ヺー]{1,16})[）)]/gu)){
   const end=m.index+m[1].length;
   notes.set(m.index,{end,after:m.index+m[0].length,y:key(m[2])})
  }
  // Native readings only apply to this exact field. Written furigana take priority.
  const local=supplement[fieldKey(raw)],fixed=[...notes];
  if(local)for(const [i,[end,y]] of Object.entries(local)){
   const start=Number(i);
   if(!fixed.some(([p,n])=>p<end&&n.after>start))notes.set(start,{end,after:end,y})
  }
  return {raw,notes,direct,written:{...direct,text:written},folded:{...direct,text:fold(direct.text)}}
 }
 // Canonical keys are whole lexical forms. No guessing an infinitive from
 // an arbitrary search fragment or matching an interior kanji of a compound.
 const morph=MAFU.searchIndex.morph;
 const byLemma=new Map(), baseSounds=new Map();
 function lemmaKeys(){
  if(!morph?.entries?.length||byLemma.size)return;
  const add=(k,id)=>{if(!byLemma.has(k))byLemma.set(k,new Set());byLemma.get(k).add(id)};
  function sound(y,id){
   if(!y||y.length<2)return;
   add('y'+y,id);
   if(!baseSounds.has(y)){
    const f=field(y);
    baseSounds.set(y,[roman(f).text,roman(f,false,true).text])
   }
   for(const r of baseSounds.get(y))add('r'+longO(romanKey(r)),id)
  }
  morph.entries.forEach(([base,norm,y,rawY,pos,ny],id)=>{
   if(pos==='接尾辞'||!pos)return;
   for(const w of [base,norm]){
    if(!/^[一-鿿々ぁ-ゖァ-ヺー]+$/u.test(w))continue;
    if(base!==norm&&/^[ぁ-ゖァ-ヺー]+$/u.test(w))sound(key(w),id);
    add('w'+w,id);
    add('f'+fold(w),id)
   }
   if(pos==='動詞'||pos==='形容詞'||base!==norm){sound(y,id);sound(ny,id)}
  })
 }
 function lemmaIds(text,reading,cross,jp,phon){
  lemmaKeys();
  const ids=new Set();
  function use(k){for(const id of byLemma.get(k)||[])ids.add(id)}
  use(cross?'f'+fold(text):'w'+text);
  if(reading&&jp)use('y'+key(text));
  if(reading&&phon){
   use('r'+longO(romanKey(phon)));use('r'+longO(romanKey(hepburn(phon))))
  }
  return ids.size?ids:null
 }
 function attachTokens(f){
  if(!morph||f.lex)return;
  const data=morph.fields[fieldKey(f.raw)];
  if(!data)return;
  f.lex=[];f.context=new Map();
  const annotations=[...f.notes].filter(([,n])=>n.after>n.end);
  for(let i=0;i<data.length;i+=3){
   const a=data[i],b=data[i+1],id=data[i+2];
   const [base,norm,y,here,pos]=morph.entries[id];
   // An explicit reading may agree with the analyzer (e.g. 謳(ウタ)っ).
   // Never infer a dictionary reading through conflicting ruby.
   if(annotations.some(([p,n])=>a<n.after&&b>p&&!(a===p&&n.after<=b&&here===n.y+key(f.raw.slice(n.after,b)))))continue;
   const w=f.raw.slice(a,b);
   // Context-sensitive readings. Leave names, marked readings and
   // pronunciations explicitly supplied by the author untouched.
   if((w==='足'&&here==='あし')||(w==='度'&&here==='たび')||
      (w==='分'&&/^[ふぷ]ん$/.test(here))||(w==='方'&&here==='かた')||
      (w==='間'&&here==='ま')||(w==='時'&&here==='じ'&&/[0-9０-９一二三四五六七八九十]/u.test(f.raw[a-1]))||
      (w==='空'&&here==='そら'&&f.raw.startsWith('から',b))){
    f.context.set(a,here)
   }
   if(pos==='動詞'||pos==='形容詞'){
    const note=f.notes.get(a);
    // A fresh line can contain a previously unseen conjugation. Keep the
    // system's reading but let a single mora highlight just its kanji.
    if(/^[一-鿿][ぁ-ゖ]+$/u.test(w)){
     (f.verbEnds??=new Map()).set(a,b);
     if(note?.end===b&&note.after===b&&note.y.endsWith(w.slice(1))){
      f.context.set(a,note.y.slice(0,1-w.length));f.notes.delete(a)
     }
    }
   }
   if(pos==='動詞'||pos==='形容詞'||base!==w||norm!==w)f.lex.push(a,b,id)
  }
 }
 function lemmaHits(f,t,hits){
  if(!t.lemma||!f.lex)return;
  for(let i=0;i<f.lex.length;i+=3){
   if(!t.lemma.has(f.lex[i+2]))continue;
   const a=f.lex[i],b=f.lex[i+1],w=f.raw.slice(a,b);
   if(!t.allowReading){
    // With readings disabled, never bridge hiragana and katakana.
    if(/[ァ-ヺ]/u.test(t.spelling)!==/[ァ-ヺ]/u.test(w))continue;
    if(!/[一-鿿]/u.test(t.spelling)&&/[一-鿿]/u.test(w))continue
   }
   hits.push([a,b])
  }
 }
 const readingLengths=new Map();
 for(const w of Object.keys(readings)){
  if(!readingLengths.has(w[0]))readingLengths.set(w[0],new Set());
  readingLengths.get(w[0]).add(w.length)
 }
 for(const [ch,lengths] of readingLengths)readingLengths.set(ch,[...lengths].sort((a,b)=>b-a));
 const inflections=__INFLECTIONS__;
 function kana(f){
  if(f.sound)return f.sound;
  const out=project(),{text,a,b}=f.direct;
  const corrections=inflections.corrections[fieldKey(f.raw)];
  for(let i=0;i<text.length;){
   const note=f.notes.get(a[i]);
   if(note){
    out.add(note.y,a[i],note.end);
    while(i<text.length&&a[i]<note.after)i++;
    continue
   }
   // Keep original token boundaries and give explicit readings priority.
   const corrected=f.context?.get(a[i])||corrections?.[a[i]];
   if(corrected){out.add(corrected,a[i],b[i]);i++;continue}
   let y='',len=1;
   const sizes=readingLengths.get(text[i]);
   if(sizes)for(const n of sizes){
    if(f.context?.size&&a.slice(i+1,i+n).some(pos=>f.context.has(pos)))continue;
    if(corrections&&a.slice(i+1,i+n).some(pos=>corrections[pos]))continue;
    if(i+n>text.length||f.notes.size&&a.slice(i+1,i+n).some(pos=>f.notes.has(pos)))continue;
    const w=text.slice(i,i+n);
    if(Object.hasOwn(readings,w)){y=readings[w];len=n;break}
   }
   if(!y)y=text[i]==='ゝ'&&i?text[i-1]:text[i];
   // Align the readable parts of compounds independently, e.g. 鏡花 + 水月.
   // Use only boundaries whose readings agree with the entire word.
   for(let cut=len-1;cut>0;cut--){
    const left=readings[text.slice(i,i+cut)];
    if(!left||!y.startsWith(left))continue;
    const right=text.slice(i+cut,i+len);
    const suffix=readings[right]||right;
    // Rendaku, e.g. 花 + 火 → はな + び. Do not guess an arbitrary
    // boundary inside a compound whose individual readings do not align.
    if(left+suffix!==y&&left+(suffix[0]+'\u3099').normalize('NFC')+suffix.slice(1)!==y)continue;
    if(left+suffix!==y){
     out.add(left,a[i],b[i+cut-1]);
     out.add(y.slice(left.length),a[i+cut],b[i+len-1]);
     i+=len;len=0;break
    }
    y=left;len=cut;
   }
   if(!len)continue;
   // Keep okurigana separate so a particle or suffix does not highlight an entire verb.
   let tail=0;
   while(tail<len-1&&tail<y.length-1&&text[i+len-1-tail]===y[y.length-1-tail])tail++;
   out.add(y.slice(0,y.length-tail),a[i],b[i+len-tail-1]);
   for(let j=i+len-tail;j<i+len;j++)out.add(text[j],a[j],b[j]);
   i+=len
  }
  return f.sound=out.finish()
 }
 function roman(f,spoken=false,ime=false){
  const full=ime?(spoken?'imePronounced':'ime'):(spoken?'pronounced':'rom');
  const shortName=spoken?'pronouncedShort':'short';
  if(f[full])return f[full];
  const changed=spoken?particleOffsets(f):null;
  const {text,a,b}=kana(f),out=project();
  let last='';
  for(let i=0;i<text.length;){
   let n=1,sy=syllables.get(text.slice(i,i+2));
   if(sy&&i+1<text.length)n=2;
   else if(text[i]==='っ'){
    const next=syllables.get(text[i+1])||'';
    sy=next.startsWith('ch')?'t':next.slice(0,1)
   }else if(text[i]==='ー')sy=/[aeiou]$/.test(last)?last.slice(-1):'';
   else sy=syllables.get(text[i])||text[i];
   // Keep づ distinct from ず and ぢ from じ for keyboard spellings.
   if(ime&&n===1&&(text[i]==='づ'||text[i]==='ぢ'))sy=text[i]==='づ'?'du':'di';
   if(spoken&&spokenParticles[text[i]]&&changed.has(a[i]))sy=spokenParticles[text[i]];
   out.add(sy,a[i],b[i+n-1]);last=sy;i+=n
  }
  const short=project(),r=f[full]=out.finish();
  r.text=romanKey(latin(r.text).replace(/[’'‐‑-]/gu,' '));
  if(ime)return r;
  for(let i=0;i<r.text.length;){
   const n=/^(ou|oo|uu|aa|ii|ee)$/.test(r.text.slice(i,i+2))?2:1;
   short.add(r.text[i],r.a[i],r.b[i+n-1]);i+=n
  }
  f[shortName]=short.finish();
  return r
 }
 // Search kana aliases by their romanized forms too.
 for(const [raw,targets] of [...maps.sounds]){
  if(!/^[ぁ-ゖー]+$/u.test(raw))continue;
  const r=roman(field(raw)).text;
  for(const k of [r,compact(r)])maps.sounds.set(k,new Set([...(maps.sounds.get(k)||[]),...targets]))
 }
 // Test word edges against the original spelling, before spaces and case were folded.
 const latinLetter=/[\p{Script=Latin}\p{N}\p{M}_]/u;
 function wholeLatin(raw,l,r,allowSpaces){
  if(l&&latinLetter.test(raw[l-1])&&latinLetter.test(raw[l]))return false;
  if(r<raw.length&&latinLetter.test(raw[r-1])&&latinLetter.test(raw[r]))return false;
  return allowSpaces||!/[\p{Script=Latin}\d]\s+[\p{Script=Latin}\d]/u.test(raw.slice(l,r))
 }
 const tokenizer=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ja',{granularity:'word'}):null;
 // Segmentation of names and katakana compounds varies between browser dictionaries.
 // Record the intended splits for compounds in this catalogue.
 const compounds=new Map();
 for(const pattern of [
  '夜|桜','桜|花','桜|色','朝|焼け','青|空','夜|空','星|空','愛|鍵','夢|見','夢|見る','鏡花|水月','明鏡|止水','夢|花火','林檎|花火','恋|花火','桜|日和','輪廻|転生','携帯|恋話',
  'デタラメ|ゲーム','デス|ゲーム','ロマンシング|ゲーム','ゲーム|オーバー','ゲーム|スタート','フリー|ゲーム',
  'ロール|プレイング|ゲーム','ラブ|ソング','ラブ|ゲーム','ジグソー|パズル','クロスワード|パズル',
  'ジングル|ベル','クリス|ナイト|パレード','パーティー|ナイト','ナイト|クローラー','ナイティ|ナイト',
  'ブラッド|スター','ハロー|ディストピア','メリー|バッド|エンド','ハロー|アフター|ダーク',
  'タイム|マシン','アイス|クリーム','ハッピー|エンド','マスター|ピース','ハート|マーク','ハンド|ベル',
  'チョコレート','チョコレイト','スタート','モンスター','トリックスター','ニュース|キャスター'
 ]){
  const parts=pattern.split('|');compounds.set(parts.join(''),parts)
 }
 function fieldKey(raw){
  let stamp=2166136261;
  for(let i=0;i<raw.length;i++)stamp=Math.imul(stamp^raw.charCodeAt(i),16777619);
  return raw.length+'-'+(stamp>>>0)
 }
 function cachedTokens(raw){return savedEdges[fieldKey(raw)]}
 function cachedEdges(raw){
  const data=cachedTokens(raw);
  return data?atob(data[0]):null
 }
 function particleOffsets(f){
  if(f.particles)return f.particles;
  const data=cachedTokens(f.raw);
  if(data)return f.particles=new Set(data[1]);
  // Imported text has no part-of-speech tags. Only consider standalone kana.
  const edges=wordEdges(f),found=new Set();
  for(const m of f.raw.matchAll(/[のにはへをともがでやか]/gu)){
   if(edges[m.index]&&edges[m.index+1])found.add(m.index)
  }
  return f.particles=found
 }
 function wordEdges(f){
  if(f.edges)return f.edges;
  const raw=f.raw,edges=new Uint8Array(raw.length+1);
  edges[0]=edges[raw.length]=1;
  const bits=cachedEdges(raw);
  if(bits){
   for(let i=1;i<raw.length;i++)edges[i]=(bits.charCodeAt(i>>3)>>(i&7))&1
  }else if(tokenizer){
   for(const entry of tokenizer.segment(raw))edges[entry.index]=1
  }else{
   for(const m of raw.matchAll(/[一-鿿々]+|[ぁ-ゖー]+|[ァ-ヺーｦ-ﾟ]+|[\p{Script=Latin}\d]+|./gu)){
    edges[m.index]=edges[m.index+m[0].length]=1
   }
  }
  for(const m of raw.matchAll(/[ァ-ヺー]+|[一-鿿々]+/gu)){
   const pieces=compounds.get(m[0]);
   if(!pieces)continue;
   let pos=m.index;
   edges.fill(0,pos+1,pos+m[0].length);edges[pos]=1;
   for(const piece of pieces)edges[pos+=piece.length]=1
  }
  // Protect proper names that morphological dictionaries split into particles.
  for(const m of raw.matchAll(/そらまふうらさか|そらまふ|そらる|まふまふ|うらたぬき|すーぱー|ぬこ(?!と)/gu)){
   const end=m.index+m[0].length;
   edges.fill(0,m.index+1,end);edges[m.index]=edges[end]=1
  }
  for(const [start,note] of f.notes){
   edges.fill(0,start+1,note.end);edges[start]=edges[note.end]=edges[note.after]=1
  }
  return f.edges=edges
 }
 function wholeJapanese(f,l,r,short=false){
  const edges=wordEdges(f);
  if(!edges[l]||!edges[r])return false;
  if(short&&edges.indexOf(1,l+1)<r)return false;
  return !/\s/u.test(f.raw.slice(l,r))
 }
 // Supplement the existing word edges only when the indexed reading
 // precisely spans a verb/adjective stem. Never split a kanji compound.
 const inflectedForms=new Set(inflections.forms);
 function readingBoundary(f,l,r,short,mora,type){
  if(wholeJapanese(f,l,r,short))return true;
  if(!short||(type!=='lyrics'&&type!=='title')||!/[一-鿿]/u.test(f.raw[l]))return false;
  const edges=wordEdges(f);
  if(!edges[l])return false;
  const end=edges.indexOf(1,l+1);
  // Allow the kanji in 死ぬ, or a stem with one complete inflection.
  const stemOnly=mora&&r===l+1&&end>r;
  const ending=end>l&&r>end&&edges[r]&&/^(?:た|て|だ|で|ない|ず|ぬ)$/u.test(f.raw.slice(end,r));
  if(!stemOnly&&!ending)return false;
  const stem=f.raw.slice(l,end);
  if(!/^[一-鿿][ぁ-ゖ]*$/u.test(stem))return false;
  if(f.verbEnds?.get(l)===end||inflectedForms.has(stem))return true;
  // E.g. 終わり may be a noun or a verb depending on the sentence.
  f.inflectedAt??=new Set(inflections.context[fieldKey(f.raw)]);
  return f.inflectedAt.has(l)
 }
 function loanword(f,l,r){
  return /^[ァ-ヺー]+$/u.test(f.raw.slice(l,r).normalize('NFKC'))&&wholeJapanese(f,l,r)
 }
 function collect(track,w,output,phonetic=false,accept=null){
  if(!w)return;
  const {text,a,b}=track;
  function add(i,end){
   if(phonetic&&((i&&a[i]===a[i-1])||b[end-1]===b[end]))return false;
   if(accept&&!accept(a[i],b[end-1]))return false;
   output.push([a[i],b[end-1]]);return true
  }
  for(let pos=text.indexOf(w);pos>=0;)pos=text.indexOf(w,pos+(add(pos,pos+w.length)?w.length:1))
 }
 // Kanji and punctuation typed by the reader are literal anchors. Join the
 // adjacent kana readings by their source positions, never by sound alone.
 function mixedKana(f,t,output){
  const direct=cross?f.folded:f.direct;
  for(const part of t.parts)if(!part.sound&&!direct.text.includes(part.word))return;
  let ends=null;
  for(const {word,sound} of t.parts){
   const {text,a,b}=sound?kana(f):direct,next=new Map();
   for(let i=text.indexOf(word);i>=0;i=text.indexOf(word,i+1)){
    const end=i+word.length;
    if(ends&&!ends.has(a[i]))continue;
    if(sound&&((i&&a[i-1]===a[i])||b[end-1]===b[end]))continue;
    next.set(b[end-1],ends?ends.get(a[i]):a[i])
   }
   if(!next.size)return;
   ends=next
  }
  for(const [r,l] of ends)if(!/\s/u.test(f.raw.slice(l,r)))output.push([l,r])
 }
 const searchable=new Map();
 const shared=new Map();
 function getField(t){if(!shared.has(t))shared.set(t,field(t));return shared.get(t)}
 // Extra title readings are confined to known compounds. Keep both the
 // voiced suffix (朧 + づき) and its independent form (朧 + つき).
 // Checking the indexed reading prevents overriding a different reading
 // supplied for the same spelling in another title.
 const titleSplits=[
  ['朧','月','おぼろ','つき'],['夜','桜','よ','さくら'],
  ['青','空','あお','そら'],['夜','空','よ','そら'],['夏','空','なつ','そら'],
  ['飛行機','雲','ひこうき','くも'],['桜','日和','さくら','ひより'],
  ['折り','紙','おり','かみ'],['春告','鳥','はるつげ','とり']
 ];
 function compoundFields(f){
  const variants=[];
  for(const [left,right,prefix,suffix] of titleSplits){
   const word=left+right;
   for(let start=f.raw.indexOf(word);start!==-1;start=f.raw.indexOf(word,start+word.length)){
    const mid=start+left.length,end=mid+right.length;
    const voiced=(suffix[0]+'\u3099').normalize('NFC')+suffix.slice(1);
    const {text,a,b}=kana(f),lo=a.indexOf(start),hi=b.lastIndexOf(end);
    if(lo<0||hi<lo||text.slice(lo,hi+1)!==prefix+voiced)continue;
    for(const tail of [voiced,suffix]){
     // A separate field keeps token edges and cached projections local
     // to this spelling. Both parts still point into the original title.
     const variant=field(f.raw);
     variant.notes.set(start,{end:mid,after:mid,y:prefix});
     variant.notes.set(mid,{end,after:end,y:tail});
     variants.push(variant)
    }
   }
  }
  return variants
 }
 function buildIndex(){
  shared.clear();searchable.clear();latinNames.clear();latinWords.clear();
  for(const s of items){
   const parts=[];
   const add=(type,str,version)=>{
    if(!str)return;
    const f=type==='lyrics'?field(str,true):getField(str);
    if(type==='title'||type==='lyrics')attachTokens(f);
    parts.push({type,f,version,variants:type==='title'?compoundFields(f):null});
    if(Object.hasOwn(roles,type)){
     for(const name of str.split(/\s*(?:[&/()（）,、]|\swith\s)\s*/iu)){
      if(/^[\p{Script=Latin}][\p{Script=Latin}\d:.\-]*$/u.test(name))latinNames.add(fold(key(name)))
     }
    }
    if(type==='title'||type==='lyrics'){
     for(const word of str.match(/[\p{Script=Latin}]{2,}/gu)||[])latinWords.add(fold(key(word)))
    }
   };
   add('title',s.title);add('title',s.alias);
   for(const k of Object.keys(roles))for(const txt of new Set([s,...s.versions||[]].map(person=>person[k])))add(k,txt);
   add('release',s.release);
   for(const tag of songTags(s)){
    add(albums.has(tag)?'release':'tag',tag);
    if(!albums.has(tag)&&Object.hasOwn(strings,tag))for(const label of strings[tag])add('translatedTag',label)
   }
   s.files.forEach((f,i)=>add('lyrics',bodyOf(f.text),i));
   searchable.set(s.id,parts)
  }
 }
 let terms=[],cross=true,signature='';
 const results=new Map();
 function queryParts(query,split){
  if(!split){
   const single=query.match(/^(?:"([^"]*)"|“([^”]*)”|「([^」]*)」)$/u);
   return [single?(single[1]??single[2]??single[3]):query]
  }
  const tokens=Array.from(query.matchAll(/"([^"]*)"|“([^”]*)”|「([^」]*)」|[^\s"“「]+|["“「]/gu));
  const parts=[];
  for(let i=0;i<tokens.length;i++){
   const [token,straight,curly,corner]=tokens[i];
   let part=straight??curly??corner??token;
   // Only join adjacent unquoted words in an exact dictionary phrase.
   if(cross&&/^[a-z]/i.test(token)){
    let candidate=token,end=i;
    for(let j=i+1;j<tokens.length&&j<i+longest;j++){
     const next=tokens[j][0];
     if(!/^[a-z]/i.test(next))break;
     candidate+=' '+next;
     if(english.has(englishKey(candidate))){part=candidate;end=j}
    }
    i=end
   }
   parts.push(part)
  }
  return parts
 }
 function prepare(raw,opts){
  results.clear();terms=[];cross=opts.cross;
  const useReading=opts.reading??opts.kana??true;
  // Split before transliteration. Each spelling gets the same search it would
  // have on its own, even when two different spellings share a kana key.
  const seen=new Set();
  const query=raw.normalize('NFKC').trim();
  for(const token of queryParts(query,opts.split!==false)){
   const text=token.trim().toLowerCase();
   const gloss=cross&&english.get(englishKey(text));
   if(!text||seen.has(text))continue;
   seen.add(text);
   const w=key(text);
   const spelling=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/u.test(text)?text:null;
   const k=fold(w),ascii=/[a-z]/.test(k)&&/^[a-z0-9’'‐‑-]+$/.test(k);
   const soundKey=ascii?fold(expandLong(w)):k;
   const romanInput=ascii?romanKey(soundKey).replace(/nn$/,'n'):'';
   const mora=useReading&&(morae.has(romanInput)||morae.has(hepburn(romanInput)));
   const vowels=/^[aeiou]{2}$/.test(romanInput);
   const phon=mora||vowels||romanInput.length>=3?romanInput:'';
   const precise=mora||vowels||/ou|oo|uu|aa|ii|ee/.test(phon);
   const jp=/^[ぁ-ゖー]+$/u.test(w),hasKana=/[ぁ-ゖー]/u.test(w);
   const strict=hasKana&&!useReading,expand=!strict&&(cross||useReading&&(jp||ascii));
   const literal=strict?text.replace(/\s+/gu,''):null;
   const parts=useReading&&hasKana&&!jp&&!/[a-z]/i.test(k)?
    (cross?k:w).match(/[ぁ-ゖー]+|[^ぁ-ゖー]+/gu).map(word=>({word,sound:/^[ぁ-ゖー]/u.test(word)})):null;
   const katakanaLoan=loanKana.has(w)&&/^[ァ-ヺー]+$/u.test(text);
   const aliases=new Set(),credits=new Set();
   function include(map,set,lookupKey=k){for(const word of map.get(lookupKey)||[])set.add(word)}
   if(cross){include(maps.terms,aliases);include(maps.loans,aliases);include(maps.people,credits)}
   if(useReading){include(maps.sounds,aliases,soundKey);include(maps.nameSounds,credits)}
   const name=latinNames.has(k)||maps.people.has(k)||maps.nameSounds.has(k);
   const loan=ascii&&maps.loans.has(k);
   const canRead=useReading&&phon&&!gloss&&!name&&!loan;
   const spoken=mora||(useReading&&vowels)||canRead&&(!latinWords.has(k)||maps.sounds.has(soundKey));
   const standard=hepburn(phon);
   if(useReading&&greetings.has(standard))aliases.add(greetings.get(standard));
   const phrase=/\s/u.test(text)||spacedNames.has(w);
   const latinPhrase=/^[\p{Script=Latin}\d'’.-]+(?:\s+[\p{Script=Latin}\d'’.-]+)+$/u.test(text)?
    (cross?fold(text):text).replace(/\s+/gu,' '):null;
   const nico=cross&&/^(?:n站|nico|ニコニコ|ニコニコ動画|ニコ動)$/.test(text);
   const skipRomanTag=!useReading&&ascii&&maps.nameSounds.has(k);
   const lemma=opts.lemma&&!phrase&&(spelling||spoken)?lemmaIds(text,useReading,cross,jp,spoken?phon:''):null;
   terms.push({w,k,gloss,lemma,allowReading:useReading,spelling,literal,parts,compoundPhon:canRead&&!spoken?phon:'',phon:spoken?phon:'',standard,precise,jp,mora,expand,katakanaLoan,aliases,credits,name,phrase,latinPhrase,nico,skipRomanTag})
  }
  // Allow separately typed particles in phrases, including e and o.
  if(useReading&&terms.length>1&&terms.some(t=>t.spelling||t.phon?.length>=3)){
   for(const t of terms)if(Object.hasOwn(particles,t.k))t.particle=particles[t.k]
  }
  signature=JSON.stringify([terms.map(t=>[t.w,t.phrase,t.spelling,t.latinPhrase]),cross,useReading,opts.split!==false,!!opts.lemma])
 }
 function offsets(f,t,type){
  const hits=[],raw=f.raw;
  // A generated label like "Soraru solo" is not an original Latin-script credit.
  if(type==='translatedTag'&&t.skipRomanTag)return hits;
  if(type==='release'&&t.nico){
   collect(f.direct,'niconico',hits,false,(l,r)=>wholeLatin(raw,l,r,false));
   return hits
  }
  if(t.literal){
   const track=cross?(f.writtenFolded??={...f.written,text:fold(f.written.text)}):f.written;
   collect(track,cross?fold(t.literal):t.literal,hits,false,(l,r)=>{
    const surface=raw.slice(l,r).normalize('NFKC');
    if(!t.phrase&&/\s/u.test(surface))return false;
    return !/\p{Script=Latin}/u.test(t.k)||wholeLatin(raw,l,r,t.phrase)
   });
   return hits
  }
  // Literal Japanese fragments can start inside a word, but the Latin
  // portion of a mixed query must still respect English word boundaries.
  const accept=/\p{Script=Latin}/u.test(t.k)?(l,r)=>{
   if(!wholeLatin(raw,l,r,t.phrase))return false;
   if(!t.latinPhrase)return true;
   const value=raw.slice(l,r).normalize('NFKC').toLowerCase().replace(/\s+/gu,' ');
   return (cross?fold(value):value)===t.latinPhrase
  }:t.katakanaLoan?(l,r)=>raw.slice(l,r).normalize('NFKC')===t.spelling||loanword(f,l,r):
   t.jp&&!t.phrase?(l,r)=>!/\s/u.test(raw.slice(l,r)):null;
  collect(cross?f.folded:f.direct,cross?t.k:t.w,hits,false,accept);
  if(t.parts)mixedKana(f,t,hits);
  if(type==='title'&&/^\d+$/.test(t.w)&&f.direct.text.replaceAll('・','')===t.w)hits.push([0,raw.length]);
  // Literal matches above are available with either switch off.
  if(!t.expand)return hits;
  function addAlias(word,person=false){
   if(word===t.w)return;
   collect(f.direct,word,hits,false,(l,r)=>{
    if(/\p{Script=Latin}/u.test(word))return wholeLatin(raw,l,r,spacedNames.has(word));
    if(person)return true;
    if(loanKana.has(word)){
     // Folding katakana to hiragana for ordinary searches must not turn
     // a loan such as ナイト into the grammatical sequence ない + と.
     return loanword(f,l,r)
    }
    return wholeJapanese(f,l,r)
   })
  }
  if(type!=='lyrics'&&type!=='title'&&type!=='release'){
   for(const word of t.credits)addAlias(word,true)
  }
  if(t.gloss&&(type==='title'||type==='lyrics')){
   for(const word of t.gloss)if(!t.aliases.has(word))addAlias(word)
  }
  if(t.name)return hits;
  // Preserve the order of Chinese characters in titles such as 神様の遺伝子.
  if(cross&&!hits.length&&type==='title'&&/^[一-鿿]{3,}$/.test(t.k)){
   const stripped=project(),tr=f.folded;
   for(let i=0;i<tr.text.length;i++){
    const c=tr.text[i];
    if(!/[ぁ-ゖー、・]/u.test(c))stripped.add(c,tr.a[i],tr.b[i])
   }
   collect(stripped.finish(),t.k,hits)
  }
  for(const word of t.aliases)addAlias(word);
  if(t.jp&&!t.katakanaLoan)collect(kana(f),t.w,hits,true,(l,r)=>readingBoundary(f,l,r,t.w.length<=3,syllables.has(t.w),type));
  if(t.particle&&raw.includes(t.particle)){
   const positions=particleOffsets(f);
   for(const i of positions)if(raw.startsWith(t.particle,i)&&(t.particle.length===1||positions.has(i+1)))hits.push([i,i+t.particle.length])
  }
  if(t.phon&&/[ぁ-ゖ一-鿿]/u.test(f.direct.text)){
   const spoken=(l,r)=>{
    const surface=raw.slice(l,r);
    if(!/[ぁ-ゖァ-ヺ一-鿿ｦ-ﾟ]/u.test(surface))return false;
    // A small kana or a doubled consonant is not a stand-alone reading.
    if(t.mora&&/^[ぁぃぅぇぉっゃゅょゎゕゖ]$/.test(key(surface)))return false;
    // Some segmenters insert a boundary before a small kana in e.g. きゃ.
    const joined=t.mora&&r-l>1&&syllables.has(key(surface));
    return readingBoundary(f,l,r,!joined&&t.phon.length<=4,t.mora,type)
   };
   const matchRoman=(phon,pronounced)=>{
    const from=hits.length;
    const base=roman(f,pronounced);
    collect(base,phon,hits,true,spoken);
    // The two historical long-o spellings have equal lengths and share offsets.
    if(/oo|ou/.test(phon)){
     base.longO??={text:longO(base.text),a:base.a,b:base.b};
     collect(base.longO,longO(phon),hits,true,spoken)
    }
    if(/d[iu]/.test(phon)&&/[ぢづ]/.test(kana(f).text)){
     collect(roman(f,pronounced,true),phon,hits,true,spoken)
    }
    // Only an unmarked, longer query may fall back to the shortened reading.
    if(!t.precise&&hits.length===from)collect(pronounced?f.pronouncedShort:f.short,compact(phon),hits,true,spoken)
   };
   matchRoman(t.phon,false);
   if(t.standard!==t.phon)matchRoman(t.standard,false);
   if(/wa|e|o/.test(t.standard)&&/[はへを]/u.test(raw)){
    for(const i of particleOffsets(f)){
     if(spokenParticles[raw[i]]&&t.standard.includes(spokenParticles[raw[i]])){matchRoman(t.standard,true);break}
    }
   }
  }
  if(f.notes.size&&(t.jp||t.phon)){
   for(const [start,note] of f.notes){
    const sound=t.jp?note.y:(note.rom??=roman(field(note.y)).text);
    const requested=t.jp?t.w===sound:
     t.phon===sound||longO(t.standard)===longO(sound)||
     (!t.precise&&compact(t.standard)===compact(sound))||
     (/d[iu]/.test(t.standard)&&/[ぢづ]/.test(note.y)&&t.standard===(note.ime??=roman(field(note.y),false,true).text));
    if(requested){hits.push([start,note.end]);continue}
    for(let i=hits.length-1;i>=0;i--){
     const [l,r]=hits[i];
     if(l>=start&&r<=note.end)hits.splice(i,1)
    }
   }
  }
  // Avoid unrelated senses of the few very common one-character glosses.
  if(hits.length&&(t.gloss||/^(月亮|月球|春天|天空|sora|そら|雪花|下雪|星星|星辰|烟花|烟火|焰火|爱情|爱恋|恋爱|猫猫曲|猫|猫咪|猫猫)$/.test(t.k))){
   return hits.filter(([l,r])=>{
    const word=f.raw.slice(l,r),before=f.raw[l-1]||'',after=f.raw.slice(r,r+3);
    if(word==='ぬこ'&&after.startsWith('と'))return false;
    if(word==='月')return !/[0-9０-９一二三四五六七八九十正毎ヶ箇]/.test(before)&&!/^(曜|日|末|初|刊)/.test(after);
    if(word==='春')return !/[青思]/.test(before);
    if(word==='空')return !/[架真虚絵上]/.test(before)&&!/^(っぽ|き|い|け|く|腹|間|白|想|虚|回|事|耳|席|木)/.test(after);
    if(word==='雪')return !after.startsWith('駄');
    if(word==='スター')return !after.startsWith('ト');
    if(word==='愛')return !after.startsWith('想');
    if(word==='はなび')return !after.startsWith('ら');
    return true
   })
  }
  return hits
 }
 function merge(arr){
  const merged=[];
  for(const [l,r] of arr.sort((a,b)=>a[0]-b[0]||b[1]-a[1])){
   const last=merged[merged.length-1];
   if(last&&l<last[1])last[1]=Math.max(last[1],r);
   else merged.push([l,r])
  }
  return merged
 }
 function test(song,scope){
  if(!terms.length)return true;
  const parts=searchable.get(song.id);
  const out={byField:new Map(),lines:[]};
  function matchTerm(t){
   let found=!scope&&matchesNumber(song,t.w);
   for(const {type,f,version,variants} of parts){
    if(scope&&type!==scope)continue;
    const hits=offsets(f,t,type);
    if(type==='lyrics'||type==='title')lemmaHits(f,t,hits);
    if(variants?.length&&!t.literal){
     // Longer English homographs may still be a component of a split title.
     if(t.phon||t.jp||t.parts){
      for(const variant of variants)hits.push(...offsets(variant,t,type))
     }else if(terms.length>1&&t.compoundPhon){
      for(const variant of variants)for(const [start,note] of variant.notes){
       if((note.rom??=roman(field(note.y)).text)===t.compoundPhon)hits.push([start,note.end])
      }
     }
    }
    if(!hits.length)continue;
    found=true;
    if(type==='lyrics')(out.lines[version]??=[]).push(...hits);
    else{
     if(!out.byField.has(f.raw))out.byField.set(f.raw,[]);
     out.byField.get(f.raw).push(...hits)
    }
   }
   return found
  }
  if(!terms.every(matchTerm))return false;
  out.lines=out.lines.map(merge);
  if(!out.lines.length&&!out.byField.has(song.title)&&!out.byField.has(song.artist)){
   if(out.byField.has(song.release)){
    const [a,b]=out.byField.get(song.release)[0],s=song.release;
    const left=s.lastIndexOf(' / ',a),right=s.indexOf(' / ',b);
    out.release=s.slice(left<0?0:left+3,right<0?s.length:right)
   }else out.release=song.tags.find(t=>out.byField.has(t)&&albums.has(t))
  }
  for(const [txt,ranges]of out.byField)out.byField.set(txt,merge(ranges));
  results.set(song.id,out);return true
 }
 function mark(s,song){return markedText(s,results.get(song.id)?.byField.get(s)||[])}
 function markRelease(text){
  if(!terms.length||!results.get(current))return document.createTextNode(text);
  const f=field(text);
  const matches=terms.flatMap(t=>offsets(f,t,'release'));
  return markedText(text,merge(matches))
 }
 return {buildIndex,prepare,test,mark,markRelease,results,get signature(){return signature},get singleTerm(){return terms.length===1?terms[0].w:''}}
}
