"use strict";
// No network access, storage, or extraction to disk. Only read selected entries.
const limit=160*1024*1024;
const decode=bytes=>new TextDecoder().decode(bytes);
function fail(message){throw new Error(message)}
const crcTable=Uint32Array.from({length:256},(_,c)=>{
  for(let n=0;n<8;n++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;
  return c;
});
function crc32(bytes){
  let c=-1;
  for(let i=0;i<bytes.length;i++)c=crcTable[(c^bytes[i])&255]^(c>>>8);
  return (~c)>>>0;
}
async function directory(file){
  const end=await file.slice(Math.max(0,file.size-65557)).arrayBuffer();
  const tail=new DataView(end);
  let p=end.byteLength-22;
  while(p>=0&&(tail.getUint32(p,true)!==0x06054b50||p+22+tail.getUint16(p+20,true)!==end.byteLength))p--;
  if(p<0)fail('This ZIP looks incomplete. Try downloading the original TikTok export again.');
  const n=tail.getUint16(p+10,true),size=tail.getUint32(p+12,true),offset=tail.getUint32(p+16,true);
  if(n===65535||size>16*1024*1024||offset+size>file.size)fail('This ZIP is too large. Choose just the watch history or JSON file inside it.');
  const view=new DataView(await file.slice(offset,offset+size).arrayBuffer());
  const short=i=>view.getUint16(i,true),long=i=>view.getUint32(i,true);
  const files=[];
  for(let i=0,j=0;i<n;i++){
    if(j+46>size||long(j)!==0x02014b50)fail('Couldn’t read this ZIP. Try the original TikTok download.');
    const name=decode(new Uint8Array(view.buffer,j+46,short(j+28))).replace(/\\/g,'/');
    if(!name.includes('__MACOSX')&&!name.split('/').pop().startsWith('.'))
      files.push({name,flags:short(j+8),method:short(j+10),crc:long(j+16),compressed:long(j+20),length:long(j+24),start:long(j+42)});
    j+=46+short(j+28)+short(j+30)+short(j+32);
  }
  return files;
}
async function unpack(file,entry){
  const {flags,method,crc,compressed,length,start}=entry;
  if(flags&1)fail('This ZIP is password protected. Select the extracted JSON instead.');
  if(length>limit||compressed>limit)fail('That data file is over 160 MB. Try a smaller export.');
  const header=new DataView(await file.slice(start,start+30).arrayBuffer());
  if(header.getUint32(0,true)!==0x04034b50)fail('Invalid ZIP entry.');
  const at=start+30+header.getUint16(26,true)+header.getUint16(28,true);
  let stream=file.slice(at,at+compressed).stream();
  if(method===8){
    try{stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))}
    catch{fail('This browser can’t unzip the file. Extract it and choose the JSON file instead.')}
  }else if(method!==0)fail('Unzip this file first and select the JSON inside.');
  const reader=stream.getReader(),out=new Uint8Array(length);
  let pos=0;
  while(true){
    const chunk=await reader.read();if(chunk.done)break;
    if(pos+chunk.value.length>length){await reader.cancel();fail('Invalid ZIP size.')}
    out.set(chunk.value,pos);pos+=chunk.value.length;
  }
  if(pos!==length||crc32(out)!==crc)fail('This ZIP is damaged. Try downloading it again.');
  return decode(out);
}
const clean=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
function pick(obj,...keys){
  if(!obj||typeof obj!=='object')return;
  for(const k of keys)if(Object.hasOwn(obj,k))return obj[k];
  const names=keys.map(clean);
  return obj[Object.keys(obj).find(k=>names.includes(clean(k)))];
}
function fromJSON(text){
  let data;
  try{data=JSON.parse(text)}catch{fail('This JSON file looks incomplete. Try the original TikTok ZIP.')}
  const a=pick(data,'Your Activity','Activity')||data;
  const l=pick(data,'Likes and Favorites','Likes and Favourites')||a;
  const profile=pick(data,'Profile And Settings','Profile');
  const info=pick(profile,'Profile Info','Profile Information');
  const map=pick(info,'ProfileMap')||info;
  const list=(section,...keys)=>{
    const values=Array.isArray(section)?section:pick(section,...keys);
    return Array.isArray(values)?values:undefined;
  };
  return {
    name:pick(map,'displayName','nickname')||pick(map,'userName'),
    watch:list(pick(a,'Watch History','Video Browsing History','Browsing History','Video Viewing History')||a,'VideoList','WatchHistoryList'),
    searches:list(pick(a,'Searches','Search History'),'SearchList','SearchHistoryList'),
    shares:list(pick(a,'Share History'),'ShareHistoryList'),
    reposts:list(pick(a,'Reposts','Repost History'),'RepostList'),
    likes:list(pick(l,'Like List','Likes','Like History')||pick(a,'Like List'),'ItemFavoriteList','LikeList'),
    saves:list(pick(l,'Favorite Videos','Favourite Videos'),'FavoriteVideoList','FavouriteVideoList'),
    comments:list(pick(pick(data,'Comment','Comments'),'Comments')||pick(data,'Comments','Comment'),'CommentsList','CommentList')
  };
}
const fileMap={watchhistory:'watch',videobrowsinghistory:'watch',browsinghistory:'watch',searchhistory:'searches',searches:'searches',sharehistory:'shares',reposts:'reposts',reposthistory:'reposts',likelist:'likes',favoritevideos:'saves',comments:'comments',comment:'comments',profileinfo:'profile',profileinformation:'profile'};
function parseText(text){
  let current;const list=[];
  for(const line of text.split(/\r?\n/)){
    const field=line.match(/^\s*([^:]{1,50}):\s*(.+)$/);if(!field)continue;
    const key=clean(field[1]);
    if(key==='date'||key==='datetime'||key==='time'){current={Date:field[2].trim()};list.push(current)}
    else if(current&&['link','videolink','searchterm','comment','url'].includes(key))
      current[key==='videolink'||key==='url'?'link':key]=field[2].trim();
  }
  return list;
}
async function readFile(file){
  if(/\.zip$/i.test(file.name)){
    const entries=await directory(file);
    const json=entries.filter(e=>/\.json$/i.test(e.name));
    const match=json.find(e=>/user[_ -]?data[_ -]?tiktok\.json$/i.test(e.name))||(json.length===1&&json[0]);
    if(match)return fromJSON(await unpack(file,match));
    const parts={};let total=0;
    for(const e of entries){
      if(!/\.txt$/i.test(e.name))continue;
      const key=fileMap[clean(e.name.split('/').pop().slice(0,-4))];if(!key||parts[key])continue;
      total+=e.length;if(total>limit)fail('Choose just the watch history file from this ZIP.');
      const text=await unpack(file,e);
      if(key==='profile')parts.name=text.match(/^(?:Display Name|Username|Nickname):[ \t]*(.+)$/im)?.[1];
      else parts[key]=parseText(text);
    }
    return parts;
  }
  if(file.size>limit)fail('That file exceeds 160 MB. Try a smaller export.');
  if(/\.json$/i.test(file.name))return fromJSON(await file.text());
  if(/\.txt$/i.test(file.name)&&fileMap[clean(file.name.slice(0,-4))]==='watch')return {watch:parseText(await file.text())};
  fail('Choose a TikTok ZIP, JSON file, or Watch History.txt.');
}
function stamp(x){
  const s=String(x??'').trim().replace(/ UTC$/i,'Z').replace(/^(\d{4}-\d\d-\d\d) /,'$1T');
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s))return NaN;
  return Date.parse(/(?:Z|[+-]\d\d:?\d\d)$/i.test(s)?s:s+'Z');
}
function day(t){
  const d=new Date(t);
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
}
const tidy=x=>typeof x==='string'?x.trim().replace(/\s+/g,' ').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,''):'';
function analyze(data){
  if(!data.watch?.length)fail('No watch history found. Request a TikTok export that includes your activity and watch history.');
  const times=[],counts=new Map(),daily=new Map(),minutes=new Map(),months=new Map(),hours=Array(24).fill(0);
  let peakId='',peakCount=0,missing=0;
  for(const row of data.watch){
    const t=stamp(row?.Date??row?.date??row?.Time);
    if(!Number.isFinite(t))continue;
    times.push(t);
    const url=row.Link??row.link??row.VideoLink;
    const id=typeof url==='string'&&url.match(/\/(?:video|v|photo)\/(\d{1,25})(?:[/?#.]|$)/)?.[1];
    if(!id){missing++;continue}
    const n=(counts.get(id)||0)+1;counts.set(id,n);
    if(n>peakCount){peakId=id;peakCount=n}
  }
  if(!times.length)fail('No dated views found. Try a fresh JSON export with watch history included.');
  times.sort((a,b)=>a-b);
  let prev,prevDay,streak=0,run=0,seconds=0;
  const add=(map,key,value)=>map.set(key,(map.get(key)||0)+value);
  for(const t of times){
    const d=new Date(t),key=day(t);
    add(daily,key,1);hours[d.getHours()]++;
    add(months,Date.UTC(d.getFullYear(),d.getMonth(),1)/86400000,1);
    if(prevDay!==key){run=prevDay===key-1?run+1:1;streak=Math.max(streak,run)}
    const gap=(t-prev)/1000;
    if(gap>0&&gap<=120){
      seconds+=gap;
      const after=key!==prevDay?(t-new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime())/1000:0;
      add(minutes,prevDay,gap-after);if(after)add(minutes,key,after);
    }
    prev=t;prevDay=key;
  }
  const activity={};
  for(const k of ['likes','saves','reposts','shares','comments','searches']){
    if(!data[k])continue;
    let from=Infinity,to=-Infinity;
    for(const row of data[k]){
      const t=stamp(row?.Date??row?.date);if(!Number.isFinite(t))continue;
      const key=day(t);from=Math.min(from,key);to=Math.max(to,key);
    }
    activity[k]={n:data[k].length,from,to};
  }
  const rank=m=>Array.from(m).sort((a,b)=>b[1]-a[1]);
  function frequent(list,field){
    const m=new Map();
    for(const row of list||[]){
      const term=tidy(row?.[field]??row?.[field.toLowerCase()]).toLowerCase();
      if(!term||term==='n/a'||term==='null')continue;
      add(m,term,1)
    }
    return rank(m).filter(([term,n])=>n>1&&term.length<=50).slice(0,5)
  }
  const begin=day(times[0]),end=day(times.at(-1)),span=end-begin+1;
  return {name:tidy(data.name).slice(0,28),n:times.length,begin,end,span,streak,active:daily.size,hours,
    peak:hours.indexOf(Math.max(...hours)),seconds,biggest:rank(daily)[0],longest:rank(minutes)[0],months:[...months],
    missing,unique:counts.size,peakId,peakCount,activity,queries:frequent(data.searches,'SearchTerm'),comments:frequent(data.comments,'comment'),
    zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'Device local time'};
}
// Fictional data goes through the same calculations as uploaded exports.
function sample(){
  const watch=[],searches=[],comments=[],now=new Date();
  for(let i=0;i<90;i++){
    const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-90+i);
    if(i===8||i===22)continue;
    const n=100+(i*127)%370;
    for(let j=0;j<n;j++){
      const h=[8,11,13,16,17,18,20,21,21,22,23][j%11];
      const DateValue=new Date(d.getFullYear(),d.getMonth(),d.getDate(),h,0,Math.floor(j/11)*21+(j%11)*5);
      watch.push({Date:DateValue.toISOString(),Link:'https://www.tiktokv.com/share/video/'+(j===0?900000000:10000000+i*1000+j)+'/'});
    }
    for(let k=1;k<=5;k++)if(i%(k+1)===0)searches.push({Date:d.toISOString(),SearchTerm:['','sunset photography','matcha','street style','capybaras','concert outfits'][k]});
    if(i%3===0)comments.push({date:d.toISOString(),comment:'wait what 😭'});
  }
  return {name:'Demo',watch,searches,comments,likes:Array(1356),saves:Array(239),shares:Array(104),reposts:Array(355)};
}
if(typeof self!=='undefined')self.onmessage=async event=>{
  try{
    const demo=event.data==='demo';
    const data=demo?sample():await readFile(event.data);
    self.postMessage({result:{...analyze(data),demo}});
  }catch(err){self.postMessage({error:err instanceof Error&&err.constructor===Error?err.message:'Couldn’t read that export. Try the original TikTok ZIP or its JSON file.'})}
};
if(typeof module!=='undefined')module.exports={readFile,analyze,sample};
