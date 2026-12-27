
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

const host = document.getElementById('sceneViewport');
const status = document.getElementById('engineStatus');

if (host) {
  try {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x17152a);
    scene.fog = new THREE.Fog(0x17152a, 12, 45);

    const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.1, 500);
    camera.position.set(0, 2.8, 6.8);
    camera.lookAt(0, 1.35, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'low-power'
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(host.clientWidth || 360, host.clientHeight || 560);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    // ILUMINAÇÃO
    scene.add(new THREE.HemisphereLight(0xc5d4ff, 0x292039, 2));

    const key = new THREE.DirectionalLight(0xffe0b5, 3);
    key.position.set(4, 7, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    const rim = new THREE.PointLight(0x866aff, 16, 14);
    rim.position.set(-3, 3, -3);
    scene.add(rim);

    // CENÁRIO
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 300),
      new THREE.MeshStandardMaterial({
        color: 0x25213a,
        roughness: 0.9
      })
    );

    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.04, 140);
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(18, 18, 0x65518c, 0x37304e);
    grid.position.y = -0.025;
    scene.add(grid);

    // MATERIAIS
    function material(color, roughness = 0.65) {
      return new THREE.MeshStandardMaterial({
        color,
        roughness
      });
    }

    const skin = material(0xd5a77c);
    const shirt = material(0x3276c9);
    const pants = material(0x252b43);
    const shoes = material(0x9c4e39);
    const hair = material(0x202033);
    const eyeMat = material(0x171321);
    const mouthMat = material(0x592d35);

    // CRIADOR DE PEÇAS
    function box(parent, w, h, d, mat, x = 0, y = 0, z = 0) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        mat
      );

      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);

      return mesh;
    }

    // PERSONAGEM
    const avatar = new THREE.Group();
    scene.add(avatar);

    // TRONCO
    const torso = new THREE.Group();
    torso.position.y = 1.42;
    avatar.add(torso);

    box(torso, 0.82, 0.92, 0.42, shirt);

    // CABEÇA
    const neck = new THREE.Group();
    neck.position.set(0, 0.56, 0);
    torso.add(neck);

    box(neck, 0.59, 0.59, 0.59, skin, 0, 0.3, 0);

    // CABELO
    box(neck, 0.62, 0.19, 0.64, hair, 0, 0.62, -0.015);
    box(neck, 0.18, 0.17, 0.15, hair, -0.21, 0.57, 0.18);
    box(neck, 0.18, 0.17, 0.15, hair, 0.04, 0.61, 0.22);

    // OLHOS
    box(neck, 0.065, 0.075, 0.025, eyeMat, -0.14, 0.32, 0.303);
    box(neck, 0.065, 0.075, 0.025, eyeMat, 0.14, 0.32, 0.303);

    // BOCA
    const mouth = new THREE.Group();
    mouth.position.set(0, 0.17, 0.31);
    neck.add(mouth);

    box(mouth, 0.12, 0.025, 0.025, mouthMat);

    // BRAÇOS ARTICULADOS
    function createArm(x) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.35, 0);
      torso.add(pivot);

      box(pivot, 0.25, 0.65, 0.27, shirt, 0, -0.31, 0);
      box(pivot, 0.23, 0.22, 0.25, skin, 0, -0.72, 0);

      return pivot;
    }

    const armL = createArm(-0.51);
    const armR = createArm(0.51);

    // PERNAS ARTICULADAS
    function createLeg(x) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.96, 0);
      avatar.add(pivot);

      box(pivot, 0.31, 0.72, 0.33, pants, 0, -0.36, 0);
      box(pivot, 0.35, 0.19, 0.48, shoes, 0, -0.77, 0.07);

      return pivot;
    }

    const legL = createLeg(-0.22);
    const legR = createLeg(0.22);

    // OBJETOS DO CENÁRIO
    const props = new THREE.Group();
    scene.add(props);

    for (let i = 0; i < 5; i++) {
      const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.08, 0),
        new THREE.MeshStandardMaterial({
          color: 0xf6bd55,
          emissive: 0x6a3b08,
          emissiveIntensity: 1
        })
      );

      orb.position.set(
        Math.sin(i * 1.8) * 1.7,
        0.5 + (i % 3) * 0.65,
        Math.cos(i * 1.8) * 1.1 - 1
      );

      props.add(orb);
    }

    // REDIMENSIONAMENTO
    function resize() {
      const w = host.clientWidth || 360;
      const h = host.clientHeight || 560;

      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }

    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(resize).observe(host);
    } else {
      window.addEventListener('resize', resize);
    }

    // SISTEMA DE ANIMAÇÃO
    let currentAction = 'idle';
    let lastUpdate = 0;
    let lastTimelineTime = 0;
    let travelDistance = 0;

    const smooth = (current, target, speed, delta) => {
      return THREE.MathUtils.damp(current, target, speed, delta);
    };

    // IDENTIFICADOR DE AÇÕES
    function identifyAction(clip) {
      const raw = [
        clip.action,
        clip.name,
        clip.description,
        clip.title
      ].filter(Boolean).join(' ').toLowerCase();

      if (/acenar|tchau|wave/.test(raw)) return 'wave';
      if (/conversar|falar|dialog|talk/.test(raw)) return 'talk';
      if (/reagir|assust|surpres|medo|react/.test(raw)) return 'react';
      if (/pular|salta|jump/.test(raw)) return 'jump';
      if (/correr|fugir|run|sprint/.test(raw)) return 'run';
      if (/andar|caminh|walk/.test(raw)) return 'walk';

      return 'idle';
    }

    // ANIMAÇÃO CORPORAL
    function updateAnimation(t, action, delta) {
      const moving = action === 'walk' || action === 'run';
      const running = action === 'run';

      const speed = running ? 11 : 7;
      const swing = running ? 0.9 : 0.58;

      const cycle = Math.sin(t * speed);
      const bob = moving
        ? Math.abs(Math.sin(t * speed)) * (running ? 0.09 : 0.045)
        : 0;

      let targetArmL = 0;
      let targetArmR = 0;
      let targetLegL = 0;
      let targetLegR = 0;
      let targetHeadX = 0;
      let targetHeadY = 0;
      let targetBodyZ = 0;
      let targetMouth = 0;
      let targetJump = 0;

      if (moving) {
        targetArmL = cycle * swing;
        targetArmR = -cycle * swing;
        targetLegL = -cycle * swing;
        targetLegR = cycle * swing;
        targetBodyZ = running ? -0.1 : 0;
      }

      if (action === 'jump') {
        targetArmL = -2.3;
        targetArmR = -2.3;
        targetJump = Math.abs(Math.sin(t * 3.5)) * 0.65;
      }

      if (action === 'talk') {
        targetArmR = Math.sin(t * 3) * 0.35 - 0.4;
        targetArmL = Math.sin(t * 2.4) * 0.18;
        targetHeadY = Math.sin(t * 1.8) * 0.12;
        targetMouth = Math.abs(Math.sin(t * 9));
      }

      if (action === 'wave') {
        targetArmR = -2.7 + Math.sin(t * 8) * 0.35;
        targetHeadY = -0.12;
      }

      if (action === 'react') {
        targetArmL = -1.5;
        targetArmR = 1.5;
        targetHeadX = -0.18;
        targetJump = Math.abs(Math.sin(t * 4)) * 0.12;
      }

      // BRAÇOS
      armL.rotation.x = smooth(armL.rotation.x, targetArmL, 9, delta);
      armR.rotation.x = smooth(armR.rotation.x, targetArmR, 9, delta);

      // PERNAS
      legL.rotation.x = smooth(legL.rotation.x, targetLegL, 10, delta);
      legR.rotation.x = smooth(legR.rotation.x, targetLegR, 10, delta);

      // CABEÇA
      neck.rotation.x = smooth(neck.rotation.x, targetHeadX, 6, delta);
      neck.rotation.y = smooth(neck.rotation.y, targetHeadY, 6, delta);

      // TRONCO
      torso.rotation.z = smooth(torso.rotation.z, targetBodyZ, 7, delta);

      torso.rotation.x = smooth(
        torso.rotation.x,
        moving ? Math.sin(t * speed * 2) * 0.025 : 0,
        5,
        delta
      );

      // MOVIMENTO VERTICAL
      avatar.position.y = smooth(
        avatar.position.y,
        bob + targetJump,
        10,
        delta
      );

      // BOCA
      mouth.scale.y = smooth(
        mouth.scale.y,
        action === 'talk' ? 0.5 + targetMouth : 0.3,
        14,
        delta
      );

      // REPOUSO NATURAL
      if (action === 'idle') {
        torso.rotation.x = Math.sin(t * 1.5) * 0.018;
        neck.rotation.y += Math.sin(t * 1.2) * 0.001;
      }
    }

    // CÂMERA QUE ACOMPANHA O PERSONAGEM
    function updateCamera(t, action, delta) {
      let targetY = 2.8;
      let targetZ = 6.8;
      let targetFov = 38;

      if (action === 'run' || action === 'walk') {
        targetZ = 7.5;
      }

      if (action === 'talk' || action === 'wave') {
        targetZ = 5.9;
        targetFov = 34;
      }

      if (action === 'react' || action === 'jump') {
        targetY = 3.1;
        targetZ = 6.2;
      }

      camera.position.y = smooth(
        camera.position.y,
        targetY,
        3,
        delta
      );

      camera.position.z = smooth(
        camera.position.z,
        avatar.position.z + targetZ,
        3,
        delta
      );

      camera.position.x = smooth(
        camera.position.x,
        avatar.position.x + Math.sin(t * 0.25) * 0.12,
        3,
        delta
      );

      camera.fov = smooth(camera.fov, targetFov, 3, delta);
      camera.updateProjectionMatrix();

      camera.lookAt(
        avatar.position.x,
        1.4,
        avatar.position.z
      );
    }

    // DESLOCAMENTO REAL
    function updateMovement(action, delta) {
      let speed = 0;

      if (action === 'walk') speed = 0.8;
      if (action === 'run') speed = 1.5;

      travelDistance += speed * delta;

      avatar.position.z = travelDistance;

      // O grid acompanha o personagem
      grid.position.z = Math.floor(travelDistance / 18) * 18;
    }

    // API DO MOTOR
    window.ScenePreview = {
      available: true,

      update(time = 0, clip = {}) {
        const t = Number(time) || 0;

        const now = performance.now() / 1000;

        const delta = lastUpdate
          ? Math.min(now - lastUpdate, 0.05)
          : 0.016;

        lastUpdate = now;

        // REINICIA O DESLOCAMENTO QUANDO A TIMELINE VOLTA AO INÍCIO
        if (t < lastTimelineTime - 0.5) {
          travelDistance = 0;
          avatar.position.z = 0;
        }

        lastTimelineTime = t;

        const action = identifyAction(clip);
        currentAction = action;

        // DESLOCAMENTO
        updateMovement(currentAction, delta);

        // ANIMAÇÃO
        updateAnimation(t, currentAction, delta);

        // CÂMERA
        updateCamera(t, currentAction, delta);

        // CENÁRIO
        props.rotation.y = t * 0.18;

        renderer.render(scene, camera);
      },

      render() {
        renderer.render(scene, camera);
      },

      setAction(action) {
        currentAction = identifyAction({ action });
      },

      getAction() {
        return currentAction;
      },

      reset() {
        travelDistance = 0;
        lastTimelineTime = 0;
        avatar.position.set(0, 0, 0);
        grid.position.z = 0;
        renderer.render(scene, camera);
      }
    };

    window.ScenePreview.update(0, { action: 'idle' });

    if (status) {
      status.textContent = 'Motor 3D ativo • Animação com deslocamento';
    }

  } catch (err) {
    if (status) {
      status.textContent = 'Falha ao iniciar';
    }

    host.innerHTML =
      '<div class="engine-fallback">Não foi possível iniciar o motor 3D. Verifique a conexão e recarregue a página.</div>';

    console.error(err);
  }
}
