
const STORAGE_KEY = "aas_jobs_v1";
const views = ["home","projects","new","render","settings"];

function readJobs(){
  try{
    return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]")
  }catch{
    return []
  }
}

function saveJobs(jobs){
  localStorage.setItem(STORAGE_KEY,JSON.stringify(jobs))
}

function showView(name){
  views.forEach(v=>document.getElementById(v).classList.toggle("hidden",v!==name));
  document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
  document.getElementById("pageTitle").textContent=({
    home:"Seu espaço criativo",
    projects:"Seus projetos",
    new:"Novo episódio",
    render:"Fila de produção",
    settings:"Configurações"
  })[name];

  if(name==="render")loadJobs();
}

document.querySelectorAll("[data-view]").forEach(b=>
  b.addEventListener("click",()=>showView(b.dataset.view))
);

document.querySelectorAll("[data-go]").forEach(b=>
  b.addEventListener("click",()=>showView(b.dataset.go))
);

function loadJobs(){
  const jobs=readJobs();

  document.getElementById("jobCount").textContent=jobs.length;

  document.getElementById("recentJobs").innerHTML=jobs.length
    ?jobs.slice(0,2).map(jobHTML).join("")
    :'<div class="empty">Ainda não há trabalhos. Crie um episódio para testar o fluxo.</div>';

  document.getElementById("jobs").innerHTML=jobs.length
    ?jobs.map(jobHTML).join("")
    :'<div class="empty">Nenhum trabalho na fila.</div>';
}

function jobHTML(j){
  return `<div class="job">
    <div class="jobtop">
      <b>${esc(j.episode)}</b>
      <span class="status">${esc(j.status)}</span>
    </div>
    <p class="muted">${esc(j.project)} · ${esc(j.quality)} · ${esc(j.format)}</p>
    <div class="bar">
      <span style="width:${Number(j.progress)||0}%"></span>
    </div>
    <small class="muted">${Number(j.progress)||0}% · ${esc(j.message||"Aguardando")}</small>
  </div>`;
}

function esc(s){
  return String(s??"").replace(/[&<>"']/g,c=>({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  }[c]));
}

document.getElementById("createJob").addEventListener("click",()=>{
  const project=document.getElementById("project").value.trim();
  const episode=document.getElementById("episode").value.trim();
  const script=document.getElementById("script").value.trim();
  const msg=document.getElementById("formMessage");

  if(!project||!episode||script.length<10){
    msg.textContent="Preencha projeto, episódio e roteiro (mínimo de 10 caracteres).";
    return;
  }

  const jobs=readJobs();

  const job={
    id:crypto.randomUUID?crypto.randomUUID().slice(0,8):String(Date.now()),
    project,
    episode,
    script,
    format:document.getElementById("format").value,
    quality:document.getElementById("quality").value,
    status:"Roteiro salvo localmente",
    progress:0,
    message:"Protótipo local: ainda não iniciou geração nem renderização.",
    createdAt:new Date().toISOString()
  };

  jobs.unshift(job);
  saveJobs(jobs);

  msg.textContent="Projeto salvo neste navegador. Nenhuma API paga foi utilizada.";

  loadJobs();
  showView("render");
});

document.getElementById("refresh").addEventListener("click",loadJobs);

loadJobs();

if("serviceWorker" in navigator){
  navigator.serviceWorker.register("./sw.js").catch(()=>{});
}
￼Enter file contents here
