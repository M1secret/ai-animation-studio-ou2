
const TimelineEditor = (() => {
  let scenes = [];
  let onChange = () => {};
  let selectedIndex = 0;

  const $ = id => document.getElementById(id);

  function getScenes() {
    return scenes.map(scene => ({ ...scene }));
  }

  function getDuration() {
    return scenes.reduce(
      (total, scene) => total + (Number(scene.duration) || 0),
      0
    );
  }

  function notify() {
    render();
    onChange(getScenes());
  }

  function init(options = {}) {
    scenes = (options.scenes || []).map(scene => ({
      name: scene.name || 'Nova cena',
      action: scene.action || '',
      duration: Math.max(1, Number(scene.duration) || 5)
    }));

    onChange = options.onChange || (() => {});
    selectedIndex = 0;

    render();
  }

  function addScene() {
    scenes.push({
      name: `Cena ${scenes.length + 1}`,
      action: 'Descreva o que acontece nesta cena.',
      duration: 5
    });

    selectedIndex = scenes.length - 1;
    notify();
  }

  function removeScene(index) {
    if (scenes.length <= 1) return;

    scenes.splice(index, 1);
    selectedIndex = Math.max(
      0,
      Math.min(selectedIndex, scenes.length - 1)
    );

    notify();
  }

  function moveScene(index, direction) {
    const target = index + direction;

    if (target < 0 || target >= scenes.length) return;

    [scenes[index], scenes[target]] = [
      scenes[target],
      scenes[index]
    ];

    selectedIndex = target;
    notify();
  }

  function updateScene(index, field, value) {
    if (!scenes[index]) return;

    if (field === 'duration') {
      value = Math.max(1, Math.min(120, Number(value) || 1));
    }

    scenes[index][field] = value;
    selectedIndex = index;

    notify();
  }

  function saveCurrentScene() {
    const scene = scenes[selectedIndex];
    if (!scene) return;

    const name = $('editSceneName')?.value.trim();
    const action = $('editSceneAction')?.value.trim();
    const duration = $('editSceneDuration')?.value;

    scene.name = name || `Cena ${selectedIndex + 1}`;
    scene.action = action || '';
    scene.duration = Math.max(
      1,
      Math.min(120, Number(duration) || 1)
    );

    notify();
  }

  function selectScene(index) {
    if (!scenes[index]) return;

    selectedIndex = index;
    render();
  }

  function render() {
    const container = $('timelineScenes');
    const editor = $('sceneEditor');

    if (!container) return;

    container.innerHTML = '';

    if (!scenes.length) {
      container.innerHTML =
        '<div class="empty">Nenhuma cena adicionada.</div>';

      if (editor) editor.innerHTML = '';
      renderDuration();
      return;
    }

    scenes.forEach((scene, index) => {
      const card = document.createElement('div');

      card.className =
        'timeline-scene' +
        (index === selectedIndex ? ' selected' : '');

      card.innerHTML = `
        <div class="scene-top">
          <b>${escapeHTML(scene.name)}</b>
          <span>${Number(scene.duration)}s</span>
        </div>

        <p>${escapeHTML(scene.action)}</p>

        <div class="scene-actions">
          <button type="button" data-action="up">↑</button>
          <button type="button" data-action="down">↓</button>
          <button type="button" data-action="edit">Editar</button>
          <button type="button" data-action="delete">Excluir</button>
        </div>
      `;

      card.addEventListener('click', event => {
        const action = event.target.dataset.action;

        if (action === 'up') {
          event.stopPropagation();
          moveScene(index, -1);
          return;
        }

        if (action === 'down') {
          event.stopPropagation();
          moveScene(index, 1);
          return;
        }

        if (action === 'delete') {
          event.stopPropagation();
          removeScene(index);
          return;
        }

        selectScene(index);
      });

      container.appendChild(card);
    });

    renderEditor();
    renderDuration();
  }

  function renderEditor() {
    const editor = $('sceneEditor');
    const scene = scenes[selectedIndex];

    if (!editor || !scene) return;

    editor.innerHTML = `
      <h3>Editar cena ${selectedIndex + 1}</h3>

      <label>Nome da cena</label>
      <input
        id="editSceneName"
        value="${escapeAttribute(scene.name)}"
        maxlength="60"
      >

      <label>Descrição da ação</label>
      <textarea id="editSceneAction" rows="4">${escapeHTML(scene.action)}</textarea>

      <label>Duração em segundos</label>
      <input
        id="editSceneDuration"
        type="number"
        min="1"
        max="120"
        value="${Number(scene.duration)}"
      >

      <button type="button" id="saveScene">
        Salvar alterações
      </button>
    `;

    $('saveScene').addEventListener('click', saveCurrentScene);
  }

  function renderDuration() {
    const output = $('timelineDuration');

    if (output) {
      output.textContent = `${getDuration()} segundos`;
    }
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  function escapeAttribute(value) {
    return escapeHTML(value);
  }

  return {
    init,
    addScene,
    removeScene,
    moveScene,
    updateScene,
    getScenes,
    getDuration
  };
})();

window.TimelineEditor = TimelineEditor;

document.addEventListener('DOMContentLoaded', () => {
  const addButton = document.getElementById('addScene');

  if (addButton) {
    addButton.addEventListener('click', () => {
      TimelineEditor.addScene();
    });
  }
});
