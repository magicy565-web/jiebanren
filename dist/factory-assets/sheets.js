
// Compact single-sheet XLSX interchange. No workbook scripts, links or formulas are executed.
const Workbook=(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true})
 const fail=m=>{throw Error(m)}
 function csv(s){
  const line=s.split(/\r?\n/)[0]||'',sep=line.includes('\t')?'\t':line.includes(';')&&!line.includes(',')?';':','
  let q=false,cell='',row=[],rows=[]
  for(let i=0;i<s.length;i++){
   const c=s[i]
   if(c==='"'&&q&&s[i+1]==='"'){cell+='"';i++}
   else if(c==='"'&&(q||!cell))q=!q
   else if(!q&&c===sep){row.push(cell);cell=''}
   else if(!q&&/[\n\r]/.test(c)){if(c==='\r'&&s[i+1]==='\n')i++;rows.push([...row,cell]);row=[];cell=''}
   else cell+=c
   if(row.length>150||rows.length>5001)fail('请分批导入，每批最多 5000 行、150 列。')
  }
  if(q)fail('引号没有闭合，请检查表格。')
  if(row.length||cell)rows.push([...row,cell])
  return rows
 }
 const view=a=>new DataView(a.buffer,a.byteOffset,a.byteLength)
 const table=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i})
 function crc(a){let v=-1;for(const b of a)v=table[(v^b)&255]^(v>>>8);return (v^-1)>>>0}
 async function unzip(a){
  const d=view(a),u=i=>d.getUint16(i,true),l=i=>d.getUint32(i,true)
  let e=a.length-22
  while(e>=0&&l(e)!==0x06054b50)e--
  if(e<0||u(e+10)>1500)fail('无法读取工作簿，请另存为未加密的 .xlsx 文件。')
  let i=l(e+16),left=24*1024*1024
  const entries=new Map()
  for(let n=u(e+10);n--;){
   if(l(i)!==0x02014b50)fail('工作簿目录已损坏。')
   const name=dec.decode(a.slice(i+46,i+46+u(i+28)))
   entries.set(name,{p:l(i+42),method:u(i+10),size:l(i+20),check:l(i+16)})
   i+=46+u(i+28)+u(i+30)+u(i+32)
  }
  return async name=>{
   if(!entries.has(name))return null
   const {p,method,size,check}=entries.get(name),start=p+30+u(p+26)+u(p+28)
   let raw=a.subarray(start,start+size)
   if(method===8){
    const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),blocks=[]
    let total=0
    while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>left){reader.cancel();fail('解压内容过大，请拆分工作表。')}blocks.push(value)}
    raw=new Uint8Array(await new Blob(blocks).arrayBuffer())
   }else if(method!==0)fail('不支持此压缩方式，请另存为 CSV。')
   if((left-=raw.length)<0||crc(raw)!==check)fail('工作表过大或校验失败。')
   return dec.decode(raw)
  }
 }
 const col=i=>i>=26?col(Math.floor(i/26)-1)+String.fromCharCode(65+i%26):String.fromCharCode(65+i)
 async function read(file){
  if(file.size>10*1024*1024)fail('文件超过 10 MB，请分批导入。')
  const a=new Uint8Array(await file.arrayBuffer())
  if(!/\.xlsx$/i.test(file.name)){
   if(!/\.(csv|tsv|txt)$/i.test(file.name))fail('支持 .xlsx、CSV 和制表符文本。请将 .xls 另存为 .xlsx。')
   let str
   try{str=dec.decode(a)}catch{str=new TextDecoder('gb18030').decode(a)}
   return csv(str)
  }
  const get=await unzip(a)
  const xml=async p=>{
   const src=await get(p);if(!src)return null
   if(/<!DOCTYPE|<!ENTITY/i.test(src))fail('工作簿包含不支持的声明。')
   const m=new DOMParser().parseFromString(src,'application/xml')
   if(m.querySelector('parsererror'))fail('无法解析工作表。')
   return m
  }
  const all=(x,n)=>Array.from(x?.getElementsByTagNameNS('*',n)||[])
  const first=all(await xml('xl/workbook.xml'),'sheet')[0],rel=first?.getAttribute('r:id')
  const target=all(await xml('xl/_rels/workbook.xml.rels'),'Relationship').find(x=>x.getAttribute('Id')===rel)?.getAttribute('Target')
  const path=target?(target.startsWith('/')?target.slice(1):'xl/'+target):'xl/worksheets/sheet1.xml'
  const sheet=await xml(path);if(!sheet)fail('第一张表无法读取。')
  const text=x=>all(x,'t').map(t=>t.textContent).join('')
  const shared=all(await xml('xl/sharedStrings.xml'),'si').map(text)
  const rows=[]
  for(const row of all(sheet,'row')){
   const idx=+(row.getAttribute('r')||rows.length+1)-1
   if(!Number.isInteger(idx)||idx<0||idx>5000)fail('请将表格限制在 5001 行以内。')
   const out=[]
   for(const c of all(row,'c')){
    const t=c.getAttribute('t'),ref=c.getAttribute('r')||'',raw=all(c,'v')[0]?.textContent
    if(raw==null&&t!=='inlineStr'&&!all(c,'f').length)continue
    const j=ref?Array.from(ref.replace(/\d/g,'')).reduce((v,r)=>26*v+r.charCodeAt(0)-64,0)-1:out.length
    if(j<0||j>=150)fail('请将工作表限制在 150 列以内。')
    if(t==='e'||all(c,'f').length)fail('请将 '+ref+' 的公式或错误单元格粘贴为值再导入。')
    out[j]=t==='inlineStr'?text(c):t==='s'?shared[+raw]:raw
   }
   rows[idx]=out
  }
  return Array.from(rows,r=>r||[])
 }
 function pack(files){
  const parts=[],dirs=[]
  let off=0,dirSize=0
  const header=n=>{const a=new Uint8Array(n),d=view(a);return {a,s:(i,v)=>d.setUint16(i,v,true),l:(i,v)=>d.setUint32(i,v,true)}}
  for(const [k,v] of Object.entries(files)){
   const name=enc.encode(k),b=enc.encode(v),h=header(30),dir=header(46)
   h.l(0,0x04034b50);h.s(4,20);h.s(12,33);h.l(14,crc(b));h.l(18,b.length);h.l(22,b.length);h.s(26,name.length)
   dir.l(0,0x02014b50);dir.s(4,20);dir.a.set(h.a.subarray(4),6);dir.l(42,off)
   parts.push(h.a,name,b);dirs.push(dir.a,name);off+=30+name.length+b.length;dirSize+=46+name.length
  }
  const end=header(22);end.l(0,0x06054b50);end.s(8,dirs.length/2);end.s(10,dirs.length/2);end.l(12,dirSize);end.l(16,off)
  return new Blob([...parts,...dirs,end.a],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
 }
 const clean=s=>String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 function write(rows,widths=[]){
  const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships',main=ns+'spreadsheetml/2006/main',pkg=ns+'package/2006/relationships'
  const data=rows.map((r,i)=>`<row r="${i+1}" ht="23" customHeight="1">${r.map((v,j)=>`<c r="${col(j)}${i+1}" s="${i?0:1}" ${typeof v==='number'?`t="n"><v>${v}</v>`:`t="inlineStr"><is><t xml:space="preserve">${clean(v)}</t></is>`}</c>`).join('')}</row>`).join('')
  return pack({
   '[Content_Types].xml':`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
   '_rels/.rels':`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
   'xl/workbook.xml':`<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
   'xl/_rels/workbook.xml.rels':`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
   'xl/styles.xml':`<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF194735"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
   'xl/worksheets/sheet1.xml':`<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${Array.from({length:Math.max(...rows.map(r=>r.length))},(_,i)=>`<col min="${i+1}" max="${i+1}" width="${widths[i]||21}" customWidth="1"/>`).join('')}</cols><sheetData>${data}</sheetData></worksheet>`
  })
 }
 return {csv,read,write,unzip}
})()

