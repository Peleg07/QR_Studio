import { inflateSync } from 'fflate';

export const allowedTypes = {
  'image/jpeg': {extension:'jpg',assetType:'image'},
  'image/png': {extension:'png',assetType:'image'},
  'image/webp': {extension:'webp',assetType:'image'},
  'application/pdf': {extension:'pdf',assetType:'document'},
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {extension:'docx',assetType:'document'},
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {extension:'xlsx',assetType:'document'},
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': {extension:'pptx',assetType:'document'},
} as const;
export type AllowedMime = keyof typeof allowedTypes;
export function isAllowedMime(value:string):value is AllowedMime { return Object.hasOwn(allowedTypes,value); }
export function cleanFilename(value:string):string {
  const cleaned=value.replace(/[\\/\x00-\x1f\x7f<>:"|?*]/g,'_').trim().slice(0,200);
  if (!cleaned || cleaned==='.' || cleaned==='..') throw new Error('Invalid filename');
  return cleaned;
}

function has(bytes:Uint8Array,offset:number,signature:number[]):boolean { return signature.every((byte,index)=>bytes[offset+index]===byte); }
function crc32(bytes:Uint8Array):number {
  let crc=0xffffffff;
  for(const byte of bytes) {crc^=byte;for(let bit=0;bit<8;bit++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
}
function validatePng(bytes:Uint8Array):void {
  if(!has(bytes,0,[137,80,78,71,13,10,26,10])) throw new Error('Invalid PNG signature');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let cursor=8,hasData=false,hasEnd=false;
  while(cursor+12<=bytes.length) {
    const length=view.getUint32(cursor),type=String.fromCharCode(...bytes.subarray(cursor+4,cursor+8));
    if(length>bytes.length-cursor-12) throw new Error('Truncated PNG chunk');
    if(cursor===8) {
      const width=view.getUint32(cursor+8),height=view.getUint32(cursor+12);
      if(type!=='IHDR' || length!==13 || width===0 || height===0 || width>10000 || height>10000 || width*height>50_000_000) throw new Error('Invalid PNG header');
    }
    if(crc32(bytes.subarray(cursor+4,cursor+8+length))!==view.getUint32(cursor+8+length)) throw new Error('Invalid PNG checksum');
    if(type==='IDAT' && length>0) hasData=true;
    cursor+=12+length;
    if(type==='IEND') {if(length!==0 || cursor!==bytes.length) throw new Error('Invalid PNG ending');hasEnd=true;break;}
  }
  if(!hasData || !hasEnd) throw new Error('Incomplete PNG image');
}
function validateJpeg(bytes:Uint8Array):void {
  if(bytes.length<64 || !has(bytes,0,[0xff,0xd8]) || !has(bytes,bytes.length-2,[0xff,0xd9])) throw new Error('Invalid JPEG signature');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let cursor=2,hasFrame=false,hasScan=false;
  while(cursor+4<bytes.length) {
    if(bytes[cursor++]!==0xff) throw new Error('Invalid JPEG segment');
    while(bytes[cursor]===0xff) cursor++;
    const marker=bytes[cursor++];
    if(marker===0xda) {hasScan=true;break;}
    if(marker===0xd9 || marker===0x00) throw new Error('Invalid JPEG segment');
    const length=view.getUint16(cursor);if(length<2 || cursor+length>bytes.length-2) throw new Error('Truncated JPEG segment');
    if((marker>=0xc0 && marker<=0xcf) && ![0xc4,0xc8,0xcc].includes(marker)) hasFrame=true;
    cursor+=length;
  }
  if(!hasFrame || !hasScan) throw new Error('Incomplete JPEG image');
}
function validateWebp(bytes:Uint8Array):void {
  if(bytes.length<28 || !has(bytes,0,[82,73,70,70]) || !has(bytes,8,[87,69,66,80])) throw new Error('Invalid WEBP signature');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint32(4,true)+8!==bytes.length) throw new Error('Invalid WEBP size');
  const type=String.fromCharCode(...bytes.subarray(12,16));
  if(!['VP8 ','VP8L','VP8X'].includes(type) || view.getUint32(16,true)>bytes.length-20) throw new Error('Invalid WEBP image');
}
function validatePdf(bytes:Uint8Array):void {
  if(bytes.length<100 || !has(bytes,0,[37,80,68,70,45])) throw new Error('Invalid PDF signature');
  const tail=new TextDecoder('latin1').decode(bytes.subarray(Math.max(0,bytes.length-2048)));
  const match=/startxref\s+(\d+)\s+%%EOF\s*$/.exec(tail);
  if(!match || Number(match[1])>=bytes.length || !tail.includes('/Root')) throw new Error('Incomplete PDF document');
}
function zipNames(bytes:Uint8Array,required:string):Set<string> {
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let end=-1;
  for(let offset=bytes.length-22;offset>=Math.max(0,bytes.length-65557);offset--) if(has(bytes,offset,[0x50,0x4b,0x05,0x06])) {end=offset;break;}
  if(end<0) throw new Error('Invalid Office archive');
  const entries=view.getUint16(end+10,true),size=view.getUint32(end+12,true),start=view.getUint32(end+16,true);
  if(view.getUint16(end+4,true)!==0 || view.getUint16(end+6,true)!==0 || view.getUint16(end+8,true)!==entries ||
    entries<3 || entries>1000 || start+size!==end || end+22+view.getUint16(end+20,true)!==bytes.length) throw new Error('Invalid Office archive');
  const names=new Set<string>(); const localRanges:[number,number][]=[];let cursor=start,total=0;
  for(let index=0;index<entries;index++) {
    if(!has(bytes,cursor,[0x50,0x4b,0x01,0x02]) || cursor+46>bytes.length) throw new Error('Invalid Office entry');
    const flags=view.getUint16(cursor+8,true),method=view.getUint16(cursor+10,true),uncompressed=view.getUint32(cursor+24,true),expectedCrc=view.getUint32(cursor+16,true);
    const compressed=view.getUint32(cursor+20,true),localOffset=view.getUint32(cursor+42,true);
    const nameLength=view.getUint16(cursor+28,true),extraLength=view.getUint16(cursor+30,true),commentLength=view.getUint16(cursor+32,true);
    if((flags&1)!==0 || ![0,8].includes(method) || nameLength===0 || uncompressed>100_000_000) throw new Error('Unsafe Office entry');
    total+=uncompressed; if(total>200_000_000) throw new Error('Office archive too large');
    const name=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(cursor+46,cursor+46+nameLength));
    if(name.startsWith('/') || name.includes('\\') || name.split('/').includes('..') || names.has(name)) throw new Error('Unsafe Office path');
    if(localOffset+30>start || !has(bytes,localOffset,[0x50,0x4b,0x03,0x04])) throw new Error('Missing Office entry data');
    const localNameLength=view.getUint16(localOffset+26,true),localExtraLength=view.getUint16(localOffset+28,true);
    if(localNameLength!==nameLength || view.getUint16(localOffset+6,true)!==flags || view.getUint16(localOffset+8,true)!==method) throw new Error('Mismatched Office entry');
    const dataStart=localOffset+30+localNameLength+localExtraLength;
    if(dataStart+compressed>start) throw new Error('Truncated Office entry');
    const localName=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(localOffset+30,localOffset+30+localNameLength));
    if(localName!==name) throw new Error('Mismatched Office entry');
    localRanges.push([localOffset,dataStart+compressed]);
    if(['[Content_Types].xml','_rels/.rels',required].includes(name)) {
      if(uncompressed===0 || uncompressed>10_000_000) throw new Error('Invalid Office XML part');
      const compressedBytes=bytes.subarray(dataStart,dataStart+compressed);
      const content=method===0 ? compressedBytes : inflateSync(compressedBytes,{out:new Uint8Array(uncompressed)});
      if(content.length!==uncompressed) throw new Error('Invalid Office XML size');
      if(crc32(content)!==expectedCrc) throw new Error('Invalid Office XML checksum');
      const xml=new TextDecoder('utf-8',{fatal:true}).decode(content);
      const root=name==='[Content_Types].xml'?'Types':name==='_rels/.rels'?'Relationships':name.split('/')[1].split('.')[0];
      if(!new RegExp(`<(?:(?:[A-Za-z][\\w.-]*):)?${root}\\b`).test(xml)) throw new Error('Invalid Office XML part');
    }
    names.add(name);cursor+=46+nameLength+extraLength+commentLength;
    if(cursor>start+size) throw new Error('Invalid Office archive');
  }
  if(cursor!==end) throw new Error('Invalid Office archive');
  localRanges.sort((a,b)=>a[0]-b[0]);
  if(localRanges[0][0]!==0 || localRanges.some((range,index)=>index>0 && range[0]<localRanges[index-1][1])) throw new Error('Overlapping Office entries');
  return names;
}

export function validateUploadedBytes(bytes:Uint8Array,mime:AllowedMime):void {
  if(bytes.length===0 || bytes.length>10*1024*1024) throw new Error('Invalid file size');
  if(mime==='image/jpeg') {validateJpeg(bytes);return;}
  if(mime==='image/png') {validatePng(bytes);return;}
  if(mime==='image/webp') {validateWebp(bytes);return;}
  if(mime==='application/pdf') {validatePdf(bytes);return;}
  if(!has(bytes,0,[0x50,0x4b,0x03,0x04])) throw new Error('Invalid Office archive');
  const required= mime.endsWith('wordprocessingml.document') ? 'word/document.xml' : mime.endsWith('spreadsheetml.sheet') ? 'xl/workbook.xml' : 'ppt/presentation.xml';
  const names=zipNames(bytes,required);
  if([...names].some(name=>/vbaproject\.bin$|activex\/|oleobjects\//i.test(name))) throw new Error('Active Office content is not allowed');
  if(!names.has('[Content_Types].xml') || !names.has('_rels/.rels') || !names.has(required)) throw new Error('Invalid Office document structure');
}
