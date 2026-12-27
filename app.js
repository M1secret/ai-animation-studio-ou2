
const STORAGE_KEY='aas_jobs_v3',DB_NAME='aas_audio_db',DB_STORE='audio_files';
const $=id=>document.getElementById(id);
const views=['home','projects','new','render','settings'];

let currentJobId=null,audioDuration=0,currentAudioUrl=null,playing=false,raf=0,playStart=0,playOffset=0,previewTimer=null,timelineApproved=false;

function uid(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function readJobs(){try{let raw=localStorage.getItem(STORAGE_KEY);if(raw===null){raw=localStorage.getItem('aas_jobs_v2')||'[]';localStorage.setItem(STORAGE_KEY,raw);}return JSON.parse(raw)}catch{return []}}
function saveJobs(v){localStorage.setItem(STORAGE_KEY,JSON.stringify(v))}
function getJob(){return readJobs().find(j=>j.id===currentJobId)}
function patchJob(p){if(!currentJobId)return;const jobs=readJobs(),i=jobs.findIndex(j=>j.id===currentJobId);if(i<0)return;jobs[i]={...jobs[i],...p,updatedAt:new Date().toISOString()};saveJobs(jobs);loadJobs()}

function dbOpen(){return new Promise((ok,no)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore(DB_STORE);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
async function audioPut(id,file){const db=await dbOpen();return new Promise((ok,no)=>{const tx=db.transaction(DB_STORE,'readwrite');tx.objectStore(DB_STORE).put(file,id);tx.oncomplete=()=>{db.close();ok()};tx.onerror=()=>{db.close();no(tx.error)}})}
async function audioGet(id){const db=await dbOpen();return new Promise((ok,no)=>{const tx=db.transaction(DB_STORE,'readonly'),r=tx.objectStore(DB_STORE).get(id);r.onsuccess=()=>{db.close();ok(r.result)};r.onerror=()=>{db.close();no(r.error)}})}

function fmt(t){t=Math.max(0,Math.floor(Number(t)||0));return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}

function showView(n){
 views.forEach(v=>$(v).classList.toggle('hidden',v!==n));
 document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b.dataset.view===n));
 $('pageTitle').textContent=({home:'Seu espaço criativo',projects:'Seus projetos',new:'Editor do episódio',render:'Produção',settings:'Configurações'})[n];
 if(n==='render')loadJobs();
 if(n==='projects')loadProjects();
}

document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.go)));

function jobHTML(j){
 return `<div class="job"><div class="jobtop"><b>${esc(j.episode)}</b><span class="status">${esc(j.status||'Em edição')}</span></div><p class="muted">${esc(j.project)} · ${esc(j.format)} · ${esc(j.quality)}</p><p class="muted">${j.audioName?'Áudio: '+esc(j.audioName)+' · '+fmt(j.audioDuration):'Áudio não enviado'} · ${(j.scenes||[]).length} cena(s)</p><div class="bar"><span style="width:${j.previewApproved?100:j.timelineApproved?80:j.audioAnalyzed?55:j.audioName?35:j.scriptApproved?15:5}%"></span></div></div>`;
}

function loadJobs(){
 const jobs=readJobs();
 $('jobCount').textContent=jobs.length;
 $('projectCount').textContent=new Set(jobs.map(j=>j.project)).size;
 $('recentJobs').innerHTML=jobs.length?jobs.slice(0,2).map(jobHTML).join(''):'<div class="empty">Ainda não há episódios. Crie o primeiro para começar.</div>';
 $('jobs').innerHTML=jobs.length?jobs.map(j=>`<div class="job" data-job="${esc(j.id)}">${jobHTML(j)}<button class="secondary" data-open="${esc(j.id)}">Abrir no editor</button></div>`).join(''):'<div class="empty">Nenhum episódio criado.</div>';
 $('jobs').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openJob(b.dataset.open));
}

