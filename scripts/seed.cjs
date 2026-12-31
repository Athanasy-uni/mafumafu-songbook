// Convert the reference index into line-level boundaries, particles and supplemental readings.
// No song text or user-specific state is copied into the binary.
const fs=require('fs'),path=require('path'),assert=require('assert/strict')
const folder=path.join(__dirname,'../data')
const idx=require(folder+'/search-index.json'),db=require(folder+'/catalog.json')
function body(s){return s.replace(/\r\n?/g,'\n').trim().replace(/^[^\n]{0,150}\n(?:[-ー]{6,}\s*\n|\nBPM=[0-9]{1,3}\n作詞)[\s\S]{0,800}?\n[-ー]{6,}\s*\n/,'')}
function id(t){let x=2166136261;for(let i=0;i<t.length;i++)x=Math.imul(x^t.charCodeAt(i),16777619);return t.length+'-'+(x>>>0)}
const lines={},seen=new Map(),fieldsSeen=new Map()
for(const s of db){
 const fields=[s.title,s.alias,s.release,...s.tags,...[s,...s.versions||[]].flatMap(v=>[v.artist,v.words,v.composer,v.arranger]),...s.files.map(f=>body(f.text))]
 for(const text of fields){
  if(!text)continue
  const key=id(text),[bits,particles]=idx.edges[key],b=Buffer.from(bits,'base64'),notes=Object.entries(idx.supplement[key]||{})
  if(fieldsSeen.has(key))assert.equal(fieldsSeen.get(key),text)
  fieldsSeen.set(key,text)
  assert.equal(b.length,(text.length>>3)+1)
  let at=0
  for(const line of text.split('\n')){
   const size=line.length,k=id(line),data=Buffer.alloc((size>>3)+1)
   for(let i=0;i<=size;i++)if(b[(at+i)>>3]&(1<<((at+i)&7)))data[i>>3]|=1<<(i&7)
   const row=[data.toString('base64'),particles.filter(i=>i>=at&&i<at+size).map(i=>i-at),notes.filter(([i])=>+i>=at&&+i<at+size).map(([i,[end,y]])=>[i-at,end-at,y])]
   if(seen.has(k)){assert.equal(seen.get(k),line);assert.deepEqual(lines[k],row)}
   seen.set(k,line);lines[k]=row;at+=size+1
  }
 }
}
const file=path.join(__dirname,'../src/launcher/lines.json')
assert.deepEqual(Object.keys(idx.edges).sort(),Array.from(fieldsSeen.keys()).sort())
for(const key of Object.keys(idx.supplement))assert(fieldsSeen.has(key))
const corpus=[...fieldsSeen.values()].join('\n')
for(const w of Object.keys(idx.readings))assert(corpus.includes(w),'Unused reading: '+w)
if(process.argv.includes('--write'))fs.writeFileSync(file,JSON.stringify(lines))
else assert.deepEqual(JSON.parse(fs.readFileSync(file)),lines)
console.log(fieldsSeen.size,'fields,',seen.size,'unique lines')
// The morphology cache may reference titles, aliases and included lyrics only.
const morphFields=new Set(),morphLines=new Set(),used=new Set()
for(const song of db)for(const text of [song.title,song.alias,...song.files.map(f=>body(f.text))]){
 if(!text)continue
 const key=id(text)
 morphFields.add(key)
 for(const line of text.split('\n'))if(line)morphLines.add(id(line))
 const data=idx.morph.fields[key]||[]
 assert.equal(data.length%3,0)
 let last=0
 for(let i=0;i<data.length;i+=3){
  const [a,b,n]=data.slice(i,i+3)
  assert(last<=a&&a<b&&b<=text.length&&idx.morph.entries[n]?.length===6)
  last=b;used.add(n)
 }
}
for(const k of Object.keys(idx.morph.fields))assert(morphFields.has(k))
assert.equal(used.size,idx.morph.entries.length)
const seed=require('../src/launcher/morph-seed.json')
assert.deepEqual(Object.keys(seed.lines).sort(),[...morphLines].sort())
for(const k of Object.keys(require('../src/web/inflections.json').context))assert(morphFields.has(k))
for(const k of Object.keys(require('../src/web/inflections.json').corrections))assert(morphFields.has(k))
