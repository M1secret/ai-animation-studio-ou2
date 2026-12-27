
const STORAGE_KEY = 'aas_jobs_v3';
const DB_NAME = 'aas_audio_db';
const DB_STORE = 'audio_files';

const $ = id => document.getElementById(id);

const views = ['home', 'projects', 'new', 'render', 'settings'];

let currentJobId = null;
let audioDuration = 0;
let currentAudioUrl = null;
let playing = false;
let raf = 0;
let playStart = 0;
let playOffset = 0;
let previewTimer = null;

function uid() {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : String(Date.now()) + Math.random().toString(16).slice(2);
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function readJobs() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);

    if (raw === null) {
      raw = localStorage.getItem('aas_jobs_v2') || '[]';
      localStorage.setItem(STORAGE_KEY, raw);
    }

    const jobs = JSON.parse(raw);
    return Array.isArray(jobs) ? jobs : [];
  } catch {
    return [];
  }
}

function saveJobs(jobs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
}

function getJob() {
  return readJobs().find(job => job.id === currentJobId);
}

function patchJob(properties) {
  if (!currentJobId) return;

  const jobs = readJobs();
  const index = jobs.findIndex(job => job.id === currentJobId);

  if (index < 0) return;

  jobs[index] = {
    ...jobs[index],
    ...properties,
    updatedAt: new Date().toISOString()
  };

  saveJobs(jobs);
  loadJobs();
}

