import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { cityLabel, formatZoneTime } from './worldClockStore';
import { GLOBE_CITIES, nearestCity } from './globeCities';
import { CONTINENT_POLYGONS } from './worldMapOutline';
import { continentOutlinePositions, DRAG_SENSITIVITY, latLonToVector3, vector3ToLatLon } from './globeGeometry';
import { useTicker } from '@/shared/time/useTicker';
import styles from './Globe.module.css';

/**
 * 世界時計上部の3D地球儀(T-820)。
 *
 * - three.js を新規依存として追加した(ユーザー承認済み、ADR-0032)。
 * - 陸地の輪郭線(`worldMapOutline.ts`)+緯度経度の格子線+主要都市の点、という
 *   見た目にしている。輪郭線は `land-110m.json`(`world-atlas` パッケージ由来の
 *   TopoJSON、Natural Earthデータ、パブリックドメイン)を静的データとして同梱し、
 *   自前のデコーダー(`topojson.ts`)で復元したもの。外部への実行時アクセスは
 *   無いためオフラインPWAの方針は保ったまま、npm依存を増やさずに実現している
 *   (ADR-0032→ADR-0034→ADR-0035で方針転換の経緯を記録している)。
 * - タップ→時刻は、タップした緯度経度に最も近い主要都市(`globeCities.ts`)を
 *   見つけて、その都市のタイムゾーンで時刻を出す近似(海上や国境付近では
 *   実際とズレることがある)。
 * - 常時アニメーションはしない(バッテリー消費を避けるため)。ドラッグ中と
 *   タップ直後だけ再描画する「必要なときだけ描画」方式。
 */

const GLOBE_RADIUS = 1;
const CITY_MARKER_RADIUS = 0.015;
const LAND_LINE_RADIUS = GLOBE_RADIUS * 1.002;
const TAP_MOVE_THRESHOLD_PX = 6;
const TAP_MAX_DURATION_MS = 500;
const MAX_PITCH_RAD = (85 * Math.PI) / 180;
const STAR_COUNT = 600;

function buildGlobeGroup(): { group: THREE.Group; sphere: THREE.Mesh } {
  const group = new THREE.Group();

  const sphereGeometry = new THREE.SphereGeometry(GLOBE_RADIUS, 48, 32);
  const sphereMaterial = new THREE.MeshPhongMaterial({
    color: 0x1b5aa8,
    emissive: 0x08182c,
    shininess: 12,
  });
  const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial);
  group.add(sphere);

  // 緯度経度の格子線(球であることが分かる最低限の見た目)。
  const gridGeometry = new THREE.SphereGeometry(GLOBE_RADIUS * 1.001, 24, 16);
  const gridMaterial = new THREE.MeshBasicMaterial({
    color: 0x9fc6ff,
    wireframe: true,
    transparent: true,
    opacity: 0.25,
  });
  group.add(new THREE.Mesh(gridGeometry, gridMaterial));

  // 陸地の輪郭線(`land-110m.json` 由来、`worldMapOutline.ts` 参照)。
  // 格子線よりわずかに外側の半径に置き、Zファイティングを避ける。
  // 元データの頂点間隔は既に密(中央値0.8度程度)なので、細分割は3分割の
  // 安全マージンだけで十分(球の内側に沈んで見えることはない)。
  const LAND_SEGMENTS_PER_EDGE = 3;
  const landMaterial = new THREE.LineBasicMaterial({ color: 0x9bdba0, transparent: true, opacity: 0.95 });
  for (const polygon of CONTINENT_POLYGONS) {
    const unitPositions = continentOutlinePositions(polygon, LAND_SEGMENTS_PER_EDGE);
    const positions = unitPositions.map((v) => v * LAND_LINE_RADIUS);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    group.add(new THREE.Line(geometry, landMaterial));
  }

  // 主要都市を小さな点で示す。
  const markerGeometry = new THREE.SphereGeometry(CITY_MARKER_RADIUS, 8, 8);
  const markerMaterial = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  for (const city of GLOBE_CITIES) {
    const p = latLonToVector3(city.lat, city.lon);
    const marker = new THREE.Mesh(markerGeometry, markerMaterial);
    marker.position.set(p.x * GLOBE_RADIUS, p.y * GLOBE_RADIUS, p.z * GLOBE_RADIUS);
    group.add(marker);
  }

  return { group, sphere };
}