function loadProjects(){
 const jobs=readJobs(),names=[...new Set(jobs.map(j=>j.project))];
 $('projectList').innerHTML=names.length?names.map(n=>`<article class="projectcard"><div class="projectthumb">✦</div><div><b>${esc(n)}</b><p class="muted">${jobs.filter(j=>j.project===n).length} episódio(s)</p></div></article>`).join(''):'<div class="empty">Seus projetos aparecerão aqui.</div>';
}

function setLock(id,locked){$(id).classList.toggle('locked',locked)}
function setMessage(id,msg){$(id).textContent=msg}

function stopPlayback(){
 playing=false;
 cancelAnimationFrame(raf);
 $('audioPlayer').pause();
 $('playTimeline').textContent='▶ Reproduzir';
}

function sceneAt(t){
 const list=window.TimelineEditor?.getScenes()||[];
 let cursor=0;

 for(let i=0;i<list.length;i++){
  const d=Number(list[i].duration)||1;
  if(t<cursor+d||i===list.length-1)return {scene:list[i],index:i,local:t-cursor,start:cursor};
  cursor+=d;
 }

 return {scene:list[0]||{},index:0,local:0,start:0};
}

function seek(t){
 const total=window.TimelineEditor?.getDuration()||audioDuration||0;
 t=Math.max(0,Math.min(total,t));
 $('playhead').value=total?Math.round(t/total*1000):0;
 $('playTime').textContent=`${fmt(t)} / ${fmt(total)}`;

 const current=sceneAt(t);
 if(window.ScenePreview?.available)window.ScenePreview.update(t,current.scene);
}

function tick(now){
 if(!playing)return;

 const t=playOffset+(now-playStart)/1000;
 const total=Math.min(audioDuration||window.TimelineEditor.getDuration(),window.TimelineEditor.getDuration()||audioDuration);

 if(t>=total){
  seek(total);
  stopPlayback();
  return;
 }

 seek(t);
 raf=requestAnimationFrame(tick);
}

function startPlayback(from=0){
 if(!window.TimelineEditor)return;

 stopPlayback();
 playOffset=from;
 playStart=performance.now();
 playing=true;
 $('playTimeline').textContent='▶ Reproduzindo';

 const p=$('audioPlayer');

 if(p.src){
  p.currentTime=Math.min(from,p.duration||from);
  p.play().catch(()=>{});
 }

 raf=requestAnimationFrame(tick);
}

function buildScenes(script,duration){
 let chunks=script.split(/\n+|(?=Cena\s*\d+)/i).map(s=>s.replace(/^\s*Cena\s*\d*\s*[-:–]?\s*/i,'').trim()).filter(Boolean);

 if(!chunks.length)chunks=[script.trim()];

 chunks=chunks.slice(0,20);

 const each=Math.max(2,Math.floor(duration/chunks.length));

 return chunks.map((s,i)=>({
  name:`Cena ${i+1}`,
  action:s.slice(0,350),
  duration:i===chunks.length-1?Math.max(1,duration-each*(chunks.length-1)):each
 }));
}

function initTimeline(scenes,duration){
 window.TimelineEditor.init({
  scenes,
  duration,
  onChange:list=>{
   patchJob({scenes:list,timelineApproved:false,previewApproved:false,status:'Timeline em edição'});
   timelineApproved=false;
   $('approveTimeline').disabled=false;
   setLock('previewStep',true);
   setLock('finalStep',true);
   $('previewButton').disabled=true;
   $('approvePreview').disabled=true;
   $('finalizeJob').disabled=true;
  }
 });

 $('playhead').max=1000;
 $('playhead').value=0;
 $('playhead').disabled=false;
 seek(0);
}

