import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {Volume2, RotateCcw} from 'lucide-react';
import {Companion3DId} from '../../types';
import {speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';

import {playTapSound} from '../../utils/soundEffects';

export interface Companion3DInfo {
  id: Companion3DId;
  nameEn: string;
  roleEn: string;
  verseRef: string;
  greetingRu: string;
  greetingEn: string;
}

export const COMPANIONS_3D: Companion3DInfo[] = [
  {
    id: 'david',
    nameEn: 'David the Shepherd',
    roleEn: 'Golden Lyre & Psalms',
    verseRef: 'Ps 150:6',
    greetingRu: 'Всё дышащее да хвалит Господа!',
    greetingEn: 'Let everything that has breath praise the LORD!',
  },
  {
    id: 'scribe',
    nameEn: 'Ezra the Scribe',
    roleEn: 'Ancient Scroll of the Word',
    verseRef: 'John 1:1',
    greetingRu: 'В начале было Слово, и Слово было с Богом.',
    greetingEn: 'In the beginning was the Word, and the Word was with God.',
  },
  {
    id: 'dove',
    nameEn: 'Dove of Peace',
    roleEn: 'Sanctuary Lamp & Olive Branch',
    verseRef: 'John 8:12',
    greetingRu: 'Я — свет миру. Кто идёт за Мной, не будет ходить во тьме.',
    greetingEn: 'I am the light of the world. Whoever follows Me will never walk in darkness.',
  },
];

// Scratch objects outside animation loop (zero GC)
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function createStoneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#DCD6C8';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 3.5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130,120,104,0.12)' : 'rgba(255,252,244,0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createScrollTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F4E9CF';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#9C7440';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.fillStyle = '#4A3823';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('СЛОВО', 74, 62);
  ctx.fillStyle = 'rgba(74,56,35,0.65)';
  for (let y = 92; y < 224; y += 22) {
    ctx.fillRect(28, y, 200 - (y % 44), 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowDisc(radius: number): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(20, 30, 28, 0.45)');
  grad.addColorStop(0.65, 'rgba(20, 30, 28, 0.16)');
  grad.addColorStop(1, 'rgba(20, 30, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 32), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.018;
  return mesh;
}

/** 1) Composite procedural 3D character: David the Shepherd with Golden Lyre & Staff (11 parts) */
function buildDavidShepherd(stoneTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  g.name = 'david';

  const plinthMat = new THREE.MeshStandardMaterial({color: 0xffffff, map: stoneTex, roughness: 0.85, metalness: 0.05});
  const tunicMat = new THREE.MeshStandardMaterial({color: 0x145f57, roughness: 0.78, metalness: 0.05});
  const sashMat = new THREE.MeshStandardMaterial({color: 0xb87a24, roughness: 0.55, metalness: 0.2});
  const skinMat = new THREE.MeshStandardMaterial({color: 0xdca984, roughness: 0.65, metalness: 0.02});
  const hairMat = new THREE.MeshStandardMaterial({color: 0x3b281e, roughness: 0.88, metalness: 0.02});
  const woodMat = new THREE.MeshStandardMaterial({color: 0x6b4628, roughness: 0.8, metalness: 0.05});
  const goldMat = new THREE.MeshStandardMaterial({color: 0xe3ad54, roughness: 0.24, metalness: 0.88});

  // Grounded stone pedestal (bottom at y=0)
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.76, 0.26, 24), plinthMat);
  plinth.position.y = 0.13;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Flowing shepherd robe via LatheGeometry
  const robePts = [
    new THREE.Vector2(0.42, 0),
    new THREE.Vector2(0.36, 0.45),
    new THREE.Vector2(0.28, 0.95),
    new THREE.Vector2(0.31, 1.38),
    new THREE.Vector2(0.18, 1.54),
  ];
  const robe = new THREE.Mesh(new THREE.LatheGeometry(robePts, 24), tunicMat);
  robe.position.y = 0.26;
  robe.castShadow = true;
  g.add(robe);

  // Diagonal woven sash & gold waist belt
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.045, 12, 24), sashMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 1.12;
  g.add(belt);

  const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 0.72, 16, 1, false, -0.8, 3.1), sashMat);
  cloak.position.set(-0.04, 1.38, -0.04);
  cloak.castShadow = true;
  g.add(cloak);

  // Sculpted head + beard + royal shepherd circlet
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 24, 20), skinMat);
  head.position.y = 1.98;
  head.castShadow = true;
  g.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.242, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(0, 2.02, -0.02);
  g.add(hair);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.26, 16), hairMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 1.82, 0.12);
  g.add(beard);

  const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.024, 10, 24), goldMat);
  circlet.rotation.x = Math.PI / 2 - 0.12;
  circlet.position.y = 2.09;
  g.add(circlet);

  // Curved Shepherd Staff via TubeGeometry
  const staffCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, 0.26, 0.08),
    new THREE.Vector3(-0.48, 1.55, 0.1),
    new THREE.Vector3(-0.48, 2.18, 0.12),
    new THREE.Vector3(-0.34, 2.32, 0.12),
    new THREE.Vector3(-0.24, 2.16, 0.12),
  ]);
  const staff = new THREE.Mesh(new THREE.TubeGeometry(staffCurve, 28, 0.032, 10, false), woodMat);
  staff.castShadow = true;
  g.add(staff);

  // Golden Lyre (U-frame + crossbar + 4 resonant strings)
  const lyreGroup = new THREE.Group();
  lyreGroup.position.set(0.42, 1.38, 0.22);
  lyreGroup.rotation.y = -0.35;
  const lyreBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.07), goldMat);
  lyreGroup.add(lyreBase);
  const lyreCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.13, 0.04, 0),
    new THREE.Vector3(-0.2, 0.26, 0),
    new THREE.Vector3(-0.14, 0.46, 0),
  ]);
  const lyreCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.13, 0.04, 0),
    new THREE.Vector3(0.2, 0.26, 0),
    new THREE.Vector3(0.14, 0.46, 0),
  ]);
  lyreGroup.add(new THREE.Mesh(new THREE.TubeGeometry(lyreCurveL, 14, 0.025, 8, false), goldMat));
  lyreGroup.add(new THREE.Mesh(new THREE.TubeGeometry(lyreCurveR, 14, 0.025, 8, false), goldMat));
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 10), goldMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = 0.44;
  lyreGroup.add(crossbar);
  for (let i = -1.5; i <= 1.5; i += 1) {
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.4, 6), goldMat);
    str.position.set(i * 0.055, 0.24, 0);
    lyreGroup.add(str);
  }
  g.add(lyreGroup);
  g.add(createContactShadowDisc(0.88));
  return g;
}

