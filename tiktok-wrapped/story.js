const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const icon=s=>'<svg class="icon" aria-hidden="true"><use href="#'+s+'"/></svg>';
const fmt=n=>n.toLocaleString('en-US');
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=(n,unit='')=>'<div class="big'+(String(n).length>6||unit&&String(n).length>3?' long':'')+'"><span data-end="'+n+'">'+fmt(n)+'</span>'+(unit?'<small> '+unit+'</small>':'')+'</div>';
const date=(key,mode='short')=>new Date(key*86400000).toLocaleDateString('en-US',{timeZone:'UTC',month:mode==='long'?'long':'short',day:mode==='month'?undefined:'numeric',year:['month','year'].includes(mode)?'numeric':undefined});
const yr=key=>new Date(key*86400000).getUTCFullYear();
const period=(a,b)=>a===b?date(a,'year'):date(a,yr(a)===yr(b)?'short':'year')+' to '+date(b,'year');
const hour=h=>(h%12||12)+(h<12?' AM':' PM');
const duration=s=>s<60?Math.round(s)+' sec':s<3600?Math.round(s/60)+' min':Math.floor(Math.round(s/60)/60)+'h '+Math.round(s/60)%60+'m';
const rows=(data,cl)=>'<div class="'+cl+'">'+data.map(([key,val])=>'<div'+(cl==='list'?' style="--length:'+100*val/data[0][1]+'%"':'')+'><span>'+esc(key)+'</span><b>'+esc(fmt(val))+'</b></div>').join('')+'</div>';
const activityNames={likes:'Likes',comments:'Comments',reposts:'Reposts',shares:'Shares',saves:'Saved videos',searches:'Searches'};
let stats,stories=[],recap=[],lastSlide=0,job=null,year='';
function build(s){
 stats=s;
 const {n,streak,active,span,peak,hours,activity,biggest,longest,seconds,unique,peakCount,peakId,queries,comments}=s;
 const ph=hour(peak),av=fmt(Math.round(n/span*10)/10),range=period(s.begin,s.end);
 year=yr(s.begin)===yr(s.end)?String(yr(s.end)):yr(s.begin)+'–'+String(yr(s.end)).slice(-2);
 $('#year').textContent=year;$('#year').classList.toggle('more',year.length>4);
 $('.made').textContent=s.demo?'Demo recap':s.name?'Made for '+s.name:'Your personal recap';
 const chart='<div class="chart" aria-hidden="true">'+hours.map((v,i)=>'<i style="--h:'+100*v/hours[peak]+'%;--delay:'+i*25+'ms" class="'+(i===peak?'peak':'')+'"></i>').join('')+'</div><div class="axis"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>11 PM</span></div>';
 const dots=streak>=12&&streak<=365?'<div class="dots" style="--cols:'+Math.ceil(Math.sqrt(streak*4))+'" aria-hidden="true">'+Array.from({length:streak},(_,i)=>'<i style="--delay:'+i*5+'ms"></i>').join('')+'</div>':'';
 const names=Object.keys(activityNames).filter(k=>activity[k]);
 const counts=names.map(k=>[activityNames[k],fmt(activity[k].n)]);
 recap=[['Daily average',av],['Longest streak',streak+(streak===1?' day':' days')],['Peak hour',ph],...counts,['Active days',fmt(active)],['Busiest day',date(biggest[0])],['Most in one day',fmt(biggest[1])]].slice(0,6);
 stories=[['Cover']];
 const add=(label,color,art,html)=>stories.push([label,color,art,html]);
 const meta=text=>'<div class="meta">'+esc(text)+'</div>';
 const head=text=>'<h2 class="compact">'+esc(text)+'</h2>';
 const hasLinks=!s.missing&&unique;
 add('Watch history','cyan','coil star','<h2>You clocked</h2>'+num(n)+'<h2>video '+(n===1?'view':'views')+'.</h2>'+(hasLinks?'<p><strong>'+fmt(unique)+' distinct '+(unique===1?'video':'videos')+'</strong> and '+fmt(n-unique)+' repeat '+(n-unique===1?'view':'views')+'.</p>':'')+meta(range));
 if(span>1)add('Longest streak','lime','heart ring',num(streak,streak===1?'day':'days')+dots+head(streak===span?'You didn’t miss a day.':'Your longest run.')+'<p>You watched TikTok on <strong>'+fmt(active)+' of '+fmt(span)+' days</strong>, averaging '+av+' views per calendar day.</p>');
 if(seconds>0){
  const big=seconds>=7200?num(Math.round(seconds/3600),'hours'):'<div class="big metric">'+duration(seconds)+'</div>';
  add('Estimated watch time','pink','heart star','<h2>About</h2>'+big+'<p>That’s roughly <strong>'+duration(seconds/span)+'</strong> per calendar day.</p>'+meta('Estimated from gaps of up to 2 minutes between views'));
  add('Longest day','lime','coil star',head(date(longest[0],'year'))+'<div class="big metric">'+duration(longest[1])+'</div><p>Your highest estimated watch time in a single day.</p>'+meta('Same two-minute cutoff'));
 }
 add('Peak hour','cyan','coil ring',head(ph+' was yours.')+chart+'<p><strong>'+fmt(hours[peak])+(hours[peak]===1?' view':' views')+'</strong> between '+ph+' and '+hour((peak+1)%24)+'.</p>'+meta(s.zone.replaceAll('_',' ')));
 if(span>1)add('Most views in a day','lime','heart star',head(date(biggest[0],'year'))+num(biggest[1],biggest[1]===1?'view':'views')+'<p>You averaged <strong>'+av+' views</strong> a day across your watch history.</p>');
 if(peakCount>1){
  add('On repeat','pink','coil star','<h2>One video.</h2>'+num(peakCount,'views')+'<p>This video appeared the most in your watch history.</p>'+(s.demo?meta('Demo data'):'<a class="primary" href="https://www.tiktokv.com/share/video/'+peakId+'/" target="_blank" rel="noopener noreferrer" id="revisit">'+icon('play')+'Open the TikTok</a>'));
 }
 if(activity.searches?.n)add('Search history','cyan','heart ring',queries.length?head('Back in the search bar.')+'<p>Your most repeated searches out of <strong>'+fmt(activity.searches.n)+'</strong>.</p>'+rows(queries,'list')+meta('Exact phrases · case ignored'):num(activity.searches.n)+'<h2>'+(activity.searches.n===1?'search.':'searches.')+'</h2>');
 if(comments.length&&comments[0][0].length<26){
   const [phrase,times]=comments[0];
   add('Comment section','lime','coil star','<h2>You said</h2><div class="big phrase" style="font-size:min('+(phrase.length>12?'7vw,9dvh':'11vw,14dvh')+')">“'+esc(phrase)+'”</div><h2>'+fmt(times)+' times.</h2><p>Your most repeated text comment.</p>');
 }
 if(counts.length)add('Your activity','pink','heart ring',head('Beyond the scroll.')+rows(counts,'total activity')+'<p class="fine">Totals from your export. See All stats for the dates covered.</p>');
 add('Your highlights','cyan','heart ring',head(s.demo?'Demo Wrapped':'Your '+year+' Wrapped')+'<p><strong>'+fmt(n)+(n===1?' video view':' video views')+'</strong> in '+fmt(active)+' active '+(active===1?'day':'days')+'</p>'+rows(recap,'total')+'<div class="actions"><button class="primary" id="saveCard">'+icon('save')+'Save recap card</button><button class="circle" id="again" aria-label="Replay Wrapped" title="Replay Wrapped">'+icon('repeat')+'</button></div>');
 lastSlide=stories.length-1;
 const watch=[['Total views',fmt(n)],...(hasLinks?[['Unique videos',fmt(unique)],['Repeat views',fmt(n-unique)]]:[]),['Active days',fmt(active)],['Daily average',av],['Longest streak',fmt(streak)+(streak===1?' day':' days')],['Peak hour',ph],['Most views in a day',date(biggest[0],'year')+' · '+fmt(biggest[1])],...(longest?[['Estimated watch time',duration(seconds)],['Longest day (est.)',date(longest[0],'year')+' · '+duration(longest[1])]]:[])];
 const groups=[['Watch history',watch],['Views by month',s.months.map(([k,v])=>[date(k,'month'),fmt(v)])]];
 if(names.length)groups.push(['Other activity',names.map(k=>{const a=activity[k];return [activityNames[k]+(Number.isFinite(a.from)?' · '+period(a.from,a.to):''),fmt(a.n)]})]);
 groups.push(['Views by hour',hours.map((v,h)=>[hour(h),fmt(v)])]);
 $('#data').innerHTML='<p>'+(s.demo?'Fictional demo data. ':'')+range+' · '+esc(s.zone.replaceAll('_',' '))+'. Each dated watch entry counts once, even for quick swipes. Other categories can span different dates.</p>'+groups.map(([h,list])=>'<h3>'+h+'</h3><dl>'+list.map(([key,val])=>'<div><dt>'+esc(key)+'</dt><dd>'+esc(val)+'</dd></div>').join('')+'</dl>').join('')+'<h3>How it works</h3><p>Views use device local time. Timestamps without a zone are treated as UTC. The daily average includes days without views. Video IDs identify repeats. Searches and comments match exact text, ignoring capitalization and extra spaces.</p><h3>Watch time is an estimate</h3><p>TikTok gives timestamps, not durations. We add gaps of up to two minutes between views, splitting at midnight. This can include short breaks and miss long videos or the last view of a session.</p><h3>Privacy</h3><p>Your export is processed on this device. Choose New ZIP or reload to clear your recap. Opening a TikTok takes you to TikTok. The saved card skips your name, comments and searches.</p>';
 nav.replaceChildren();
 stories.forEach(([name],i)=>{const b=document.createElement('button');b.setAttribute('aria-label',name);b.title=name;b.onclick=()=>go(i,playing);nav.append(b)});
 document.body.classList.remove('landing');document.body.classList.toggle('demoMode',s.demo);
 start();
}
function reset(){
 if(job)job.terminate();job=null;stats=null;stories=[];lastSlide=0;recap=[];current=0;
 cancelAnimationFrame(anim);sound=false;setPlay(false);
 document.body.className='cover landing';nav.replaceChildren();slide.replaceChildren();$('#data').replaceChildren();
 $('#card').removeAttribute('src');$('#download').removeAttribute('href');
 $('#year').textContent=new Date().getFullYear();$('#year').classList.remove('more');
 $('.made').textContent='Your year in videos';$('#file').value='';busy(false);$('#status').textContent='';
}
function busy(yes){
 $('#upload').disabled=yes;$('#demo').disabled=yes;
 $('#upload span').textContent=yes?'Making your Wrapped…':'Upload TikTok ZIP';
}
function processFile(file){
 if(!file||job)return;
 busy(true);$('#status').textContent='';
 const done=(message='')=>{job?.terminate();job=null;busy(false);$('#status').textContent=message;$('#file').value=''};
 try{
   job=new Worker('analyze.js');
   job.onmessage=e=>{done(e.data.error);if(e.data.result)build(e.data.result)};
   job.onerror=()=>done('Couldn’t process this file. Try the JSON from inside the ZIP.');
   job.postMessage(file);
 }catch{done('Try opening this site in a current browser to read your file.')}
}
$('#file').onchange=e=>processFile(e.target.files[0]);
$('#upload').onclick=()=>$('#file').click();
$('#demo').onclick=()=>processFile('demo');
$('#help').onclick=()=>openDialog($('#how'));
$('#helpUpload').onclick=()=>{$('#how').close();$('#file').click()};
$('#reset').onclick=reset;
for(const name of ['dragover','dragleave','drop'])document.addEventListener(name,e=>{
 e.preventDefault();
 if(stats||job||$('dialog[open]'))return;
 if(name==='dragleave'&&e.relatedTarget)return;
 document.body.classList.toggle('dragging',name==='dragover');
 if(name==='drop')processFile(e.dataTransfer.files[0]);
});

