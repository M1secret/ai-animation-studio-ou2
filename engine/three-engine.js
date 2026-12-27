
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

const host = document.getElementById('sceneViewport');
const status = document.getElementById('engineStatus');

if (host) {
  try {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x17152a);
    scene.fog = new THREE.Fog(0x17152a, 12, 65);

    const camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.1, 100);
    camera.position.set(0, 2.8, 7.5);
    camera.lookAt(0, 1.4, 0);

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
    const world = new THREE.Group();
    scene.add(world);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 300),
      new THREE.MeshStandardMaterial({
        color: 0x25213a,
        roughness: 0.9
      })
    );

    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.04, -140);
    floor.receiveShadow = true;
    world.add(floor);

    // LINHAS DO CHÃO
    const grid = new THREE.GridHelper(18, 18, 0x65518c, 0x37304e);
    grid.position.y = -0.025;
    world.add(grid);

    // MARCADORES PARA DAR SENSAÇÃO DE PROFUNDIDADE
    const markers = [];

    for (let i = 0; i < 30; i++) {
      const marker = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.025, 0.8),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0x65518c : 0x37304e
        })
      );

      marker.position.set(
        i % 2 === 0 ? -2.2 : 2.2,
        0,
        -i * 8
      );

      world.add(marker);
      markers.push(marker);
    }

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

    // BRAÇOS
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

    // PERNAS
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

    // OBJETOS DECORATIVOS
    const props = new THREE.Group();
    scene.add(props);

    for (let i = 0; i < 12; i++) {
      const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.08, 0),
        new THREE.MeshStandardMaterial({
          color: 0xf6bd55,
          emissive: 0x6a3b08,
          emissiveIntensity: 1
        })
      );

      orb.position.set(
        Math.sin(i * 1.8) * 2.5,
        0.5 + (i % 3) * 0.65,
        -i * 7 - 5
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
    let walkPhase = 0;

    const smooth = (current, target, speed, delta) => {
      return THREE.MathUtils.damp(current, target, speed, delta);
    };

    // IDENTIFICA A AÇÃO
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

    // MOVIMENTO DO PERSONAGEM
    function updateAnimation(t, action, delta) {
      const moving = action === 'walk' || action === 'run';
      const running = action === 'run';

      const speed = running ? 10 : 7;
      const swing = running ? 0.85 : 0.55;

      if (moving) {
        walkPhase += speed * delta;
      }

      const cycle = Math.sin(walkPhase);
      const opposite = Math.sin(walkPhase + Math.PI);

      const bob = moving
        ? Math.abs(Math.sin(walkPhase * 2)) * 0.045
        : 0;

      let targetArmL = 0;
      let targetArmR = 0;
      let targetLegL = 0;
      let targetLegR = 0;
      let targetHeadX = 0;
      let targetHeadY = 0;
      let targetJump = 0;
      let targetBodyZ = 0;

      if (moving) {
        targetArmL = cycle * swing;
        targetArmR = opposite * swing;

        targetLegL = opposite * swing;
        targetLegR = cycle * swing;

        targetBodyZ = running ? -0.07 : 0;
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
        mouth.scale.y = 0.5 + Math.abs(Math.sin(t * 9));
      } else {
        mouth.scale.y = smooth(mouth.scale.y, 0.3, 14, delta);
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

      armL.rotation.x = smooth(armL.rotation.x, targetArmL, 9, delta);
      armR.rotation.x = smooth(armR.rotation.x, targetArmR, 9, delta);

      legL.rotation.x = smooth(legL.rotation.x, targetLegL, 10, delta);
      legR.rotation.x = smooth(legR.rotation.x, targetLegR, 10, delta);

      neck.rotation.x = smooth(neck.rotation.x, targetHeadX, 6, delta);
      neck.rotation.y = smooth(neck.rotation.y, targetHeadY, 6, delta);

      torso.rotation.z = smooth(torso.rotation.z, targetBodyZ, 7, delta);

      torso.rotation.x = smooth(
        torso.rotation.x,
        moving ? Math.sin(walkPhase * 2) * 0.025 : 0,
        5,
        delta
      );

      avatar.position.y = smooth(
        avatar.position.y,
        bob + targetJump,
        10,
        delta
      );

      if (action === 'idle') {
        torso.rotation.x = Math.sin(t * 1.5) * 0.018;
      }
    }

    // CENÁRIO SE MOVENDO PARA TRÁS
    function updateWorld(action, delta) {
      let speed = 0;

      if (action === 'walk') speed = 0.8;
      if (action === 'run') speed = 1.5;

      travelDistance += speed * delta;

      // Movimento contínuo dos objetos do cenário
      world.position.z = travelDistance % 8;

      props.position.z = travelDistance % 7;

      // Marcadores são reposicionados para manter o cenário contínuo
      markers.forEach(marker => {
        const relativeZ = marker.position.z + world.position.z;

        if (relativeZ > 8) {
          marker.position.z -= 240;
        }
      });
    }

    // CÂMERA FIXA
    function updateCamera(t, action, delta) {
      let targetY = 2.8;
      let targetZ = 7.5;
      let targetFov = 38;

      if (action === 'talk' || action === 'wave') {
        targetZ = 6.2;
        targetFov = 34;
      }

      if (action === 'react' || action === 'jump') {
        targetY = 3.1;
        targetZ = 7;
      }

      camera.position.x = smooth(camera.position.x, 0, 5, delta);
      camera.position.y = smooth(camera.position.y, targetY, 3, delta);
      camera.position.z = smooth(camera.position.z, targetZ, 3, delta);

      camera.fov = smooth(camera.fov, targetFov, 3, delta);
      camera.updateProjectionMatrix();

      camera.lookAt(0, 1.4, 0);
    }

    // MOTOR PRINCIPAL
    window.ScenePreview = {
      available: true,

      update(time = 0, clip = {}) {
        const t = Number(time) || 0;

        const now = performance.now() / 1000;
        const delta = lastUpdate
          ? Math.min(now - lastUpdate, 0.05)
          : 0.016;

        lastUpdate = now;

        // REINICIA AO VOLTAR AO INÍCIO DA TIMELINE
        if (t < lastTimelineTime - 0.5) {
          travelDistance = 0;
          walkPhase = 0;
          world.position.z = 0;
          props.position.z = 0;

          markers.forEach((marker, i) => {
            marker.position.z = -i * 8;
          });
        }

        lastTimelineTime = t;

        currentAction = identifyAction(clip);

        updateWorld(currentAction, delta);
        updateAnimation(t, currentAction, delta);
        updateCamera(t, currentAction, delta);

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
        walkPhase = 0;
        lastTimelineTime = 0;

        world.position.z = 0;
        props.position.z = 0;
        avatar.position.set(0, 0, 0);

        markers.forEach((marker, i) => {
          marker.position.z = -i * 8;
        });

        renderer.render(scene, camera);
      }
    };

    window.ScenePreview.update(0, { action: 'idle' });

    if (status) {
      status.textContent = 'Motor 3D ativo • Cenário contínuo';
    }

  } catch (err) {
    if (status) status.textContent = 'Falha ao iniciar';

    host.innerHTML =
      '<div class="engine-fallback">Não foi possível iniciar o motor 3D. Verifique a conexão e recarregue a página.</div>';

    console.error(err);
  }
}
