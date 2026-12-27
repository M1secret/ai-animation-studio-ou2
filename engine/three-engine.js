
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

const host = document.getElementById('sceneViewport');
const status = document.getElementById('engineStatus');

if (host) {
 try {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x17152a);
  scene.fog = new THREE.Fog(0x17152a, 9, 22);

  const camera = new THREE.PerspectiveCamera(34, 9/16, .1, 100);
  camera.position.set(4.8, 3.2, 7.5);
  camera.lookAt(0, 1.25, 0);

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

  scene.add(new THREE.HemisphereLight(0xbccaff, 0x292039, 2));

  const key = new THREE.DirectionalLight(0xffe0b5, 3);
  key.position.set(4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  const rim = new THREE.PointLight(0x866aff, 18, 12);
  rim.position.set(-3, 3, -3);
  scene.add(rim);

  const floor = new THREE.Mesh(
   new THREE.PlaneGeometry(30, 30),
   new THREE.MeshStandardMaterial({ color: 0x25213a, roughness: .88 })
  );

  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.04;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(18, 18, 0x65518c, 0x37304e);
  grid.position.y = -.025;
  scene.add(grid);

  const avatar = new THREE.Group();
  scene.add(avatar);

  const mat = (color, rough = .65) =>
   new THREE.MeshStandardMaterial({ color, roughness: rough });

  function part(parent, w, h, d, color, x, y, z) {
   const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    mat(color)
   );

   m.position.set(x, y, z);
   m.castShadow = true;
   m.receiveShadow = true;
   parent.add(m);
   return m;
  }

  part(avatar, .78, 1.0, .42, 0x3276c9, 0, 1.48, 0);
  const head = part(avatar, .58, .58, .58, 0xd5a77c, 0, 2.3, 0);

  part(avatar, .62, .18, .62, 0x202033, 0, 2.64, 0);

  const armL = new THREE.Group();
  armL.position.set(-.49, 1.87, 0);
  avatar.add(armL);

  part(armL, .23, .78, .25, 0x3276c9, 0, -.36, 0);
  part(armL, .22, .22, .24, 0xd5a77c, 0, -.82, 0);

  const armR = new THREE.Group();
  armR.position.set(.49, 1.87, 0);
  avatar.add(armR);

  part(armR, .23, .78, .25, 0x3276c9, 0, -.36, 0);
  part(armR, .22, .22, .24, 0xd5a77c, 0, -.82, 0);

  const legL = new THREE.Group();
  legL.position.set(-.22, .98, 0);
  avatar.add(legL);

  part(legL, .29, .82, .32, 0x252b43, 0, -.4, 0);
  part(legL, .34, .18, .48, 0x9c4e39, 0, -.83, .06);

  const legR = new THREE.Group();
  legR.position.set(.22, .98, 0);
  avatar.add(legR);

  part(legR, .29, .82, .32, 0x252b43, 0, -.4, 0);
  part(legR, .34, .18, .48, 0x9c4e39, 0, -.83, .06);

  part(head, .055, .07, .025, 0x171321, -.13, 0, .3);
  part(head, .055, .07, .025, 0x171321, .13, 0, .3);

  const props = new THREE.Group();
  scene.add(props);

  for (let i = 0; i < 5; i++) {
   const orb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(.08, 0),
    new THREE.MeshStandardMaterial({
     color: 0xf6bd55,
     emissive: 0x6a3b08,
     emissiveIntensity: 1
    })
   );

   orb.position.set(
    Math.sin(i * 1.8) * 1.7,
    .5 + (i % 3) * .65,
    Math.cos(i * 1.8) * 1.1 - 1
   );

   props.add(orb);
  }

  function resize() {
   const w = host.clientWidth || 360;
   const h = host.clientHeight || 560;

   camera.aspect = w / h;
   camera.updateProjectionMatrix();
   renderer.setSize(w, h, false);
  }

  new ResizeObserver(resize).observe(host);

  window.ScenePreview = {
   available: true,

   update(time = 0, clip = {}) {
    const t = Number(time) || 0;
    const action = String(clip.action || '').toLowerCase();

    const walk = /andar|correr|fugir|caminh|run|walk/.test(action);
    const jump = /pular|salta|jump/.test(action);

    avatar.position.y = jump
     ? Math.abs(Math.sin(t * 5)) * .45
     : Math.sin(t * 2) * .025;

    avatar.rotation.y = Math.sin(t * .5) * .13;
    head.rotation.y = Math.sin(t * 1.2) * .08;

    armL.rotation.x = walk
     ? Math.sin(t * 7) * .65
     : Math.sin(t * 1.4) * .04;

    armR.rotation.x = walk
     ? -Math.sin(t * 7) * .65
     : Math.sin(t * 1.3) * .04;

    legL.rotation.x = walk ? Math.sin(t * 7) * .55 : 0;
    legR.rotation.x = walk ? -Math.sin(t * 7) * .55 : 0;

    props.rotation.y = t * .18;
    camera.position.x = 4.8 + Math.sin(t * .2) * .2;
    camera.lookAt(0, 1.25, 0);

    renderer.render(scene, camera);
   },

   render() {
    renderer.render(scene, camera);
   }
  };

  window.ScenePreview.render();

  if (status) status.textContent = 'Three.js ativo';

 } catch (err) {
  if (status) status.textContent = 'Falha ao iniciar';

  host.innerHTML =
   '<div class="engine-fallback">Não foi possível iniciar o motor 3D. Verifique a conexão e recarregue a página.</div>';

  console.error(err);
 }
}