$('approveScript').addEventListener('click',()=>{
 const project=$('project').value.trim();
 const episode=$('episode').value.trim();
 const script=$('script').value.trim();

 if(!project||!episode||script.length<10){
  setMessage('scriptMessage','Preencha projeto, episódio e roteiro com pelo menos 10 caracteres.');
  return;
 }

 const jobs=readJobs();
 let job=jobs.find(j=>j.id===currentJobId);

 if(!job){
  job={id:uid(),createdAt:new Date().toISOString()};
  jobs.unshift(job);
 }

 Object.assign(job,{
  project,episode,script,
  format:$('format').value,
  quality:$('quality').value,
  scriptApproved:true,
  status:'Roteiro aprovado',
  timelineApproved:false,
  previewApproved:false
 });

 currentJobId=job.id;
 saveJobs(jobs);
 setLock('audioStep',false);
 $('audioFile').disabled=false;
 setMessage('scriptMessage','Roteiro aprovado e salvo neste dispositivo. Envie sua narração.');
 loadJobs();
});

$('audioFile').addEventListener('change',async e=>{
 const file=e.target.files?.[0];
 if(!file)return;

 if(!/\.(mp3|wav)$/i.test(file.name)&&!/^audio\/(mpeg|mp3|wav|x-wav)$/i.test(file.type)){
  setMessage('audioMessage','Escolha um arquivo MP3 ou WAV.');
  return;
 }

 if(file.size>50*1024*1024){
  setMessage('audioMessage','O arquivo ultrapassa 50 MB.');
  return;
 }

 try{
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  const decoded=await ctx.decodeAudioData((await file.arrayBuffer()).slice(0));
  audioDuration=decoded.duration;
  await ctx.close();

  await audioPut(currentJobId,file);

  if(currentAudioUrl)URL.revokeObjectURL(currentAudioUrl);
  currentAudioUrl=URL.createObjectURL(file);

  $('audioPlayer').src=currentAudioUrl;
  $('audioPlayer').classList.remove('hidden');
  $('audioInfo').classList.remove('hidden');
  $('audioInfo').innerHTML=`<b>${esc(file.name)}</b><span>${fmt(audioDuration)} · ${(file.size/1048576).toFixed(1)} MB</span>`;

  $('analyzeAudio').disabled=false;

  patchJob({
   audioName:file.name,
   audioDuration,
   audioType:file.type||'audio/unknown',
   audioAnalyzed:false,
   timelineApproved:false,
   previewApproved:false,
   status:'Áudio importado'
  });

  setMessage('audioMessage','Áudio carregado localmente. Sua narração original será preservada.');
  setLock('timelineStep',true);
  setLock('previewStep',true);
  setLock('finalStep',true);

 }catch(err){
  setMessage('audioMessage','Não foi possível decodificar o áudio neste navegador. Tente outro MP3 ou WAV.');
 }
});

$('analyzeAudio').addEventListener('click',()=>{
 if(!audioDuration||!currentJobId)return;

 const job=getJob();
 const scenes=buildScenes(job.script,audioDuration);

 patchJob({
  audioAnalyzed:true,
  scenes,
  timelineApproved:false,
  previewApproved:false,
  status:'Timeline criada'
 });

 initTimeline(scenes,audioDuration);

 setLock('timelineStep',false);
 setLock('previewStep',true);
 setLock('finalStep',true);

 $('approveTimeline').disabled=false;
 $('syncSummary').textContent=`Áudio: ${fmt(audioDuration)}. ${scenes.length} cenas iniciais criadas. Ajuste a duração e a descrição de cada cena na timeline.`;

 setMessage('timelineMessage','As cenas iniciais foram distribuídas pela duração do áudio. Você pode adicionar, excluir e reordenar cenas.');
});

$('playTimeline').addEventListener('click',()=>startPlayback(Number($('playhead').value)/1000*(window.TimelineEditor?.getDuration()||audioDuration)));
$('pauseTimeline').addEventListener('click',stopPlayback);

$('playhead').addEventListener('input',()=>{
 stopPlayback();

 const total=window.TimelineEditor?.getDuration()||audioDuration;
 const t=Number($('playhead').value)/1000*total;

 $('audioPlayer').currentTime=Math.min(t,$('audioPlayer').duration||t);
 seek(t);
});

