'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Organization } from '@/types/crm';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  ArrowDown,
  ArrowUp,
  Camera,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Maximize2,
  RotateCcw,
  ShoppingCart,
  Trash2,
  Type,
  Video,
} from 'lucide-react';

interface MugPreset {
  id: 'classic-330' | 'full-330' | 'coffee-170' | 'big-420';
  name: string;
  volume: string;
  widthMm: number;
  heightMm: number;
  radius: number;
  height: number;
  printHeightRatio: number;
  printGapAngle: number;
}

const MUG_PRESETS: MugPreset[] = [
  {
    id: 'classic-330',
    name: 'Кружка звичайна',
    volume: '330 мл',
    widthMm: 210,
    heightMm: 95,
    radius: 1.0,
    height: 2.32,
    printHeightRatio: 0.96,
    printGapAngle: 0.56,
  },
  {
    id: 'full-330',
    name: 'Повна запечатка',
    volume: '330 мл',
    widthMm: 210,
    heightMm: 95,
    radius: 1.0,
    height: 2.32,
    printHeightRatio: 0.98,
    printGapAngle: 0.34,
  },
  {
    id: 'coffee-170',
    name: 'Кавова чашка',
    volume: '170 мл',
    widthMm: 180,
    heightMm: 70,
    radius: 0.88,
    height: 1.72,
    printHeightRatio: 0.955,
    printGapAngle: 0.56,
  },
  {
    id: 'big-420',
    name: 'Велика кружка',
    volume: '420 мл',
    widthMm: 210,
    heightMm: 115,
    radius: 1.04,
    height: 2.82,
    printHeightRatio: 0.96,
    printGapAngle: 0.52,
  },
];

const COLOR_SWATCHES = [
  '#7f1d1d',
  '#dc2626',
  '#ea580c',
  '#fbcfe8',
  '#eab308',
  '#65a30d',
  '#0284c7',
  '#3b82f6',
  '#15803d',
  '#312e81',
  '#94a3b8',
  '#111827',
];

const STATIC_ANGLES = [45, 90, 120, 240, 270, 315];

interface WrapLayerBase {
  id: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
}

interface ImageLayer extends WrapLayerBase {
  type: 'image';
  name: string;
  src: string;
  img: HTMLImageElement;
  aspect: number;
}

interface TextLayer extends WrapLayerBase {
  type: 'text';
  text: string;
  color: string;
  fontFamily: string;
  bold: boolean;
}

type WrapLayer = ImageLayer | TextLayer;

/**
 * Builds a realistic ceramic 330ml mug C-handle with authentic keyhole-curved
 * attachment hooks that hug the mug cylinder cleanly (zero butt-joint look).
 */
function buildCeramicHandleGroup(
  radius: number,
  height: number,
  material: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const hSpan = height * 0.34;
  const reach = radius * 0.76;

  // Clean, continuous ceramic C-handle curve entering the mug wall horizontally
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-radius + 0.04, hSpan, 0),
    new THREE.Vector3(-radius - 0.20, hSpan + 0.02, 0),
    new THREE.Vector3(-radius - 0.52, hSpan * 0.84, 0),
    new THREE.Vector3(-radius - reach * 0.96, hSpan * 0.38, 0),
    new THREE.Vector3(-radius - reach, 0, 0),
    new THREE.Vector3(-radius - reach * 0.96, -hSpan * 0.38, 0),
    new THREE.Vector3(-radius - 0.52, -hSpan * 0.84, 0),
    new THREE.Vector3(-radius - 0.20, -hSpan - 0.02, 0),
    new THREE.Vector3(-radius + 0.04, -hSpan, 0),
  ]);

  const tubularSegments = 80;
  const radialSegments = 32;
  const points = curve.getSpacedPoints(tubularSegments);
  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= tubularSegments; i++) {
    tangents.push(curve.getTangentAt(i / tubularSegments).normalize());
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const B = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const P = points[i];
    const T = tangents[i];
    const localN = new THREE.Vector3().crossVectors(B, T).normalize();

    const halfThickXY = 0.084;
    const halfWidthZ = 0.138;

    // Gentle, long-range ceramic fillet at top (t->0) and bottom (t->1) mounts
    const distFromEnd = Math.min(t, 1 - t);
    const mountBlend = Math.max(0, 1 - distFromEnd / 0.22);
    const smoothMount = mountBlend * mountBlend * (3 - 2 * mountBlend);

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const phi = v * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const sqCos = Math.sign(cosP) * Math.pow(Math.abs(cosP), 0.9);
      const sqSin = Math.sign(sinP) * Math.pow(Math.abs(sinP), 0.86);

      const innerSide = Math.max(0, t < 0.5 ? -sqCos * Math.sign(localN.y || 1) : -sqCos * Math.sign(-(localN.y || -1)));
      const radialThick = halfThickXY * (1 + smoothMount * innerSide * 0.28);
      const widthZ = halfWidthZ * (1 + smoothMount * 0.08);

      const offset = new THREE.Vector3()
        .addScaledVector(localN, sqCos * radialThick)
        .addScaledVector(B, sqSin * widthZ);

      const vertex = new THREE.Vector3().copy(P).add(offset);

      // Conform handle ends to the cylindrical curvature of the mug wall
      if (smoothMount > 0) {
        const cylWrap = (vertex.z * vertex.z) / (2 * radius);
        vertex.x += cylWrap * smoothMount * 0.85;
      }

      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(t, v);
    }
  }

  // Outward-facing CCW triangle winding
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = (i + 1) * (radialSegments + 1) + (j + 1);
      const d = i * (radialSegments + 1) + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const handleGeo = new THREE.BufferGeometry();
  handleGeo.setIndex(indices);
  handleGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  handleGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  handleGeo.computeVertexNormals();
  group.add(new THREE.Mesh(handleGeo, material));

  return group;
}