/** 2) Composite procedural 3D character: Scribe Ezra with Unfurled Torah Scroll & Brass Lamp (10 parts) */
function buildScribeWithScroll(stoneTex: THREE.CanvasTexture, scrollTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  g.name = 'scribe';

  const plinthMat = new THREE.MeshStandardMaterial({color: 0xffffff, map: stoneTex, roughness: 0.85, metalness: 0.05});
  const robeMat = new THREE.MeshStandardMaterial({color: 0x263a5c, roughness: 0.72, metalness: 0.08});
  const trimMat = new THREE.MeshStandardMaterial({color: 0xdca54a, roughness: 0.28, metalness: 0.85});
  const skinMat = new THREE.MeshStandardMaterial({color: 0xd3a27e, roughness: 0.65, metalness: 0.02});
  const turbanMat = new THREE.MeshStandardMaterial({color: 0xede6d6, roughness: 0.85, metalness: 0.02});
  const woodMat = new THREE.MeshStandardMaterial({color: 0x5c3720, roughness: 0.65, metalness: 0.1});
  const scrollMat = new THREE.MeshStandardMaterial({color: 0xffffff, map: scrollTex, roughness: 0.82, metalness: 0.02, side: THREE.DoubleSide});

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.76, 0.26, 24), plinthMat);
  plinth.position.y = 0.13;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const robePts = [
    new THREE.Vector2(0.45, 0),
    new THREE.Vector2(0.4, 0.55),
    new THREE.Vector2(0.32, 1.1),
    new THREE.Vector2(0.34, 1.48),
    new THREE.Vector2(0.19, 1.62),
  ];
  const robe = new THREE.Mesh(new THREE.LatheGeometry(robePts, 24), robeMat);
  robe.position.y = 0.26;
  robe.castShadow = true;
  g.add(robe);

  // Gold embroidered hem ring & stole
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.025, 10, 28), trimMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.31;
  g.add(hem);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 20), skinMat);
  head.position.y = 2.02;
  head.castShadow = true;
  g.add(head);

  // Layered Scribe Turban
  const turbanBase = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.085, 14, 24), turbanMat);
  turbanBase.rotation.x = Math.PI / 2;
  turbanBase.position.y = 2.16;
  g.add(turbanBase);
  const turbanCrown = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), turbanMat);
  turbanCrown.scale.set(1, 0.72, 1);
  turbanCrown.position.y = 2.24;
  g.add(turbanCrown);

  // Silver-grey wise beard
  const beardMat = new THREE.MeshStandardMaterial({color: 0xc2bcb4, roughness: 0.9});
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 16), beardMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 1.8, 0.13);
  g.add(beard);

  // Unfurled Sacred Scroll held in front (two wooden rollers + gold finials + parchment sheet)
  const scrollGroup = new THREE.Group();
  scrollGroup.position.set(0, 1.32, 0.44);
  scrollGroup.rotation.x = -0.22;

  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), scrollMat);
  scrollGroup.add(sheet);

  [-0.32, 0.32].forEach((xPos) => {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.62, 14), woodMat);
    roller.position.x = xPos;
    roller.castShadow = true;
    scrollGroup.add(roller);
    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), trimMat);
    capTop.position.set(xPos, 0.33, 0);
    scrollGroup.add(capTop);
    const capBot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), trimMat);
    capBot.position.set(xPos, -0.33, 0);
    scrollGroup.add(capBot);
  });
  g.add(scrollGroup);
  g.add(createContactShadowDisc(0.88));
  return g;
}