function dbOpen() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function audioPut(id, file) {
  const db = await dbOpen();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(DB_STORE, 'readwrite');

    transaction.objectStore(DB_STORE).put(file, id);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function audioGet(id) {
  const db = await dbOpen();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(DB_STORE, 'readonly');
    const request = transaction.objectStore(DB_STORE).get(id);

    request.onsuccess = () => {
      db.close();
      resolve(request.result);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

function fmt(time) {
  time = Math.max(0, Math.floor(Number(time) || 0));

  return (
    String(Math.floor(time / 60)).padStart(2, '0') +
    ':' +
    String(time % 60).padStart(2, '0')
  );
}

function setLock(id, locked) {
  $(id)?.classList.toggle('locked', locked);
}

function setMessage(id, message) {
  if ($(id)) $(id).textContent = message;
}

function showView(name) {
  views.forEach(view => {
    $(view)?.classList.toggle('hidden', view !== name);
  });

  document.querySelectorAll('.nav').forEach(button => {
    button.classList.toggle(
      'active',
      button.dataset.view === name
    );
  });

  const titles = {
    home: 'Seu espaço criativo',
    projects: 'Seus projetos',
    new: 'Editor do episódio',
    render: 'Produção',
    settings: 'Configurações'
  };

  $('pageTitle').textContent = titles[name] || 'AI Animation Studio';

  if (name === 'render') loadJobs();
  if (name === 'projects') loadProjects();
}

function clearAudio() {
  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  const player = $('audioPlayer');

  player.pause();
  player.removeAttribute('src');
  player.load();
  player.classList.add('hidden');

  $('audioInfo').classList.add('hidden');
  $('audioInfo').innerHTML = '';

  $('audioFile').value = '';
  $('analyzeAudio').disabled = true;

  audioDuration = 0;
}

function resetWorkflow() {
  stopPlayback();
  clearTimeout(previewTimer);

  currentJobId = null;
  audioDuration = 0;

  clearAudio();

  $('project').value = 'Meu universo 3D';
  $('episode').value = 'Episódio 01';
  $('script').value = '';
  $('format').value = '9:16';
  $('quality').value = 'preview';

  $('audioFile').disabled = true;
  $('approveTimeline').disabled = true;
  $('previewButton').disabled = true;
  $('approvePreview').disabled = true;
  $('finalizeJob').disabled = true;

  $('playhead').value = 0;
  $('playhead').disabled = true;
  $('playTime').textContent = '00:00 / 00:00';

  $('syncSummary').textContent =
    'Aprove a timeline para liberar a prévia.';

  $('finalStatus').textContent =
    'Aguardando aprovação da prévia.';

  setMessage('scriptMessage', '');
  setMessage('audioMessage', '');
  setMessage('timelineMessage', 'Envie e analise o áudio para gerar as cenas iniciais.');
  setMessage('previewMessage', '');
  setMessage('finalMessage', '');

  setLock('audioStep', true);
  setLock('timelineStep', true);
  setLock('previewStep', true);
  setLock('finalStep', true);

  if (window.TimelineEditor) {
    window.TimelineEditor.init({
      scenes: [],
      onChange: () => {}
    });
  }

  showView('new');
}

function jobHTML(job) {
  const progress = job.previewApproved
    ? 100
    : job.timelineApproved
      ? 80
      : job.audioAnalyzed
        ? 55
        : job.audioName
          ? 35
          : job.scriptApproved
            ? 15
            : 5;

  return `
    <div class="jobtop">
      <b>${esc(job.episode)}</b>
      <span class="status">${esc(job.status || 'Em edição')}</span>
    </div>

    <p class="muted">
      ${esc(job.project)} · ${esc(job.format)} · ${esc(job.quality)}
    </p>

    <p class="muted">
      ${job.audioName
        ? 'Áudio: ' + esc(job.audioName) + ' · ' + fmt(job.audioDuration)
        : 'Áudio não enviado'}
      · ${(job.scenes || []).length} cena(s)
    </p>

    <div class="bar">
      <span style="width:${progress}%"></span>
    </div>
  `;
}

function loadJobs() {
  const jobs = readJobs();

  $('jobCount').textContent = jobs.length;

  $('projectCount').textContent =
    new Set(jobs.map(job => job.project)).size;

  $('recentJobs').innerHTML = jobs.length
    ? jobs.slice(0, 2).map(job => `
        <div class="job">${jobHTML(job)}</div>
      `).join('')
    : '<div class="empty">Ainda não há episódios. Crie o primeiro para começar.</div>';

  $('jobs').innerHTML = jobs.length
    ? jobs.map(job => `
        <div class="job" data-job="${esc(job.id)}">
          ${jobHTML(job)}
          <button class="secondary" data-open="${esc(job.id)}">
            Abrir no editor
          </button>
        </div>
      `).join('')
    : '<div class="empty">Nenhum episódio criado.</div>';

  $('jobs').querySelectorAll('[data-open]').forEach(button => {
    button.onclick = () => openJob(button.dataset.open);
  });
}

function loadProjects() {
  const jobs = readJobs();
  const names = [...new Set(jobs.map(job => job.project))];

  $('projectList').innerHTML = names.length
    ? names.map(name => `
        <article class="projectcard">
          <div class="projectthumb">✦</div>
          <div>
            <b>${esc(name)}</b>
            <p class="muted">
              ${jobs.filter(job => job.project === name).length} episódio(s)
            </p>
          </div>
        </article>
      `).join('')
    : '<div class="empty">Seus projetos aparecerão aqui.</div>';
}

function stopPlayback() {
  playing = false;
  cancelAnimationFrame(raf);

  $('audioPlayer').pause();
  $('playTimeline').textContent = '▶ Reproduzir';
}

function sceneAt(time) {
  const scenes = window.TimelineEditor?.getScenes() || [];

  let cursor = 0;

  for (let index = 0; index < scenes.length; index++) {
    const duration = Number(scenes[index].duration) || 1;

    if (time < cursor + duration || index === scenes.length - 1) {
      return {
        scene: scenes[index],
        index,
        local: time - cursor,
        start: cursor
      };
    }

    cursor += duration;
  }

  return {
    scene: scenes[0] || {},
    index: 0,
    local: 0,
    start: 0
  };
}

function getPlaybackDuration() {
  const timelineDuration =
    window.TimelineEditor?.getDuration() || 0;

  if (audioDuration && timelineDuration) {
    return Math.min(audioDuration, timelineDuration);
  }

  return audioDuration || timelineDuration;
}

function seek(time) {
  const total = getPlaybackDuration();

  time = Math.max(0, Math.min(total, time));

  $('playhead').value = total
    ? Math.round(time / total * 1000)
    : 0;

  $('playTime').textContent =
    `${fmt(time)} / ${fmt(total)}`;

  const current = sceneAt(time);

  if (window.ScenePreview?.available) {
    window.ScenePreview.update(time, current.scene);
  }
}

function tick(now) {
  if (!playing) return;

  const player = $('audioPlayer');

  let time;

  if (player.src && !player.paused) {
    time = player.currentTime;
  } else {
    time = playOffset + (now - playStart) / 1000;
  }

  const total = getPlaybackDuration();

  if (time >= total) {
    seek(total);
    stopPlayback();
    return;
  }

  seek(time);
  raf = requestAnimationFrame(tick);
}

function startPlayback(from = 0) {
  if (!window.TimelineEditor) return;

  stopPlayback();

  const total = getPlaybackDuration();

  if (!total) return;

  playOffset = Math.max(0, Math.min(from, total));
  playStart = performance.now();
  playing = true;

  $('playTimeline').textContent = '▶ Reproduzindo';

  const player = $('audioPlayer');

  if (player.src) {
    player.currentTime = Math.min(
      playOffset,
      player.duration || playOffset
    );

    player.play().catch(() => {});
  }

  seek(playOffset);
  raf = requestAnimationFrame(tick);
}

function buildScenes(script, duration) {
  let chunks = script
    .split(/\n+|(?=Cena\s*\d+)/i)
    .map(text => text.replace(
      /^\s*Cena\s*\d*\s*[-:–]?\s*/i,
      ''
    ).trim())
    .filter(Boolean);

  if (!chunks.length) {
    chunks = [script.trim()];
  }

  chunks = chunks.slice(0, 20);

  const each = Math.max(2, Math.floor(duration / chunks.length));

  return chunks.map((text, index) => ({
    name: `Cena ${index + 1}`,
    action: text.slice(0, 350),
    duration: index === chunks.length - 1
      ? Math.max(1, duration - each * (chunks.length - 1))
      : each
  }));
}

function initTimeline(scenes) {
  if (!window.TimelineEditor) {
    setMessage('timelineMessage', 'O editor de timeline não foi carregado.');
    return;
  }

  window.TimelineEditor.init({
    scenes,

    onChange: list => {
      patchJob({
        scenes: list,
        timelineApproved: false,
        previewApproved: false,
        status: 'Timeline em edição'
      });

      $('approveTimeline').disabled = false;

      setLock('previewStep', true);
      setLock('finalStep', true);

      $('previewButton').disabled = true;
      $('approvePreview').disabled = true;
      $('finalizeJob').disabled = true;
    }
  });

  $('playhead').max = 1000;
  $('playhead').value = 0;
  $('playhead').disabled = false;

  seek(0);
}

/* NAVEGAÇÃO */

document.querySelectorAll('[data-view]').forEach(button => {
  button.addEventListener('click', () => {
    if (button.dataset.view === 'new') {
      resetWorkflow();
    } else {
      showView(button.dataset.view);
    }
  });
});

document.querySelectorAll('[data-go]').forEach(button => {
  button.addEventListener('click', () => {
    if (button.dataset.go === 'new') {
      resetWorkflow();
    } else {
      showView(button.dataset.go);
    }
  });
});

/* APROVAR ROTEIRO */

$('approveScript').addEventListener('click', () => {
  const project = $('project').value.trim();
  const episode = $('episode').value.trim();
  const script = $('script').value.trim();

  if (!project || !episode || script.length < 10) {
    setMessage(
      'scriptMessage',
      'Preencha projeto, episódio e roteiro com pelo menos 10 caracteres.'
    );
    return;
  }

  const jobs = readJobs();

  let job = jobs.find(item => item.id === currentJobId);

  if (!job) {
    job = {
      id: uid(),
      createdAt: new Date().toISOString()
    };

    jobs.unshift(job);
    currentJobId = job.id;
  }

  Object.assign(job, {
    project,
    episode,
    script,
    format: $('format').value,
    quality: $('quality').value,
    scriptApproved: true,
    status: 'Roteiro aprovado',
    timelineApproved: false,
    previewApproved: false
  });

  saveJobs(jobs);

  setLock('audioStep', false);
  $('audioFile').disabled = false;

  setMessage(
    'scriptMessage',
    'Roteiro aprovado e salvo neste dispositivo. Envie sua narração.'
  );

  loadJobs();
});

/* IMPORTAR ÁUDIO */

$('audioFile').addEventListener('change', async event => {
  const file = event.target.files?.[0];

  if (!file) return;

  if (!currentJobId) {
    setMessage('audioMessage', 'Aprove o roteiro antes de enviar o áudio.');
    return;
  }

  if (
    !/\.(mp3|wav)$/i.test(file.name) &&
    !/^audio\/(mpeg|mp3|wav|x-wav)$/i.test(file.type)
  ) {
    setMessage('audioMessage', 'Escolha um arquivo MP3 ou WAV.');
    return;
  }

  if (file.size > 50 * 1024 * 1024) {
    setMessage('audioMessage', 'O arquivo ultrapassa 50 MB.');
    return;
  }

  try {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
      throw new Error('AudioContext indisponível');
    }

    const context = new AudioContextClass();

    const decoded = await context.decodeAudioData(
      (await file.arrayBuffer()).slice(0)
    );

    audioDuration = decoded.duration;

    await context.close();

    await audioPut(currentJobId, file);

    if (currentAudioUrl) {
      URL.revokeObjectURL(currentAudioUrl);
    }

    currentAudioUrl = URL.createObjectURL(file);

    $('audioPlayer').src = currentAudioUrl;
    $('audioPlayer').classList.remove('hidden');
    $('audioInfo').classList.remove('hidden');

    $('audioInfo').innerHTML = `
      <b>${esc(file.name)}</b>
      <span>
        ${fmt(audioDuration)} · ${(file.size / 1048576).toFixed(1)} MB
      </span>
    `;

    $('analyzeAudio').disabled = false;

    patchJob({
      audioName: file.name,
      audioDuration,
      audioType: file.type || 'audio/unknown',
      audioAnalyzed: false,
      timelineApproved: false,
      previewApproved: false,
      status: 'Áudio importado'
    });

    setMessage(
      'audioMessage',
      'Áudio carregado localmente. Sua narração original será preservada.'
    );

    setLock('timelineStep', true);
    setLock('previewStep', true);
    setLock('finalStep', true);

  } catch (error) {
    console.error(error);

    setMessage(
      'audioMessage',
      'Não foi possível decodificar o áudio neste navegador. Tente outro MP3 ou WAV.'
    );
  }
});

/* ANALISAR ÁUDIO */

$('analyzeAudio').addEventListener('click', () => {
  if (!audioDuration || !currentJobId) return;

  const job = getJob();

  if (!job) return;

  const scenes = buildScenes(job.script, audioDuration);

  patchJob({
    audioAnalyzed: true,
    scenes,
    timelineApproved: false,
    previewApproved: false,
    status: 'Timeline criada'
  });

  initTimeline(scenes);

  setLock('timelineStep', false);
  setLock('previewStep', true);
  setLock('finalStep', true);

  $('approveTimeline').disabled = false;

  $('syncSummary').textContent =
    `Áudio: ${fmt(audioDuration)}. ${scenes.length} cenas iniciais criadas. Ajuste a duração e a descrição de cada cena na timeline.`;

  setMessage(
    'timelineMessage',
    'As cenas iniciais foram distribuídas pela duração do áudio. Você pode adicionar, excluir e reordenar cenas.'
  );
});

/* CONTROLES DA TIMELINE */

$('playTimeline').addEventListener('click', () => {
  const total = getPlaybackDuration();

  const time = Number($('playhead').value) / 1000 * total;

  startPlayback(time);
});

$('pauseTimeline').addEventListener('click', stopPlayback);

$('playhead').addEventListener('input', () => {
  stopPlayback();

  const total = getPlaybackDuration();

  const time = Number($('playhead').value) / 1000 * total;

  const player = $('audioPlayer');

  if (player.src) {
    player.currentTime = Math.min(
      time,
      player.duration || time
    );
  }

  seek(time);
});

/* APROVAR TIMELINE */

$('approveTimeline').addEventListener('click', () => {
  const scenes = window.TimelineEditor?.getScenes() || [];

  if (!scenes.length) {
    setMessage('timelineMessage', 'Adicione pelo menos uma cena.');
    return;
  }

  const sceneDuration = window.TimelineEditor.getDuration();

  if (
    Math.abs(sceneDuration - audioDuration) >
    Math.max(2, audioDuration * 0.08)
  ) {
    setMessage(
      'timelineMessage',
      `A timeline tem ${fmt(sceneDuration)}, mas o áudio tem ${fmt(audioDuration)}. Ajuste as durações para aproximar os tempos.`
    );

    return;
  }

  patchJob({
    scenes,
    timelineApproved: true,
    sceneDuration,
    status: 'Timeline aprovada'
  });

  setLock('previewStep', false);

  $('previewButton').disabled = false;
  $('approvePreview').disabled = true;

  $('syncSummary').innerHTML = `
    <b>Áudio:</b> ${fmt(audioDuration)}<br>
    <b>Cenas:</b> ${scenes.length}<br>
    <b>Timeline:</b> ${fmt(sceneDuration)}<br>
    Agora confira a prévia 3D com a narração.
  `;

  setMessage(
    'timelineMessage',
    'Timeline aprovada. Prévia sincronizada liberada.'
  );
});

/* PRÉVIA */

$('previewButton').addEventListener('click', () => {
  clearTimeout(previewTimer);

  startPlayback(0);

  setMessage(
    'previewMessage',
    'Prévia em reprodução: áudio original + cena 3D demonstrativa.'
  );

  previewTimer = setTimeout(() => {
    stopPlayback();

    seek(Math.min(10, getPlaybackDuration()));

    $('approvePreview').disabled = false;

    setMessage(
      'previewMessage',
      'Trecho inicial concluído. Se estiver tudo certo, aprove a prévia.'
    );

  }, Math.min(10, getPlaybackDuration()) * 1000);
});

$('approvePreview').addEventListener('click', () => {
  patchJob({
    previewApproved: true,
    status: 'Prévia aprovada'
  });

  setLock('finalStep', false);

  $('finalizeJob').disabled = false;

  $('finalStatus').textContent =
    'Prévia aprovada. A estrutura está pronta para a futura etapa de exportação.';

  setMessage('previewMessage', 'Aprovação registrada.');
});

/* PRODUÇÃO FINAL */

$('finalizeJob').addEventListener('click', () => {
  setMessage(
    'finalMessage',
    'A timeline e a prévia foram aprovadas. A exportação MP4 ainda será implementada em uma próxima etapa.'
  );

  patchJob({
    status: 'Aprovado · aguardando exportador'
  });
});

$('refresh').addEventListener('click', loadJobs);

/* ABRIR EPISÓDIO EXISTENTE */

async function openJob(id) {
  const job = readJobs().find(item => item.id === id);

  if (!job) return;

  stopPlayback();
  clearTimeout(previewTimer);

  currentJobId = id;

  clearAudio();

  $('project').value = job.project || '';
  $('episode').value = job.episode || '';
  $('script').value = job.script || '';
  $('format').value = job.format || '9:16';
  $('quality').value = job.quality || 'preview';

  audioDuration = Number(job.audioDuration) || 0;

  setLock('audioStep', !job.scriptApproved);

  $('audioFile').disabled = !job.scriptApproved;
  $('analyzeAudio').disabled = !job.audioName;

  setLock('timelineStep', !job.audioAnalyzed);

  if (job.scenes?.length) {
    initTimeline(job.scenes);

    $('approveTimeline').disabled = false;
  } else {
    $('approveTimeline').disabled = true;

    if (window.TimelineEditor) {
      window.TimelineEditor.init({
        scenes: [],
        onChange: () => {}
      });
    }
  }

  setLock('previewStep', !job.timelineApproved);
  setLock('finalStep', !job.previewApproved);

  $('previewButton').disabled = !job.timelineApproved;
  $('approvePreview').disabled = true;
  $('finalizeJob').disabled = !job.previewApproved;

  $('syncSummary').textContent = job.timelineApproved
    ? `Áudio: ${fmt(audioDuration)}. Timeline: ${fmt(job.sceneDuration || 0)}.`
    : 'Aprove a timeline para liberar a prévia.';

  $('finalStatus').textContent = job.previewApproved
    ? 'Prévia aprovada. A estrutura está pronta para a futura etapa de exportação.'
    : 'Aguardando aprovação da prévia.';

  if (job.audioName) {
    try {
      const file = await audioGet(id);

      if (currentJobId !== id) return;

      if (file) {
        currentAudioUrl = URL.createObjectURL(file);

        $('audioPlayer').src = currentAudioUrl;
        $('audioPlayer').classList.remove('hidden');

        $('audioInfo').classList.remove('hidden');

        $('audioInfo').innerHTML = `
          <b>${esc(job.audioName)}</b>
          <span>${fmt(audioDuration)}</span>
        `;

        $('analyzeAudio').disabled = false;

      } else {
        setMessage(
          'audioMessage',
          'O arquivo de áudio não foi encontrado neste navegador. Envie novamente.'
        );

        $('analyzeAudio').disabled = true;
      }

    } catch (error) {
      console.error(error);

      setMessage(
        'audioMessage',
        'Não foi possível recuperar o áudio salvo.'
      );
    }
  }

  showView('new');
}

/* INICIALIZAÇÃO */

loadJobs();
loadProjects();

setLock('audioStep', true);
setLock('timelineStep', true);
setLock('previewStep', true);
setLock('finalStep', true);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(error => {
    console.warn('Service Worker não registrado:', error);
  });
}