function buildStarField(): THREE.Points {
  const positions = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    // 球の外側、カメラから見て背景になる位置にランダムに散らす。
    const radius = 6 + Math.random() * 6;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = radius * Math.cos(phi);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0xffffff, size: 0.03, sizeAttenuation: true });
  return new THREE.Points(geometry, material);
}

type TappedCity = { zone: string; label: string };

export default function Globe() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [tapped, setTapped] = useState<TappedCity | null>(null);
  // 表示中の時刻を1分ごとに更新する(タップした都市の表示を最新に保つ)。
  const now = useTicker(60_000, tapped !== null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.z = 2.6;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const { group: globeGroup, sphere } = buildGlobeGroup();
    // 既定でこのアプリの拠点である日本(東京, 東経139.65°)がカメラの正面(+z側)に
    // 来るよう、最初から少し回しておく(回転(0,0,0)だと経度0=ギニア湾沖が正面になるため)。
    globeGroup.rotation.y = -THREE.MathUtils.degToRad(139.65);
    scene.add(globeGroup);
    scene.add(buildStarField());

    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const sun = new THREE.DirectionalLight(0xffffff, 1.1);
    sun.position.set(3, 2, 4);
    scene.add(sun);

    const render = () => renderer.render(scene, camera);

    const resize = () => {
      const { clientWidth, clientHeight } = container;
      if (clientWidth === 0 || clientHeight === 0) return;
      renderer.setSize(clientWidth, clientHeight);
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
      render();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();

    // ---- ドラッグで回転、タップで最寄りの都市の時刻を表示 ----
    const raycaster = new THREE.Raycaster();
    let pointerId: number | null = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let startTime = 0;
    let moved = 0;
    let pitch = 0;

    const toNdc = (clientX: number, clientY: number): THREE.Vector2 => {
      const rect = container.getBoundingClientRect();
      return new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      startTime = performance.now();
      moved = 0;
      container.setPointerCapture(pointerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (pointerId === null || e.pointerId !== pointerId) return;
      // `movementX/Y` はタッチ由来のpointerイベントでは信頼できるブラウザばかり
      // ではないため使わず、直前の座標との差分を自分で計算する。
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      moved = Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY);

      globeGroup.rotation.y += dx * DRAG_SENSITIVITY;
      pitch = Math.min(MAX_PITCH_RAD, Math.max(-MAX_PITCH_RAD, pitch + dy * DRAG_SENSITIVITY));
      globeGroup.rotation.x = pitch;
      render();
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pointerId === null || e.pointerId !== pointerId) return;
      const duration = performance.now() - startTime;
      const isTap = moved < TAP_MOVE_THRESHOLD_PX && duration < TAP_MAX_DURATION_MS;
      container.releasePointerCapture(pointerId);
      pointerId = null;

      if (isTap) {
        const ndc = toNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(ndc, camera);
        const hit = raycaster.intersectObject(sphere, false)[0];
        if (hit) {
          const local = globeGroup.worldToLocal(hit.point.clone());
          const { lat, lon } = vector3ToLatLon(local);
          const city = nearestCity({ lat, lon });
          setTapped({ zone: city.zone, label: cityLabel(city.zone) });
        }
      }
    };

    container.addEventListener('pointerdown', handlePointerDown);
    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerup', handlePointerUp);
    container.addEventListener('pointercancel', handlePointerUp);

    return () => {
      resizeObserver.disconnect();
      container.removeEventListener('pointerdown', handlePointerDown);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerup', handlePointerUp);
      container.removeEventListener('pointercancel', handlePointerUp);
      container.removeChild(renderer.domElement);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          const material = Array.isArray(obj.material) ? obj.material : [obj.material];
          material.forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
    };
  }, []);

  return (
    <div className={styles.wrap}>
      <div ref={containerRef} className={styles.canvasHost} data-testid="world-globe" />
      <p className={styles.hint}>スワイプで回転・タップで最寄りの都市の時刻を表示</p>
      {tapped ? (
        <p className={styles.tapResult} data-testid="world-globe-tap-result">
          {tapped.label} ・ {formatZoneTime(tapped.zone, now)}
        </p>
      ) : null}
    </div>
  );
}