/** 3) Composite procedural 3D object/companion: Dove of Peace with Olive Branch over Golden Sanctuary Lamp (10 parts) */
function buildDoveAndLantern(stoneTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  g.name = 'dove';

  const plinthMat = new THREE.MeshStandardMaterial({color: 0xffffff, map: stoneTex, roughness: 0.85, metalness: 0.05});
  const brassMat = new THREE.MeshStandardMaterial({color: 0xc99236, roughness: 0.22, metalness: 0.9});
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffd275,
    emissive: 0xff8c2b,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const doveMat = new THREE.MeshStandardMaterial({color: 0xf7f5ef, roughness: 0.42, metalness: 0.04});
  const leafMat = new THREE.MeshStandardMaterial({color: 0x2e7d55, roughness: 0.68, metalness: 0.05});
  const beakMat = new THREE.MeshStandardMaterial({color: 0xd99b43, roughness: 0.5});

  // Grounded stone plinth + fluted column
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.76, 0.26, 24), plinthMat);
  plinth.position.y = 0.13;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.72, 16), plinthMat);
  column.position.y = 0.62;
  column.castShadow = true;
  g.add(column);

  // Brass Oil Lamp (Lathe bowl + glowing flame)
  const lampPts = [
    new THREE.Vector2(0.12, 0),
    new THREE.Vector2(0.34, 0.14),
    new THREE.Vector2(0.38, 0.24),
    new THREE.Vector2(0.24, 0.3),
  ];
  const lampBody = new THREE.Mesh(new THREE.LatheGeometry(lampPts, 24), brassMat);
  lampBody.position.y = 0.98;
  lampBody.castShadow = true;
  g.add(lampBody);

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 12), flameMat);
  flame.position.set(0.26, 1.34, 0);
  g.add(flame);

  // Sculpted Dove of Peace hovering gracefully above the lantern
  const doveGroup = new THREE.Group();
  doveGroup.name = 'dove_actor';
  doveGroup.position.set(0, 1.92, 0);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 18), doveMat);
  torso.scale.set(0.95, 0.78, 1.45);
  torso.castShadow = true;
  doveGroup.add(torso);

  const doveHead = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), doveMat);
  doveHead.position.set(0, 0.22, 0.34);
  doveGroup.add(doveHead);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.12, 10), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.2, 0.5);
  doveGroup.add(beak);

  // Spread sculpted wings (ExtrudeGeometry with smooth bevel)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.38, 0.34, 0.82, 0.16);
  wingShape.quadraticCurveTo(0.54, -0.06, 0.28, -0.14);
  wingShape.lineTo(0, -0.08);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2});
  const wingR = new THREE.Mesh(wingGeo, doveMat);
  wingR.position.set(0.14, 0.08, 0.05);
  wingR.rotation.set(-0.22, -0.25, 0.32);
  wingR.castShadow = true;
  doveGroup.add(wingR);

  const wingL = new THREE.Mesh(wingGeo, doveMat);
  wingL.scale.x = -1;
  wingL.position.set(-0.14, 0.08, 0.05);
  wingL.rotation.set(-0.22, 0.25, -0.32);
  wingL.castShadow = true;
  doveGroup.add(wingL);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.34), doveMat);
  tail.position.set(0, -0.04, -0.44);
  tail.rotation.x = -0.2;
  doveGroup.add(tail);

  // Olive branch in beak
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.32, 6), leafMat);
  stem.rotation.z = Math.PI / 2 - 0.2;
  stem.position.set(0.08, 0.16, 0.54);
  doveGroup.add(stem);
  [-0.04, 0.06, 0.16].forEach((lx, idx) => {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), leafMat);
    leaf.scale.set(1.4, 0.5, 0.7);
    leaf.position.set(lx, 0.14 + (idx % 2) * 0.04, 0.56);
    doveGroup.add(leaf);
  });

  g.add(doveGroup);
  g.add(createContactShadowDisc(0.88));
  return g;
}