export default function Mug3DClient({ org }: { org: Organization }) {
  const router = useRouter();

  // Mug & scene state
  const [presetId, setPresetId] = useState<MugPreset['id']>('classic-330');
  const preset =
    MUG_PRESETS.find((p) => p.id === presetId) || MUG_PRESETS[0];

  const [accentColor, setAccentColor] = useState('#111827');
  const [rimColor, setRimColor] = useState('#111827');
  const [insideColor, setInsideColor] = useState('#111827');
  const [handleColor, setHandleColor] = useState('#111827');
  const [customColorsOpen, setCustomColorsOpen] = useState(false);

  const [showRim, setShowRim] = useState(true);
  const [showInside, setShowInside] = useState(true);
  const [showHandle, setShowHandle] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showGuides, setShowGuides] = useState(true);

  const [animateSpin, setAnimateSpin] = useState(true);
  const [reverseSpin, setReverseSpin] = useState(false);
  const [spinSpeed, setSpinSpeed] = useState(0.5);

  const [bgColor, setBgColor] = useState('#222222');
  const [bgImageUrl, setBgImageUrl] = useState<string | null>(null);
  const [customAngle, setCustomAngle] = useState('45');

  // 2D Wrap editor state
  const [layers, setLayers] = useState<WrapLayer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [newText, setNewText] = useState('');
  const [newTextColor, setNewTextColor] = useState('#111827');
  const [newTextFont, setNewTextFont] = useState('Arial');
  const [textModalOpen, setTextModalOpen] = useState(false);
  const [recordingVideo, setRecordingVideo] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const wrapPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const textureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);

  const threeRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    mugGroup: THREE.Group;
    grid: THREE.GridHelper;
    wrapTexture: THREE.CanvasTexture;
    rimMat: THREE.MeshPhysicalMaterial;
    insideMat: THREE.MeshPhysicalMaterial;
    handleMat: THREE.MeshPhysicalMaterial;
    bodyMat: THREE.MeshPhysicalMaterial;
  } | null>(null);

  const spinRef = useRef({ animateSpin, reverseSpin, spinSpeed });
  useEffect(() => {
    spinRef.current = { animateSpin, reverseSpin, spinSpeed };
  }, [animateSpin, reverseSpin, spinSpeed]);

  const draggingRef = useRef<{
    layerId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const selectedLayer =
    layers.find((l) => l.id === selectedLayerId) || null;

  function applyQuickColor(hex: string) {
    setAccentColor(hex);
    setRimColor(hex);
    setInsideColor(hex);
    setHandleColor(hex);
  }

  const renderWrapToCanvas = useCallback(
    (
      canvas: HTMLCanvasElement,
      opts: {
        transparent: boolean;
        drawSelection?: boolean;
        drawGuides?: boolean;
      }
    ) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (!opts.transparent) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }

      if (opts.drawGuides) {
        ctx.save();
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.28)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        // Center & left/right mug side guides
        for (const frac of [0.25, 0.5, 0.75]) {
          ctx.beginPath();
          ctx.moveTo(w * frac, 0);
          ctx.lineTo(w * frac, h);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(0, h * 0.5);
        ctx.lineTo(w, h * 0.5);
        ctx.stroke();
        ctx.restore();
      }

      for (const layer of layers) {
        ctx.save();
        const cx = layer.x * w;
        const cy = layer.y * h;
        ctx.globalAlpha = Math.max(0.05, Math.min(1, layer.opacity ?? 1));
        ctx.translate(cx, cy);
        ctx.rotate((layer.rotation * Math.PI) / 180);

        let boxW = 0;
        let boxH = 0;

        if (layer.type === 'image') {
          boxH = h * 0.55 * layer.scale;
          boxW = boxH * layer.aspect;
          ctx.drawImage(layer.img, -boxW / 2, -boxH / 2, boxW, boxH);
        } else {
          const fontSize = Math.max(12, Math.round(h * 0.16 * layer.scale));
          ctx.font = `${layer.bold ? 'bold ' : ''}${fontSize}px ${layer.fontFamily}, sans-serif`;
          ctx.fillStyle = layer.color;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const metrics = ctx.measureText(layer.text);
          boxW = metrics.width + 16;
          boxH = fontSize * 1.25;
          ctx.fillText(layer.text, 0, 0);
        }

        if (opts.drawSelection && layer.id === selectedLayerId) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#6366f1';
          ctx.lineWidth = Math.max(2, w * 0.004);
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(-boxW / 2 - 4, -boxH / 2 - 4, boxW + 8, boxH + 8);
        }

        ctx.restore();
      }
    },
    [layers, selectedLayerId]
  );

  useEffect(() => {
    if (wrapPreviewCanvasRef.current) {
      renderWrapToCanvas(wrapPreviewCanvasRef.current, {
        transparent: true,
        drawSelection: true,
        drawGuides: showGuides,
      });
    }
    if (textureCanvasRef.current && threeRef.current) {
      renderWrapToCanvas(textureCanvasRef.current, {
        transparent: false,
        drawSelection: false,
        drawGuides: false,
      });
      threeRef.current.wrapTexture.needsUpdate = true;
    }
  }, [renderWrapToCanvas, showGuides]);

  // Build Three.js scene
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const texCanvas = document.createElement('canvas');
    texCanvas.width = 1600;
    texCanvas.height = Math.round(1600 * (preset.heightMm / preset.widthMm));
    textureCanvasRef.current = texCanvas;

    const wrapTexture = new THREE.CanvasTexture(texCanvas);
    wrapTexture.colorSpace = THREE.SRGBColorSpace;
    wrapTexture.anisotropy = 8;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bgColor);

    // Real studio softbox reflections via PMREM RoomEnvironment (subtle ceramic gloss)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.24;

    const camera = new THREE.PerspectiveCamera(
      35,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    camera.position.set(2.9, 1.75, 4.35);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.6;
    controls.maxDistance = 9;
    controls.target.set(0, 0, 0);

    // Balanced studio lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf1f5f9, 0.7);
    fillLight.position.set(-5, 2.5, 3.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.85);
    rimLight.position.set(0, 4, -6);
    scene.add(rimLight);

    // Floor Grid
    const grid = new THREE.GridHelper(10, 14, 0x475569, 0x334155);
    grid.position.y = -preset.height / 2 - 0.01;
    grid.visible = showGrid;
    scene.add(grid);

    const mugGroup = new THREE.Group();
    scene.add(mugGroup);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    });

    const wrapMat = new THREE.MeshPhysicalMaterial({
      map: wrapTexture,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    });

    const rimMat = new THREE.MeshPhysicalMaterial({
      color: showRim ? rimColor : '#ffffff',
      roughness: 0.14,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      side: THREE.DoubleSide,
    });

    const insideMat = new THREE.MeshPhysicalMaterial({
      color: showInside ? insideColor : '#ffffff',
      roughness: 0.16,
      clearcoat: 0.85,
      side: THREE.DoubleSide,
    });

    const handleMat = new THREE.MeshPhysicalMaterial({
      color: showHandle ? handleColor : '#ffffff',
      roughness: 0.18,
      clearcoat: 0.72,
      clearcoatRoughness: 0.1,
    });

    const { radius, height, printHeightRatio, printGapAngle } = preset;
    const halfH = height / 2;
    const wallThick = 0.082;
    const innerRadius = radius - wallThick;

    // 1. Outer ceramic body (stops cleanly before rim to prevent Z-fighting)
    const outerProfile: THREE.Vector2[] = [
      new THREE.Vector2(0, -halfH),
      new THREE.Vector2(radius - 0.065, -halfH),
      new THREE.Vector2(radius - 0.02, -halfH + 0.02),
      new THREE.Vector2(radius, -halfH + 0.065),
      new THREE.Vector2(radius, halfH - 0.048),
    ];
    const outerGeo = new THREE.LatheGeometry(outerProfile, 80);
    mugGroup.add(new THREE.Mesh(outerGeo, bodyMat));

    // 2. Printable wrap overlay (seam centered on handle side -X)
    const thetaLength = Math.PI * 2 - printGapAngle;
    const thetaStart = -Math.PI / 2 + printGapAngle / 2;
    const wrapGeo = new THREE.CylinderGeometry(
      radius + 0.004,
      radius + 0.004,
      height * printHeightRatio,
      80,
      1,
      true,
      thetaStart,
      thetaLength
    );
    mugGroup.add(new THREE.Mesh(wrapGeo, wrapMat));

    // 3. Inner ceramic wall + rounded bottom
    const innerProfile: THREE.Vector2[] = [
      new THREE.Vector2(0, -halfH + 0.1),
      new THREE.Vector2(innerRadius - 0.06, -halfH + 0.1),
      new THREE.Vector2(innerRadius, -halfH + 0.16),
      new THREE.Vector2(innerRadius, halfH - 0.048),
    ];
    const innerGeo = new THREE.LatheGeometry(innerProfile, 80);
    mugGroup.add(new THREE.Mesh(innerGeo, insideMat));

    // 4. Seamless rounded ceramic top lip (Rim)
    const rimProfile: THREE.Vector2[] = [
      new THREE.Vector2(innerRadius, halfH - 0.048),
      new THREE.Vector2(innerRadius + 0.012, halfH - 0.014),
      new THREE.Vector2(innerRadius + wallThick * 0.5, halfH),
      new THREE.Vector2(radius - 0.012, halfH - 0.014),
      new THREE.Vector2(radius, halfH - 0.048),
    ];
    const rimGeo = new THREE.LatheGeometry(rimProfile, 80);
    mugGroup.add(new THREE.Mesh(rimGeo, rimMat));

    // 5. Realistic ceramic C-handle with keyhole mount fillets
    const handleGroup = buildCeramicHandleGroup(radius, height, handleMat);
    mugGroup.add(handleGroup);

    mugGroup.rotation.y = 0.55;

    threeRef.current = {
      renderer,
      scene,
      camera,
      controls,
      mugGroup,
      grid,
      wrapTexture,
      rimMat,
      insideMat,
      handleMat,
      bodyMat,
    };

    renderWrapToCanvas(texCanvas, {
      transparent: false,
      drawSelection: false,
      drawGuides: false,
    });
    wrapTexture.needsUpdate = true;

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const { animateSpin: spin, reverseSpin: rev, spinSpeed: spd } =
        spinRef.current;
      if (spin) {
        const dir = rev ? -1 : 1;
        mugGroup.rotation.y += dir * spd * dt * 1.4;
      }

      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      wrapTexture.dispose();
      threeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetId]);

  useEffect(() => {
    const t = threeRef.current;
    if (!t) return;
    t.rimMat.color.set(showRim ? rimColor : '#ffffff');
    t.insideMat.color.set(showInside ? insideColor : '#ffffff');
    t.handleMat.color.set(showHandle ? handleColor : '#ffffff');
    t.grid.visible = showGrid;
  }, [rimColor, insideColor, handleColor, showRim, showInside, showHandle, showGrid]);

  useEffect(() => {
    const t = threeRef.current;
    if (!t) return;
    if (bgImageUrl) {
      const loader = new THREE.TextureLoader();
      loader.load(bgImageUrl, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        t.scene.background = tex;
      });
    } else {
      t.scene.background = new THREE.Color(bgColor);
    }
  }, [bgColor, bgImageUrl]);

  function setCameraAngleDeg(deg: number) {
    const t = threeRef.current;
    if (!t) return;
    setAnimateSpin(false);
    const rad = (deg * Math.PI) / 180;
    const dist = 5.2;
    t.mugGroup.rotation.y = 0;
    t.camera.position.set(Math.sin(rad) * dist, 1.75, Math.cos(rad) * dist);
    t.controls.target.set(0, 0, 0);
    t.controls.update();
  }

  function handleUploadImage(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const id = `img-${Date.now()}`;
        const layer: ImageLayer = {
          id,
          type: 'image',
          name: file.name,
          src,
          img,
          aspect: img.width / Math.max(1, img.height),
          x: 0.5,
          y: 0.5,
          scale: 1,
          rotation: 0,
          opacity: 1,
        };
        setLayers((prev) => [...prev, layer]);
        setSelectedLayerId(id);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  }

  function handleAddTextLayer() {
    const clean = newText.trim();
    if (!clean) return;
    const id = `txt-${Date.now()}`;
    const layer: TextLayer = {
      id,
      type: 'text',
      text: clean,
      color: newTextColor,
      fontFamily: newTextFont,
      bold: true,
      x: 0.5,
      y: 0.5,
      scale: 1,
      rotation: 0,
      opacity: 1,
    };
    setLayers((prev) => [...prev, layer]);
    setSelectedLayerId(id);
    setNewText('');
    setTextModalOpen(false);
  }

  function updateSelectedLayer(patch: Partial<WrapLayer>) {
    if (!selectedLayerId) return;
    setLayers((prev) =>
      prev.map((l) =>
        l.id === selectedLayerId ? ({ ...l, ...patch } as WrapLayer) : l
      )
    );
  }

  function duplicateSelectedLayer() {
    if (!selectedLayer) return;
    const copyId = `${selectedLayer.type}-${Date.now()}`;
    const copy: WrapLayer = {
      ...selectedLayer,
      id: copyId,
      x: Math.min(0.92, selectedLayer.x + 0.05),
      y: Math.min(0.92, selectedLayer.y + 0.05),
    };
    setLayers((prev) => [...prev, copy]);
    setSelectedLayerId(copyId);
  }

  function moveSelectedLayer(dir: 'up' | 'down') {
    if (!selectedLayerId) return;
    setLayers((prev) => {
      const idx = prev.findIndex((l) => l.id === selectedLayerId);
      if (idx === -1) return prev;
      const target = dir === 'up' ? idx + 1 : idx - 1;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  }

  function fillSelectedToWrap() {
    if (!selectedLayer || selectedLayer.type !== 'image') return;
    const wrapAspect = preset.widthMm / preset.heightMm;
    // base height is 0.55 * h, so full height = 1 / 0.55 ≈ 1.82
    const scaleForHeight = 1 / 0.55;
    const scaleForWidth = wrapAspect / (selectedLayer.aspect * 0.55);
    const coverScale = Math.max(scaleForHeight, scaleForWidth);
    updateSelectedLayer({
      x: 0.5,
      y: 0.5,
      rotation: 0,
      scale: Number(Math.min(4, coverScale).toFixed(2)),
    });
  }

  function deleteSelectedLayer() {
    if (!selectedLayerId) return;
    setLayers((prev) => prev.filter((l) => l.id !== selectedLayerId));
    setSelectedLayerId(null);
  }

  function handleCanvasPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = wrapPreviewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    let hit: WrapLayer | null = null;
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      if (Math.abs(l.x - nx) < 0.25 && Math.abs(l.y - ny) < 0.3) {
        hit = l;
        break;
      }
    }

    if (hit) {
      setSelectedLayerId(hit.id);
      draggingRef.current = {
        layerId: hit.id,
        startX: nx,
        startY: ny,
        origX: hit.x,
        origY: hit.y,
      };
      canvas.setPointerCapture(e.pointerId);
    } else {
      setSelectedLayerId(null);
    }
  }

  function handleCanvasPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const drag = draggingRef.current;
    const canvas = wrapPreviewCanvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const nextX = Math.max(0.0, Math.min(1.0, drag.origX + (nx - drag.startX)));
    const nextY = Math.max(0.0, Math.min(1.0, drag.origY + (ny - drag.startY)));

    setLayers((prev) =>
      prev.map((l) =>
        l.id === drag.layerId ? { ...l, x: nextX, y: nextY } : l
      )
    );
  }

  function handleCanvasPointerUp() {
    draggingRef.current = null;
  }

  function handleDownload3DSnapshot() {
    const t = threeRef.current;
    if (!t) return;
    t.renderer.render(t.scene, t.camera);
    const dataUrl = t.renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `mug-3d-${preset.id}.png`;
    a.click();
  }

  function handleDownloadPrintLayout() {
    const printCanvas = document.createElement('canvas');
    printCanvas.width = Math.round((preset.widthMm / 25.4) * 300);
    printCanvas.height = Math.round((preset.heightMm / 25.4) * 300);
    renderWrapToCanvas(printCanvas, {
      transparent: true,
      drawSelection: false,
      drawGuides: false,
    });
    const a = document.createElement('a');
    a.href = printCanvas.toDataURL('image/png');
    a.download = `mug-print-${preset.widthMm}x${preset.heightMm}mm.png`;
    a.click();
  }

  async function handleRecord360Video() {
    const t = threeRef.current;
    if (!t || recordingVideo) return;
    setRecordingVideo(true);

    try {
      const stream = t.renderer.domElement.captureStream(30);
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm',
      });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mug-3d-360-${preset.id}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setRecordingVideo(false);
      };

      setAnimateSpin(true);
      recorder.start();
      setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, 4500);
    } catch {
      setRecordingVideo(false);
    }
  }

  function handleCreateOrder() {
    const parts = [
      `${preset.name} (${preset.volume})`,
      showRim ? `Обідок: ${rimColor}` : '',
      showInside ? `Всередині: ${insideColor}` : '',
      showHandle ? `Ручка: ${handleColor}` : '',
    ].filter(Boolean);

    const qs = new URLSearchParams({
      new: '1',
      name: `${preset.name} ${preset.volume} з принтом`,
      qty: '1',
      price: '250',
      cost: '85',
      notes: `3D-конструктор: ${parts.join(', ')}`,
    });
    router.push(`/w/${org.slug}/orders?${qs.toString()}`);
  }

  return (
    <div className="mx-auto max-w-[1480px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            3D-конструктор макета чашки
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Студійний 3D-перегляд, налаштування кольорів, розгортка під сублімацію та експорт
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateOrder}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
          style={{ backgroundColor: org.primary_color }}
        >
          <ShoppingCart className="h-4 w-4" />
          Оформити замовлення
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* LEFT: 3D STUDIO VIEWPORT */}
        <div className="ios-glass relative overflow-hidden rounded-[26px] lg:col-span-8">
          <div
            ref={viewportRef}
            className="h-[440px] w-full cursor-grab active:cursor-grabbing lg:h-[720px]"
          />

          {/* Top-left floating model pill */}
          <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-xl bg-black/55 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            <span>{preset.name}</span>
            <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px]">
              {preset.volume}
            </span>
            <span className="text-[11px] font-normal text-white/70">
              {preset.widthMm} × {preset.heightMm} мм
            </span>
          </div>

          {/* Bottom-left helper */}
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl bg-black/50 px-3 py-1.5 text-[11px] font-medium text-white/85 backdrop-blur-sm">
            Обертання: ЛКМ • Зум: коліщатко • Переміщення: ПКМ
          </div>
        </div>

        {/* RIGHT: PRO CONTROL PANEL */}
        <div className="ios-glass space-y-4 rounded-[26px] p-4 lg:col-span-4">
          {/* Colors */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Кольори кераміки
              </span>
              <button
                type="button"
                onClick={() => setCustomColorsOpen((v) => !v)}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                {customColorsOpen ? 'Сховати довільні' : 'Окремо по зонах'}
              </button>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => applyQuickColor(hex)}
                  className={`h-7 rounded-lg border transition hover:scale-105 ${
                    accentColor === hex
                      ? 'ring-2 ring-indigo-500 ring-offset-1'
                      : 'border-slate-300 dark:border-white/20'
                  }`}
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
            </div>

            {customColorsOpen && (
              <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 p-2.5 text-xs dark:border-white/10">
                <label className="flex flex-col items-center gap-1">
                  <span className="text-[11px] text-slate-500">Обідок</span>
                  <input
                    type="color"
                    value={rimColor}
                    onChange={(e) => setRimColor(e.target.value)}
                    className="h-7 w-12 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
                <label className="flex flex-col items-center gap-1">
                  <span className="text-[11px] text-slate-500">Всередині</span>
                  <input
                    type="color"
                    value={insideColor}
                    onChange={(e) => setInsideColor(e.target.value)}
                    className="h-7 w-12 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
                <label className="flex flex-col items-center gap-1">
                  <span className="text-[11px] text-slate-500">Ручка</span>
                  <input
                    type="color"
                    value={handleColor}
                    onChange={(e) => setHandleColor(e.target.value)}
                    className="h-7 w-12 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Toggles + Spin */}
          <div className="grid grid-cols-2 gap-3 border-t border-slate-200/70 pt-3 text-xs dark:border-white/10">
            <div className="space-y-1.5">
              <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={showRim}
                  onChange={(e) => setShowRim(e.target.checked)}
                />
                Обідок
              </label>
              <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={showInside}
                  onChange={(e) => setShowInside(e.target.checked)}
                />
                Всередині
              </label>
              <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={showHandle}
                  onChange={(e) => setShowHandle(e.target.checked)}
                />
                Ручка
              </label>
              <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={showGrid}
                  onChange={(e) => setShowGrid(e.target.checked)}
                />
                Сітка підлоги
              </label>
            </div>

            <div className="space-y-2">
              <div>
                <span className="mb-1 block text-[11px] font-medium text-slate-500">
                  Швидкість анімації
                </span>
                <input
                  type="range"
                  min="0.1"
                  max="2"
                  step="0.1"
                  value={spinSpeed}
                  onChange={(e) => setSpinSpeed(parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>
              <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={animateSpin}
                  onChange={(e) => setAnimateSpin(e.target.checked)}
                />
                Анімація
              </label>
              <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={reverseSpin}
                  onChange={(e) => setReverseSpin(e.target.checked)}
                />
                Реверс
              </label>
            </div>
          </div>

          {/* Static camera angles */}
          <div className="border-t border-slate-200/70 pt-3 dark:border-white/10">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Статичні ракурси
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {STATIC_ANGLES.map((deg) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() => setCameraAngleDeg(deg)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                >
                  {deg}°
                </button>
              ))}
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  value={customAngle}
                  onChange={(e) => setCustomAngle(e.target.value)}
                  className="w-14 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setCameraAngleDeg(Number(customAngle) || 0)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                  title="Застосувати кут"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Scene background */}
          <div className="space-y-2 border-t border-slate-200/70 pt-3 dark:border-white/10">
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bgColor}
                onChange={(e) => {
                  setBgImageUrl(null);
                  setBgColor(e.target.value);
                }}
                className="h-7 w-9 cursor-pointer rounded border border-slate-200 bg-transparent"
              />
              <input
                type="text"
                value={bgColor}
                onChange={(e) => {
                  setBgImageUrl(null);
                  setBgColor(e.target.value);
                }}
                className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
              <span className="text-xs text-slate-500">Фон сцени</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => bgInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
              >
                <ImagePlus className="h-3.5 w-3.5" /> Фон-картинка
              </button>
              <button
                type="button"
                onClick={() => setBgImageUrl(null)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
              >
                <Trash2 className="h-3.5 w-3.5" /> Очистити фон
              </button>
            </div>
          </div>

          {/* 2D Wrap Editor */}
          <div className="space-y-2 border-t border-slate-200/70 pt-3 dark:border-white/10">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Розгортка: {preset.widthMm} × {preset.heightMm} мм
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-500">
                <input
                  type="checkbox"
                  checked={showGuides}
                  onChange={(e) => setShowGuides(e.target.checked)}
                />
                Напрямні
              </label>
            </div>

            <div
              className="relative overflow-hidden rounded-xl border border-slate-300 dark:border-white/20"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                backgroundSize: '16px 16px',
                backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
              }}
            >
              <canvas
                ref={wrapPreviewCanvasRef}
                width={630}
                height={Math.round(630 * (preset.heightMm / preset.widthMm))}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                className="block w-full cursor-move touch-none"
              />
            </div>

            {/* Pro Layer Controls */}
            {selectedLayer && (
              <div className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/50 p-2.5 text-xs dark:border-indigo-500/30 dark:bg-indigo-500/10">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateSelectedLayer({ x: 0.5 })}
                      title="Центрувати по горизонталі"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                    >
                      <AlignCenterHorizontal className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelectedLayer({ y: 0.5 })}
                      title="Центрувати по вертикалі"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                    >
                      <AlignCenterVertical className="h-3.5 w-3.5" />
                    </button>
                    {selectedLayer.type === 'image' && (
                      <button
                        type="button"
                        onClick={fillSelectedToWrap}
                        title="Заповнити всю розгортку"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={duplicateSelectedLayer}
                      title="Дублювати шар"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSelectedLayer('up')}
                      title="На передній план"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSelectedLayer('down')}
                      title="На задній план"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={deleteSelectedLayer}
                    title="Видалити шар"
                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {selectedLayer.type === 'text' && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={selectedLayer.text}
                      onChange={(e) =>
                        updateSelectedLayer({ text: e.target.value })
                      }
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-white/10 dark:bg-white/10 dark:text-white"
                    />
                    <input
                      type="color"
                      value={selectedLayer.color}
                      onChange={(e) =>
                        updateSelectedLayer({ color: e.target.value })
                      }
                      className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-0.5">
                    <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      Масштаб {Math.round(selectedLayer.scale * 100)}%
                    </span>
                    <input
                      type="range"
                      min="0.2"
                      max="4"
                      step="0.05"
                      value={selectedLayer.scale}
                      onChange={(e) =>
                        updateSelectedLayer({ scale: parseFloat(e.target.value) })
                      }
                      className="w-full"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      Поворот {selectedLayer.rotation}°
                    </span>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      step="1"
                      value={selectedLayer.rotation}
                      onChange={(e) =>
                        updateSelectedLayer({
                          rotation: parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      Прозорість {Math.round((selectedLayer.opacity ?? 1) * 100)}%
                    </span>
                    <input
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.05"
                      value={selectedLayer.opacity ?? 1}
                      onChange={(e) =>
                        updateSelectedLayer({
                          opacity: parseFloat(e.target.value),
                        })
                      }
                      className="w-full"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
              >
                <ImagePlus className="h-3.5 w-3.5" /> Додати зображення
              </button>
              <button
                type="button"
                onClick={() => setTextModalOpen((v) => !v)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
              >
                <Type className="h-3.5 w-3.5" /> Додати напис
              </button>
            </div>

            {textModalOpen && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-white/10 dark:bg-white/5">
                <input
                  type="text"
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Введіть текст на чашку..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-white/10 dark:text-white"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={newTextColor}
                    onChange={(e) => setNewTextColor(e.target.value)}
                    className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                  />
                  <select
                    value={newTextFont}
                    onChange={(e) => setNewTextFont(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-white/10 dark:bg-white/10 dark:text-white"
                  >
                    <option value="Arial">Arial</option>
                    <option value="Georgia">Georgia</option>
                    <option value="Impact">Impact</option>
                    <option value="Courier New">Courier New</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddTextLayer}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Додати
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Export actions */}
          <div className="grid grid-cols-2 gap-2 border-t border-slate-200/70 pt-3 dark:border-white/10">
            <button
              type="button"
              onClick={handleDownload3DSnapshot}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
            >
              <Camera className="h-3.5 w-3.5" /> Знімок 3D-сцени
            </button>
            <button
              type="button"
              onClick={handleDownloadPrintLayout}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" /> Скачати макет
            </button>
            <button
              type="button"
              disabled={recordingVideo}
              onClick={handleRecord360Video}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
            >
              {recordingVideo ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Запис 360° відео (4.5 сек)...
                </>
              ) : (
                <>
                  <Video className="h-3.5 w-3.5" /> Рендеринг відео (360° WebM)
                </>
              )}
            </button>
          </div>

          {/* Mug Models */}
          <div className="border-t border-slate-200/70 pt-3 dark:border-white/10">
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Модель чашки
            </span>
            <div className="grid grid-cols-2 gap-2">
              {MUG_PRESETS.map((p) => {
                const active = p.id === presetId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPresetId(p.id)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      active
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-200'
                    }`}
                  >
                    <p className="font-bold">{p.name}</p>
                    <p className="text-[11px] opacity-75">{p.volume}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hidden file inputs */}
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadImage(f);
              e.target.value = '';
            }}
          />
          <input
            ref={bgInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                const url = URL.createObjectURL(f);
                setBgImageUrl(url);
              }
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </div>
  );
}
