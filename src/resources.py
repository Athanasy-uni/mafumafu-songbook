"""Pack the book's original PNG icon entries, version and manifest in Windows COFF resources."""
from pathlib import Path
from struct import pack,unpack_from,pack_into
root=Path(__file__).parent
version=(root/'VERSION').read_text(encoding='utf-8').strip()
major,minor,patch=map(int,version.split('.'))
version_ms=(major<<16)|minor
version_ls=(patch<<16)|1
def pad(b):return b+b'\0'*(-len(b)%4)
def text(t):return (t+'\0').encode('utf-16le')
def item(key,value=b'',children=(),string=True):
 raw=text(value) if isinstance(value,str) else value
 n=len(raw)//2 if string else len(raw)
 data=pad(pack('<HHH',0,n,int(string))+text(key))+raw
 for child in children:data=pad(data)+child
 return pack('<H',len(data))+data[2:]
def info(title):
 fixed=pack('<13I',0xfeef04bd,0x10000,version_ms,version_ls,version_ms,version_ls,0x3f,0,0x40004,1,0,0,0)
 pairs=dict(FileDescription=title,FileVersion=version+'.1',InternalName=title,OriginalFilename=title+'.exe',ProductName='Mafumafu Songbook',ProductVersion=version)
 table=item('041104B0',children=[item(k,v) for k,v in pairs.items()])
 return item('VS_VERSION_INFO',fixed,[item('StringFileInfo',children=[table]),item('VarFileInfo',children=[item('Translation',pack('<HH',1041,1200),string=False)])],False)
manifest=b'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
<trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges><requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security></trustInfo>
<compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1"><application><supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/></application></compatibility>
<application xmlns="urn:schemas-microsoft-com:asm.v3"><windowsSettings><longPathAware xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">true</longPathAware></windowsSettings></application>
</assembly>'''
src=(root/'Book.icns').read_bytes()
i=8;png={}
while i<len(src):
 tag,n=unpack_from('>4sI',src,i)
 if src[i+8:i+12]==b'\x89PNG':
  w,h=unpack_from('>II',src,i+24)
  if w==h and w<=256:png[w]=src[i+8:i+n]
 i+=n
icons={}; group=pack('<HHH',0,1,len(png))
for i,(size,img) in enumerate(sorted(png.items()),1):
 icons[i]={0:img}
 group+=pack('<BBBBHHIH',size%256,size%256,0,0,1,32,len(img),i)
for folder,title in [('launcher','Songbook'),('repair','repair-index')]:
 tree={3:icons,14:{1:{0:group}},16:{1:{1041:info(title)}},24:{1:{0:manifest}}}
 buf=bytearray();payloads=[]
 def emit(group):
  start=len(buf);buf.extend(pack('<IIHHHH',0,0,0,0,0,len(group))+bytes(8*len(group)))
  for index,(k,v) in enumerate(sorted(group.items())):
   where=len(buf)
   if isinstance(v,dict):emit(v);where|=1<<31
   else:payloads.append((where,v));buf.extend(pack('<IIII',0,len(v),0,0))
   pack_into('<II',buf,start+16+8*index,k,where)
 emit(tree)
 rel=b''
 for off,v in payloads:
  pack_into('<I',buf,off,len(buf));buf.extend(pad(v))
  rel+=pack('<IIH',off,0,3)
 header=pack('<HHIIIHH',0x8664,1,0,60+len(buf)+len(rel),1,0,0)
 section=pack('<8sIIIIIIHHI',b'.rsrc',0,0,len(buf),60,60+len(buf),0,len(payloads),0,0x40300040)
 sym=pack('<8sIhHBBI',b'.rsrc',0,1,0,3,0,4)
 (root/folder/'book_windows_amd64.syso').write_bytes(header+section+buf+rel+sym)