interface Props {
  compact?: boolean;
}

export const BiblicalThreeScene: React.FC<Props> = ({compact = false}) => {
  const {settings, updateSettings} = useApp();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const selectedRef = useRef<Companion3DId>(settings.selectedCompanion3D);
  const themeRef = useRef<'light' | 'dark'>(settings.theme);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);
  const onSelectRef = useRef<(id: Companion3DId) => void>(() => {});
  const [speaking, setSpeaking] = useState(false);

  const activeInfo = COMPANIONS_3D.find((c) => c.id === settings.selectedCompanion3D) ?? COMPANIONS_3D[0];

  onSelectRef.current = (id: Companion3DId) => {
    updateSettings({selectedCompanion3D: id});
  };

  useEffect(() => {
    selectedRef.current = settings.selectedCompanion3D;
    requestRenderRef.current?.();
  }, [settings.selectedCompanion3D]);

  useEffect(() => {
    themeRef.current = settings.theme;
    requestRenderRef.current?.();
  }, [settings.theme]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software-WebGL detection from GPU renderer string (never UA)
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(220, container.clientHeight);

    const scene = new THREE.Scene();
    const bgHex = themeRef.current === 'dark' ? 0x161d19 : 0xf7f1e4;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 9, 22);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    camera.position.set(0, 2.35, 6.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Mandatory Studio Environment Reflections on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // Warm/Cool studio 3-point lighting
    const hemi = new THREE.HemisphereLight(0xd9e9f5, 0x8a7965, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.1);
    keyLight.position.set(4.5, 6.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7cc8be, 0.85);
    rimLight.position.set(-4.5, 3.2, -3.5);
    scene.add(rimLight);

    // Ground courtyard platform (offset below contact shadows so zero Z-fighting)
    const stoneTex = createStoneTexture();
    stoneTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const scrollTex = createScrollTexture();
    scrollTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 6.0, 0.2, 48),
      new THREE.MeshStandardMaterial({
        color: themeRef.current === 'dark' ? 0x222c26 : 0xefe6d4,
        roughness: 0.9,
        metalness: 0.04,
      })
    );
    floor.position.y = -0.1;
    floor.receiveShadow = true;
    scene.add(floor);

    // Subtle brass sanctuary ring inlay on floor (offset +0.008 on Y)
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 3.28, 64),
      new THREE.MeshStandardMaterial({color: 0xb87a24, roughness: 0.35, metalness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1})
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.008;
    scene.add(floorRing);

    // Build all 3 Composite Procedural Biblical 3D Characters/Objects
    const david = buildDavidShepherd(stoneTex);
    david.position.set(-2.35, 0, 0.1);
    david.rotation.y = 0.24;

    const scribe = buildScribeWithScroll(stoneTex, scrollTex);
    scribe.position.set(0, 0, -0.25);

    const dove = buildDoveAndLantern(stoneTex);
    dove.position.set(2.35, 0, 0.1);
    dove.rotation.y = -0.24;

    scene.add(david, scribe, dove);

    const actorMap: Record<Companion3DId, THREE.Group> = {david, scribe, dove};
    const focusX: Record<Companion3DId, number> = {david: -2.35, scribe: 0, dove: 2.35};

    // Selection highlight ring beneath active companion
    const selectRing = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 0.86, 40),
      new THREE.MeshStandardMaterial({color: 0xe3ad54, emissive: 0xb87a24, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.7})
    );
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.set(focusX[selectedRef.current], 0.025, actorMap[selectedRef.current].position.z);
    scene.add(selectRing);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minDistance = 3.4;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minPolarAngle = 0.35;
    controls.target.set(0, 1.25, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;

    let userInteracting = false;
    let needsCameraGlide = false;
    let lastSelected: Companion3DId = selectedRef.current;

    controls.addEventListener('start', () => {
      userInteracting = true;
      needsCameraGlide = false;
    });
    controls.addEventListener('end', () => {
      userInteracting = false;
    });

    // Click raycasting on the 3 biblical companions
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([david, scribe, dove], true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && obj.parent && obj.parent !== scene) obj = obj.parent;
        if (obj && (obj.name === 'david' || obj.name === 'scribe' || obj.name === 'dove')) {
          onSelectRef.current(obj.name);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Coalesced on-demand renderer with software-WebGL fence pacing
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTimeMs = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function applyThemeAndSelection(dt: number): boolean {
      const targetHex = themeRef.current === 'dark' ? 0x161d19 : 0xf7f1e4;
      const curBg = scene.background as THREE.Color;
      if (curBg.getHex() !== targetHex) {
        curBg.setHex(targetHex);
        if (scene.fog instanceof THREE.Fog) scene.fog.color.setHex(targetHex);
        (floor.material as THREE.MeshStandardMaterial).color.setHex(
          themeRef.current === 'dark' ? 0x222c26 : 0xefe6d4
        );
      }

      if (lastSelected !== selectedRef.current) {
        lastSelected = selectedRef.current;
        needsCameraGlide = true;
      }

      const activeGroup = actorMap[selectedRef.current];
      selectRing.position.x = THREE.MathUtils.damp(selectRing.position.x, activeGroup.position.x, 7, dt);
      selectRing.position.z = THREE.MathUtils.damp(selectRing.position.z, activeGroup.position.z, 7, dt);

      let stillMoving = Math.abs(selectRing.position.x - activeGroup.position.x) > 0.01;

      if (needsCameraGlide && !userInteracting) {
        _targetLook.set(activeGroup.position.x * 0.55, 1.25, 0);
        _targetPos.set(activeGroup.position.x * 0.65, 2.25, 5.9);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 5, dt);
        if (camera.position.distanceTo(_targetPos) < 0.04) {
          needsCameraGlide = false;
        } else {
          stillMoving = true;
        }
      }

      return stillMoving;
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const nowMs = performance.now();
        const dt = Math.min(0.05, Math.max(0.004, (nowMs - lastTimeMs) * 0.001));
        lastTimeMs = nowMs;
        const keepGliding = applyThemeAndSelection(dt);
        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || keepGliding) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    resetCamRef.current = () => {
      needsCameraGlide = false;
      camera.position.set(0, 2.35, 6.4);
      controls.target.set(0, 1.25, 0);
      requestRender();
    };

    controls.addEventListener('change', requestRender);

    const onResize = () => {
      if (!container || disposed) return;
      const w = Math.max(280, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      envRT.dispose();
      stoneTex.dispose();
      scrollTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleSpeakGreeting = () => {
    setSpeaking(true);
    speakRussian(activeInfo.greetingRu, {
      engine: settings.ttsEngine,
      geminiVoice: settings.geminiVoice,
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
      onEnd: () => setSpeaking(false),
    });
  };

  return (
    <section
      aria-label="Interactive 3D Biblical Companions Gallery"
      className="w-full surface-card overflow-hidden"
      data-testid="biblical-three-scene"
      data-companion={settings.selectedCompanion3D}
    >
      {/* Clean Unobstructed WebGL Viewport */}
      <div className="relative w-full">
        <div
          ref={mountRef}
          className={`w-full ${compact ? 'h-[240px]' : 'h-[250px] sm:h-[310px]'} cursor-grab active:cursor-grabbing`}
        />
        <button
          type="button"
          onClick={() => {
            playTapSound();
            resetCamRef.current?.();
          }}
          aria-label="Reset 3D camera view"
          className="absolute top-3 right-3 p-2 rounded-xl bg-[#FFFDF8]/95 dark:bg-[#1A231E]/95 border border-[#E7DEC9] dark:border-[#2C3A32] text-[#4F5B52] dark:text-[#B1BDB4] hover:text-[#2D6A4F] transition cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Unified Footer Dock Below Canvas */}
      <div className="p-3.5 sm:px-5 sm:py-4 border-t border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B766C] dark:text-[#98A69C]">
            <span className="font-semibold text-[#2D6A4F] dark:text-[#66BA93]">{activeInfo.nameEn}</span>
            <span aria-hidden="true">·</span>
            <span>{activeInfo.roleEn}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-medium">{activeInfo.verseRef}</span>
          </div>
          <p className="font-serif text-sm sm:text-[15px] text-[#222B24] dark:text-[#F4EFE6] mt-0.5 leading-snug">
            “{activeInfo.greetingRu}”
          </p>
          <p className="text-xs italic text-[#6B766C] dark:text-[#98A69C] mt-0.5">
            “{activeInfo.greetingEn}”
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 flex-wrap" role="tablist" aria-label="Choose 3D companion">
            {COMPANIONS_3D.map((c) => {
              const active = settings.selectedCompanion3D === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playTapSound();
                    updateSettings({selectedCompanion3D: c.id});
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                    active
                      ? 'bg-[#2D6A4F] text-white dark:bg-[#3A8A67]'
                      : 'text-[#4F5B52] dark:text-[#B1BDB4] bg-[#F7F1E4] dark:bg-[#151C18] hover:bg-[#EFE6D4] dark:hover:bg-[#222C26]'
                  }`}
                >
                  {c.nameEn}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              handleSpeakGreeting();
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#F3ECD9] hover:bg-[#E7DEC9] dark:bg-[#222C26] dark:hover:bg-[#2D3A32] text-[#222B24] dark:text-[#F4EFE6] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
            <span>{speaking ? 'Speaking...' : 'Listen in Russian'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