const nav=$('nav'),slide=$('#slide'),music=$('#music'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let current=0,playing=false,elapsed=0,last=0,sound=false,beforeDialog=false,anim=0;
const controls=$('#toggle'),audioButton=$('#sound');
const pad=n=>String(n).padStart(2,'0');
const length=()=>9000;
function audioSync(){
 const should=sound && !document.hidden && !$('dialog[open]') && (current===0||playing||current===lastSlide);
 if(should){music.play().catch(err=>{if(err.name!=='AbortError'){sound=false;audioSync()}})}else music.pause();
 audioButton.innerHTML=icon(sound?'vol':'mute');
 audioButton.title=sound?'Turn off sound':'Turn on sound';
 audioButton.setAttribute('aria-label',audioButton.title);
}
function setPlay(p){
 playing=p&&current>0&&current<lastSlide;
 controls.innerHTML=icon(playing?'pause':'play');
 controls.title=playing?'Pause story':current===lastSlide?'Replay story':'Play story';
 controls.setAttribute('aria-label',controls.title);
 last=performance.now();audioSync();
}
function go(i,auto=playing){
 if(!stats)return;current=Math.max(0,Math.min(i,lastSlide));elapsed=0;
 const [title,accent,objects,html]=stories[current];
 document.body.classList.toggle('cover',!current);
 document.body.style.setProperty('--accent','var(--'+(accent||'cyan')+')');
 $$('.shape').forEach(el=>el.classList.toggle('show',!!objects?.split(' ').some(n=>el.classList.contains(n))));
 slide.innerHTML=current?'<article><div class="label">'+title+'</div>'+html+'</article>':'';
 $('#counter').innerHTML=pad(current+1)+' <span>/ '+pad(stories.length)+'</span>';
 [...nav.children].forEach((b,k)=>{b.setAttribute('aria-current',String(k===current));b.style.setProperty('--progress',k<current||k===current&&(!current||current===lastSlide)?1:k===current?.045:0)});
 $('#next').disabled=current===lastSlide;
 $('#next').style.opacity=current===lastSlide?.32:1;
 setPlay(auto);
 cancelAnimationFrame(anim);
 const el=$('[data-end]');
 if(el&&!reduced){
  const t0=performance.now();
  function count(t){let f=Math.min(1,Math.max(0,(t-t0)/990));el.textContent=Math.round(+el.dataset.end*(1-(1-f)**4)).toLocaleString('en-US');if(f<1)anim=requestAnimationFrame(count)}
  anim=requestAnimationFrame(count)
 }
 if($('#revisit'))$('#revisit').onclick=()=>setPlay(false);
 if($('#again'))$('#again').onclick=start;
 if($('#saveCard'))$('#saveCard').onclick=makeCard;
}
function tick(t){
 if(stats&&playing&&!document.hidden&&!$('dialog[open]')){
 elapsed+=Math.max(0,t-last);
 nav.children[current].style.setProperty('--progress',Math.max(.045,Math.min(1,elapsed/length())));
 if(elapsed>=length())go(current+1,true);
 }
 last=t;requestAnimationFrame(tick);
}
function start(){music.currentTime=0;go(1,true)}
function toggle(){if(!current||current===lastSlide)start();else setPlay(!playing)}
$('#start').onclick=start;$('#home').onclick=()=>go(0,false);$('#prev').onclick=()=>go(current-1);$('#next').onclick=()=>go(current+1);controls.onclick=toggle;
audioButton.onclick=()=>{sound=!sound;if(sound&&current>0&&current<lastSlide&&!playing)setPlay(true);else audioSync()};
function openDialog(d){beforeDialog=playing;d.showModal();setPlay(false)}
$('#all').onclick=()=>openDialog($('#details'));
$$('dialog').forEach(d=>{
 d.querySelector('.exit').onclick=()=>d.close();
 d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}};
 d.onclose=()=>setPlay(beforeDialog)
});
document.addEventListener('visibilitychange',()=>{last=performance.now();audioSync()});
document.addEventListener('keydown',e=>{
 if(!stats||$('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='ArrowRight')go(current+1);else if(e.key==='ArrowLeft')go(current-1);else if(e.code==='Space'&&!e.target.closest('button,a'))toggle();else if(e.key==='Escape')go(0,false);else return;e.preventDefault()
});
let x0,y0,swiped=false;
const main=$('main');
main.ontouchstart=e=>{swiped=false;x0=e.touches[0].clientX;y0=e.touches[0].clientY};
main.ontouchend=e=>{
 if(e.target.closest('button,a')||e.touches.length)return;
 let dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;
 if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)){swiped=true;go(current+(dx<0?1:-1));setTimeout(()=>swiped=false,400)}
};
main.onclick=e=>{if(!current||swiped||e.target.closest('button,a'))return;let part=e.clientX/innerWidth;if(part<.3)go(current-1);else if(part>.7)go(current+1);else if(current!==lastSlide)toggle()};
const sheet=new Image();sheet.src='objects.webp';
async function makeCard(){
 await Promise.all([document.fonts.ready,sheet.decode()]);
 if(!stats)return;const c=document.createElement('canvas');c.width=1080;c.height=1920;
 const ctx=c.getContext('2d');
 ctx.fillStyle='#09090a';ctx.fillRect(0,0,1080,1920);
 function stamp(x,y,n,k){ctx.globalCompositeOperation='screen';let s=sheet.width/2;ctx.drawImage(sheet,(k%2)*s,Math.floor(k/2)*s,s,s,x,y,n,n);ctx.globalCompositeOperation='source-over'}
 stamp(-165,-90,500,0);stamp(760,30,300,1);stamp(-90,1580,400,2);stamp(760,1580,470,3);
 function line(txt,y,size,color='#fff',x=540,align='center',font='Display'){
 ctx.textAlign=align;ctx.fillStyle=color;ctx.font='700 '+size+'px '+font;ctx.letterSpacing=font==='Display'?'-4px':'0px';ctx.fillText(txt,x,y,x===310||x===770?390:y===1720?545:965)
 }
 line(stats.demo?'DEMO RECAP':'MY YEAR IN VIDEOS',224,36,'#19f5ee',540,'center','DM');
 ctx.save();ctx.translate(540,465);ctx.rotate(-.09);
 line('TikTok',0,174,'#fff',0);line('Wrapped',168,186,'#ff2859',0);ctx.restore();
 line(year,765,66,'#cbff16');line(fmt(stats.n),990,235);line(stats.n===1?'VIDEO VIEW':'VIDEO VIEWS',1100,42,'#19f5ee',540,'center','DM');
 recap.forEach(([key,val],i)=>{let x=i%2?770:310,y=1250+Math.floor(i/2)*137;line(val,y,68,'#fff',x);line(key,y+48,34,'#cbff16',x,'center','DM')});
 line(period(stats.begin,stats.end),1720,36,'#fff',540,'center','DM');line('Watch history',1770,28,'#ddd',540,'center','DM');
 $('#card').src=$('#download').href=c.toDataURL('image/png');openDialog($('#poster'));
}
reset();requestAnimationFrame(tick);
