(() => {
'use strict';
const $=id=>document.getElementById(id);
let hallId='regular', profile='balanced', data=null, selected=null, pinned=null, overview=false, yaw=0,pitch=0,loadSequence=0, detailSequence=0, loading=false;
const studioDescriptions={regular:'Regular · kursi kain merah, layar 12 m',intimate:'Satin-inspired · bantalan kulit premium, layar 8,8 m',grand:'Starium-inspired · auditorium besar, layar 17 m'};
const profileHints={balanced:'Layar terlihat cukup besar, dengan sudut pandang yang seimbang.',immersive:'Layar lebih memenuhi pandangan, untuk pengalaman yang lebih imersif.',relaxed:'Layar terlihat lebih kecil, untuk gaya menonton yang santai.'};
const scrollBehavior=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
const allTabs=document.querySelectorAll('[data-tab]');
const fmt=(number,unit='')=>Number(number).toFixed(1).replace('.',',')+unit;
const safeLabel=s=>s.replaceAll('_',' ');
const notify=(message)=>{$('error').hidden=!message;$('error').textContent=message||''};
function updateMapOverflow(){const el=$('seatmap');el.classList.toggle('is-scrollable',el.scrollWidth>el.clientWidth+2)}
function scrollSeatIntoMap(){const el=$('seatmap'),btn=el.querySelector('.selected');if(!btn)return;let delta=btn.getBoundingClientRect().left+btn.offsetWidth/2-el.getBoundingClientRect().left-el.clientWidth/2;if(el.scrollWidth>el.clientWidth+2)el.scrollLeft+=delta;}
function setProfileUI(){document.querySelectorAll('[data-profile]').forEach(b=>{const active=b.dataset.profile===profile;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});$('profileHint').textContent=profileHints[profile];$('hall').value=hallId;}
function setLoading(isLoading){loading=isLoading;$('workspace').classList.toggle('loading',isLoading);$('workspace').setAttribute('aria-busy',String(isLoading));$('hall').disabled=isLoading;document.querySelectorAll('[data-profile],.seat-btn,.recommendation,#bestBtn,#pinCompare,#exportBtn').forEach(el=>el.disabled=isLoading);}
async function get(url){const r=await fetch(url);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}
function query(){return '?hall='+encodeURIComponent(hallId)+'&profile='+encodeURIComponent(profile)}
function redraw(cameraOnly=false){if(data&&selected){CinemaScene.render($('view'),data.hall,data.seats,selected,{overview,yaw,pitch});const gpu=$('view').dataset.renderer==='webgl2';$('renderLabel').textContent=gpu?'Simulasi 3D · film orisinal':'Simulasi 3D · film / mode ringan';$('filmToggle').disabled=!gpu||matchMedia('(prefers-reduced-motion: reduce)').matches;}if(!cameraOnly&&pinned&&selected&&!$('comparison').hidden){CinemaScene.render($('compareA'),data.hall,data.seats,pinned);CinemaScene.render($('compareB'),data.hall,data.seats,selected)}}
function map(){
 $('seatmap').replaceChildren();
 const top=new Set(data.recommendations.map(s=>s.id));
 for(let r=0;r<data.hall.rows;r++){
   const line=document.createElement('div');line.className='seat-row';
   const lab=document.createElement('span');lab.className='row-label';lab.textContent=String.fromCharCode(65+r);lab.setAttribute('aria-hidden','true');line.append(lab);
   for(let c=0;c<data.hall.cols;c++){
     if(c===data.hall.cols/2){const aisle=document.createElement('span');aisle.className='aisle';line.append(aisle)}
     const s=data.seats[r*data.hall.cols+c],btn=document.createElement('button');btn.className='seat-btn'+(s.occupied?' taken':'')+(top.has(s.id)?' best':'')+(selected?.id===s.id?' selected':'')+(pinned?.id===s.id?' pinned':'');
     btn.textContent=c+1;btn.dataset.seat=s.id;btn.setAttribute('aria-label',s.id+', '+(s.occupied?'terisi':'tersedia')+', skor '+fmt(s.score));btn.setAttribute('aria-pressed',selected?.id===s.id?'true':'false');btn.tabIndex=selected?.id===s.id?0:-1;btn.title=s.id+' · '+fmt(s.score)+' /100'+(s.occupied?' · Terisi':'');btn.onclick=()=>select(s.id,true);btn.onkeydown=e=>{const step={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];if(!step)return;e.preventDefault();const row=Math.max(0,Math.min(data.hall.rows-1,s.row+step[0])),col=Math.max(0,Math.min(data.hall.cols-1,s.col+step[1]));const next=data.seats[row*data.hall.cols+col];select(next.id,true);$('seatmap').querySelector('[data-seat="'+next.id+'"]').focus({preventScroll:true})};line.append(btn)
   }
   const end=lab.cloneNode(true);line.append(end);$('seatmap').append(line)
 }
 $('capacity').textContent=data.counts.total+' kursi';$('studioDescription').textContent=studioDescriptions[data.hall.id];$('availability').textContent=data.counts.available+' tersedia · '+data.counts.occupied+' terisi';
 $('recommendations').replaceChildren();
 data.recommendations.forEach((s,i)=>{const btn=document.createElement('button');btn.className='recommendation';btn.setAttribute('aria-label','Rekomendasi '+(i+1)+', kursi '+s.id);const rank=document.createElement('span');rank.className='rank';rank.textContent=i===0?'Terbaik':'#'+(i+1);const name=document.createElement('span');name.className='rec-seat';name.textContent=s.id;const score=document.createElement('span');score.className='rec-score';score.textContent=fmt(s.score)+'/100';btn.dataset.seat=s.id;btn.append(rank,name,score);btn.onclick=()=>select(s.id,true);$('recommendations').append(btn)});
}
function updateSelection(){
 document.querySelectorAll('.seat-btn').forEach(btn=>{const active=btn.dataset.seat===selected.id;btn.classList.toggle('selected',active);btn.classList.toggle('pinned',pinned?.id===btn.dataset.seat);btn.setAttribute('aria-pressed',String(active));btn.tabIndex=active?0:-1});
 document.querySelectorAll('.recommendation').forEach(btn=>{const active=btn.dataset.seat===selected.id;btn.classList.toggle('active',active);btn.setAttribute('aria-pressed',String(active))});
 $('seatName').textContent=selected.id;$('mobileSeat').textContent=selected.id;
 $('seatCategory').textContent=(selected.occupied?'Terisi · ':'')+selected.category;
 $('seatCategory').classList.toggle('low',selected.score<65||selected.occupied);
 $('distance').textContent=fmt(selected.distance,' m');$('span').textContent=fmt(selected.span,'°');$('score').textContent=fmt(selected.score);
 $('score').parentElement.classList.toggle('low',selected.score<65);
 $('scoreFill').style.width=selected.score+'%';$('scoreFill').classList.toggle('low',selected.score<65);
 const pos=selected.horizontal<=7?'Posisi hampir di tengah layar':selected.horizontal<=20?'Posisi agak menyamping':'Posisi cukup menyamping';
 const delta=selected.span-data.profile.target;
 const view=delta>10?'layar tampak lebih besar dari target gaya menontonmu':delta<-10?'layar tampak lebih kecil dari target gaya menontonmu':'bentang layar mendekati target gaya menontonmu';
 $('seatSummary').textContent=selected.occupied?'Kursi ini terisi dalam simulasi dan tidak masuk daftar rekomendasi. '+pos+'.':pos+'; '+view+'.';
 $('camTag').textContent=overview?'Seluruh studio':('Kursi '+selected.id);
 const waiting=pinned&&pinned.id===selected.id;
 $('comparePrompt').hidden=!waiting;$('mapCompareHint').hidden=!waiting;if(waiting)$('mapCompareText').textContent='Membandingkan kursi '+pinned.id+' — pilih kursi kedua.';
 if(waiting)$('comparePromptText').textContent='Kursi '+pinned.id+' disimpan. Pilih kursi lain di denah untuk membandingkan.';
 $('comparison').hidden=!pinned||waiting;
 $('pinCompare').disabled=loading||!!waiting;
 $('pinCompare').innerHTML=waiting?'Menunggu kursi kedua':pinned?'⇄ Bandingkan ulang':'⇄ Bandingkan kursi';
 if(pinned&&!waiting){$('compareLabels').textContent=pinned.id+' dibandingkan dengan '+selected.id;$('compareLabelA').textContent='Kursi '+pinned.id+' · '+fmt(pinned.score)+'/100';$('compareLabelB').textContent='Kursi '+selected.id+' · '+fmt(selected.score)+'/100'}
 $('mobileDock').hidden=false;
 redraw();
}
async function select(id,center=false){
 if(!data||loading)return;
 selected=data.seats.find(s=>s.id===id);if(!selected)return;
 yaw=0;pitch=0;overview=false;$('povBtn').classList.add('active');$('overviewBtn').classList.remove('active');$('povBtn').setAttribute('aria-pressed','true');$('overviewBtn').setAttribute('aria-pressed','false');updateSelection();if(center)scrollSeatIntoMap();const seq=++detailSequence;
 window.currentDetail=null;const ctx=$('fuzzyChart').getContext('2d');ctx.clearRect(0,0,$('fuzzyChart').width,$('fuzzyChart').height);
 $('membership').textContent='Memuat inferensi…';$('rulelist').textContent='Memuat aturan…';
 try{const detail=await get('/api/seat/'+encodeURIComponent(id)+query());if(seq!==detailSequence)return;showDetail(detail)}catch(e){if(seq===detailSequence){$('membership').textContent='Detail gagal dimuat. Pilih ulang kursi untuk mencoba lagi.';$('rulelist').textContent='—'}}
}
async function load(keep){const seq=++loadSequence;notify('');setLoading(true);++detailSequence;
 try{const result=await get('/api/recommend'+query());if(seq!==loadSequence)return;data=result;pinned=null;selected=null;map();setLoading(false);let id=keep&&data.seats.some(s=>s.id===keep)?keep:data.recommendations[0]?.id||data.seats[0].id;await select(id,true);updateMapOverflow();}
 catch(e){if(seq===loadSequence){notify('Denah studio gagal dimuat. Coba ubah studio atau muat ulang halaman.');if(data){hallId=data.hall.id;profile=data.profile_id;setProfileUI();if(selected)select(selected.id);}else{$('seatmap').innerHTML='<p class="map-loading">Denah tidak tersedia. Silakan muat ulang.</p>';}}}
 finally{if(seq===loadSequence){setLoading(false);if(pinned&&pinned.id===selected?.id)$('pinCompare').disabled=true}}
}
function showDetail(d){
 $('membership').replaceChildren();
 for(const [key,vals] of Object.entries(d.memberships)){const group=document.createElement('div');group.className='membership';const head=document.createElement('div');head.className='member-head';const a=document.createElement('span');a.textContent=key.charAt(0).toUpperCase()+key.slice(1);const value=document.createElement('span');value.textContent=fmt(d.seat[key==='layar'?'span':key==='vertikal'?'vertical':key],'°');head.append(a,value);group.append(head);
 for(const [label,m] of Object.entries(vals)){let line=document.createElement('div');line.className='mu-line';let name=document.createElement('span');name.textContent=safeLabel(label);let track=document.createElement('span');track.className='mu-track';let fill=document.createElement('i');fill.style.width=(m*100)+'%';track.append(fill);let num=document.createElement('span');num.className='mu-val';num.textContent=m.toFixed(2);line.append(name,track,num);group.append(line)}$('membership').append(group)}
 $('rulelist').replaceChildren();
 for(const rule of d.rules.slice(0,4)){let box=document.createElement('div');box.className='rule';let descr=document.createElement('span');descr.textContent='IF layar '+rule.layar+' AND horizontal '+rule.horizontal+' AND vertikal '+rule.vertikal;let then=document.createElement('b');then.textContent=' → '+safeLabel(rule.output);let strength=document.createElement('span');strength.className='rule-strength';strength.textContent='α = '+rule.strength.toFixed(3);box.append(descr,then,strength);$('rulelist').append(box)}
 window.currentDetail=d;chart(d)
}
function chart(d){let c=$('fuzzyChart'),rect=c.getBoundingClientRect();if(!rect.width)return;let scale=window.devicePixelRatio||1;c.width=rect.width*scale;c.height=rect.height*scale;let x=c.getContext('2d');x.scale(scale,scale);let w=rect.width,h=rect.height,l=24,r=w-14,t=10,b=h-23;
 x.strokeStyle='#dedbd3';x.fillStyle='#65635d';x.font='10px system-ui';
 for(let i=0;i<=4;i++){let v=i/4,y=b-(b-t)*v;x.beginPath();x.moveTo(l,y);x.lineTo(r,y);x.stroke();x.fillText(v.toFixed(1),0,y+3)}
 for(let i=0;i<=4;i++){let v=i*25,xx=l+(r-l)*v/100;x.fillText(v,xx-5,b+15)}
 x.beginPath();x.moveTo(l,b);d.aggregate.forEach((v,i)=>x.lineTo(l+(r-l)*i/100,b-(b-t)*v));x.lineTo(r,b);x.closePath();x.fillStyle='rgba(142,53,45,.22)';x.fill();x.strokeStyle='#8e352d';x.stroke();
 let pos=l+(r-l)*d.score/100;x.strokeStyle='#376c53';x.lineWidth=2;x.beginPath();x.moveTo(pos,t);x.lineTo(pos,b);x.stroke();x.fillStyle='#376c53';x.fillText(fmt(d.score),Math.max(l,Math.min(r-25,pos-8)),t+10);
}
$('hall').onchange=()=>{hallId=$('hall').value;overview=false;setView();load()};
document.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>{if(loading||profile===b.dataset.profile)return;profile=b.dataset.profile;setProfileUI();load(selected?.id)});
$('bestBtn').onclick=()=>{if(data?.recommendations.length){overview=false;setView();select(data.recommendations[0].id,true)}};
function setView(){ $('povBtn').classList.toggle('active',!overview);$('overviewBtn').classList.toggle('active',overview);$('povBtn').setAttribute('aria-pressed',String(!overview));$('overviewBtn').setAttribute('aria-pressed',String(overview));if(selected)updateSelection()}
$('povBtn').onclick=()=>{overview=false;yaw=pitch=0;setView()};
$('overviewBtn').onclick=()=>{overview=true;yaw=pitch=0;setView()};
$('resetCam').onclick=()=>{yaw=pitch=0;redraw(true)};
let filmPlaying=CinemaScene.isPlaying();
function filmButton(){const b=$('filmToggle');b.setAttribute('aria-pressed',String(filmPlaying));b.textContent=filmPlaying?'Ⅱ Jeda film':'▶ Putar film';b.title=filmPlaying?'Jeda gerakan gambar film':'Putar gerakan gambar film'}
filmButton();$('filmToggle').onclick=()=>{filmPlaying=!filmPlaying;CinemaScene.setPlaying(filmPlaying);filmButton()};
const fullscreen=$('fullscreenBtn'),previewShell=$('previewShell');
let expanded=false;
function fullscreenUI(){const on=expanded||!!document.fullscreenElement;fullscreen.textContent=on?'⛶ Keluar':'⛶ Layar penuh';fullscreen.title=on?'Keluar dari layar penuh':'Layar penuh';fullscreen.setAttribute('aria-pressed',String(on));requestAnimationFrame(()=>redraw(true))}
function expandPreview(on){expanded=on;previewShell.classList.toggle('expanded',on);document.body.classList.toggle('cinema-expanded',on);fullscreenUI()}
fullscreen.onclick=async()=>{if(expanded){expandPreview(false);return}if(document.fullscreenElement){await document.exitFullscreen();return}if(document.fullscreenEnabled&&previewShell.requestFullscreen){try{await previewShell.requestFullscreen();return}catch(e){}}expandPreview(true)};
document.addEventListener('fullscreenchange',fullscreenUI);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&expanded){e.preventDefault();expandPreview(false);fullscreen.focus()}});
let cameraFrame=0;function scheduleCamera(){if(cameraFrame)return;cameraFrame=requestAnimationFrame(()=>{cameraFrame=0;redraw(true)})}