$('approveTimeline').addEventListener('click',()=>{
 const scenes=window.TimelineEditor?.getScenes()||[];

 if(!scenes.length){
  setMessage('timelineMessage','Adicione pelo menos uma cena.');
  return;
 }

 const sceneDuration=window.TimelineEditor.getDuration();

 if(Math.abs(sceneDuration-audioDuration)>Math.max(2,audioDuration*.08)){
  setMessage('timelineMessage',`A timeline tem ${fmt(sceneDuration)}, mas o áudio tem ${fmt(audioDuration)}. Ajuste as durações para aproximar os tempos.`);
  return;
 }

 timelineApproved=true;

 patchJob({
  scenes,
  timelineApproved:true,
  sceneDuration,
  status:'Timeline aprovada'
 });

 setLock('previewStep',false);
 $('previewButton').disabled=false;
 $('approvePreview').disabled=true;

 $('syncSummary').innerHTML=`<b>Áudio:</b> ${fmt(audioDuration)}<br><b>Cenas:</b> ${scenes.length}<br><b>Timeline:</b> ${fmt(sceneDuration)}<br>Agora confira a prévia 3D com a narração.`;

 setMessage('timelineMessage','Timeline aprovada. Prévia sincronizada liberada.');
});

$('previewButton').addEventListener('click',()=>{
 clearTimeout(previewTimer);
 startPlayback(0);

 setMessage('previewMessage','Prévia em reprodução: áudio original + cena 3D demonstrativa.');

 previewTimer=setTimeout(()=>{
  stopPlayback();
  seek(Math.min(10,audioDuration));
  $('approvePreview').disabled=false;
  setMessage('previewMessage','Trecho inicial concluído. Se estiver tudo certo, aprove a prévia.');
 },Math.min(10,audioDuration)*1000);
});

$('approvePreview').addEventListener('click',()=>{
 patchJob({previewApproved:true,status:'Prévia aprovada'});
 setLock('finalStep',false);
 $('finalizeJob').disabled=false;
 $('finalStatus').textContent='Prévia aprovada. A estrutura está pronta para a futura etapa de exportação.';
 setMessage('previewMessage','Aprovação registrada.');
});

$('finalizeJob').addEventListener('click',()=>{
 setMessage('finalMessage','A timeline e a prévia foram aprovadas. A exportação MP4 ainda será implementada em uma próxima etapa.');
 patchJob({status:'Aprovado · aguardando exportador'});
});

$('refresh').addEventListener('click',loadJobs);

async function openJob(id){
 const job=readJobs().find(j=>j.id===id);
 if(!job)return;

 stopPlayback();
 currentJobId=id;

 $('project').value=job.project;
 $('episode').value=job.episode;
 $('script').value=job.script;
 $('format').value=job.format;
 $('quality').value=job.quality;

 setLock('audioStep',!job.scriptApproved);
 $('audioFile').disabled=!job.scriptApproved;
 $('analyzeAudio').disabled=!job.audioName;

 audioDuration=job.audioDuration||0;

 if(job.scenes?.length){
  initTimeline(job.scenes,audioDuration);
  setLock('timelineStep',!job.audioAnalyzed);
  $('approveTimeline').disabled=false;
 }else{
  setLock('timelineStep',true);
 }

 setLock('previewStep',!job.timelineApproved);
 setLock('finalStep',!job.previewApproved);

 $('previewButton').disabled=!job.timelineApproved;
 $('approvePreview').disabled=true;
 $('finalizeJob').disabled=!job.previewApproved;

 if(job.audioName){
  try{
   const file=await audioGet(id);

   if(file){
    if(currentAudioUrl)URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl=URL.createObjectURL(file);
    $('audioPlayer').src=currentAudioUrl;
    $('audioPlayer').classList.remove('hidden');
    $('audioInfo').classList.remove('hidden');
    $('audioInfo').innerHTML=`<b>${esc(job.audioName)}</b><span>${fmt(audioDuration)}</span>`;
   }
  }catch{}
 }

 showView('new');
}

loadJobs();
loadProjects();

setLock('audioStep',true);
setLock('timelineStep',true);
setLock('previewStep',true);
setLock('finalStep',true);

if('serviceWorker'in navigator){
 navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