$('pinCompare').onclick=()=>{if(!selected||loading)return;pinned=selected;updateSelection();if(matchMedia('(max-width: 900px)').matches)$('mapTitle').scrollIntoView({behavior:scrollBehavior(),block:'start'})};
function clearPin(){pinned=null;updateSelection()}
$('clearCompare').onclick=clearPin;$('cancelPin').onclick=clearPin;$('cancelPinMap').onclick=clearPin;
$('detailBtn').onclick=()=>{$('explain').open=true;$('explain').scrollIntoView({behavior:scrollBehavior(),block:'start'});requestAnimationFrame(()=>{if(window.currentDetail)chart(window.currentDetail)})};
$('explain').addEventListener('toggle',()=>{if($('explain').open&&window.currentDetail)chart(window.currentDetail)});
$('jumpPreview').onclick=()=>{$('preview').scrollIntoView({behavior:scrollBehavior(),block:'start'})};
let drag=null;
$('view').addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};$('view').setPointerCapture(e.pointerId)});
$('view').addEventListener('pointermove',e=>{if(!drag)return;yaw=Math.max(-.65,Math.min(.65,yaw-(e.clientX-drag.x)*.004));pitch=Math.max(-.35,Math.min(.35,pitch+(e.clientY-drag.y)*.004));drag={x:e.clientX,y:e.clientY};scheduleCamera()});
for(const ev of ['pointerup','pointercancel'])$('view').addEventListener(ev,()=>drag=null);
$('view').addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();yaw=Math.max(-.65,Math.min(.65,yaw+(e.key==='ArrowLeft'?-.07:e.key==='ArrowRight'?.07:0)));pitch=Math.max(-.35,Math.min(.35,pitch+(e.key==='ArrowUp'?.07:e.key==='ArrowDown'?-.07:0)));redraw(true)}});
$('exportBtn').onclick=()=>{if(!data)return;const header='studio,profile,seat,status,distance_m,span_deg,horizontal_deg,vertical_deg,score';const rows=data.seats.map(s=>[hallId,profile,s.id,s.occupied?'occupied':'available',s.distance,s.span,s.horizontal,s.vertical,s.score].join(','));const blob=new Blob([header+'\n'+rows.join('\n')],{type:'text/csv;charset=utf-8'});const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download='DudukBioskop-'+hallId+'-'+profile+'.csv';a.click();URL.revokeObjectURL(href)};
allTabs.forEach(nav=>nav.onclick=()=>{allTabs.forEach(x=>{x.classList.toggle('active',x===nav);if(x===nav)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')});document.querySelectorAll('.tabpage').forEach(p=>p.hidden=p.id!==nav.dataset.tab);if(nav.dataset.tab==='studio'){requestAnimationFrame(()=>{redraw();if(window.currentDetail)chart(window.currentDetail)})}if(nav.dataset.tab==='results')loadResults();window.scrollTo({top:0,behavior:scrollBehavior()})});
let resultsLoaded=false;
async function loadResults(){if(resultsLoaded)return;const el=$('resultsContent');
 try{const results=await get('/api/experiments');el.replaceChildren();let title=document.createElement('h2');title.textContent='Ringkasan eksperimen';el.append(title);let p=document.createElement('p');p.textContent=results.description;el.append(p);let sum=document.createElement('div');sum.className='mini-cards';for(const [label,value] of [['Skenario studio & profil',results.scenarios.length],['Pemeriksaan properti',results.checks_total],['Pemeriksaan lulus',results.checks_passed]]){let card=document.createElement('div'),b=document.createElement('b'),t=document.createElement('p');b.textContent=value;t.textContent=label;card.append(b,t);sum.append(card)}el.append(sum);
 function table(headers,rows){let wrapper=document.createElement('div');wrapper.className='table-wrap';let tbl=document.createElement('table');tbl.className='result-table';let head=document.createElement('tr');headers.forEach(h=>{let th=document.createElement('th');th.textContent=h;head.append(th)});tbl.append(head);rows.forEach(row=>{let tr=document.createElement('tr');row.forEach(v=>{let td=document.createElement('td');td.textContent=v;tr.append(td)});tbl.append(tr)});wrapper.append(tbl);el.append(wrapper)}
 table(['Studio','Profil','Kursi','Tersedia','Terbaik','Skor','Rata-rata tersedia'],results.scenarios.map(s=>[s.hall,s.profile,s.total,s.available,s.best_seat,s.best_score.toFixed(2),s.mean_available.toFixed(2)]));
 let h=document.createElement('h2');h.textContent='Uji properti algoritma';el.append(h);table(['Pemeriksaan','Hasil','Rincian'],results.checks.map(c=>[c.name,c.passed?'LULUS':'GAGAL',c.detail]));let note=document.createElement('p');note.textContent='Hasil adalah uji komputasional pada data simulasi, tidak membuktikan kenyamanan manusia. Penilaian subjektif pengguna nyata belum dilakukan.';el.append(note);let a=document.createElement('a');a.href='/api/experiments';a.className='secondary';a.target='_blank';a.rel='noopener';a.textContent='Buka JSON hasil pengujian ↗';el.append(a);resultsLoaded=true}
 catch(e){el.textContent='Data uji belum tersedia. Coba kembali.'}
}
window.addEventListener('resize',()=>{redraw();updateMapOverflow();if(window.currentDetail)chart(window.currentDetail)});
const previewObserver=new IntersectionObserver(entries=>{const intersect=entries.some(e=>e.isIntersecting);$('mobileDock').classList.toggle('dock-away',intersect)},{threshold:.22});previewObserver.observe($('preview'));
setProfileUI();load();
})();
