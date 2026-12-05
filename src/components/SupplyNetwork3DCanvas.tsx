import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Layers, Maximize2, Minimize2, RotateCcw, Send, Compass } from "lucide-react";
import {
  FACILITIES,
  FACILITY_IDS,
  MEDICINES,
  MEDICINE_IDS,
  cellKey,
  getLeadTime,
  isRouteBlocked,
} from "../engine/supplyEngine";
import type {
  CellAnalysis,
  DispatchAnimationSignal,
  FacilityId,
  MedicineId,
  SimulationState,
  TransferProposal,
} from "../types/supply";

interface SupplyNetwork3DCanvasProps {
  simState: SimulationState;
  analyses: Record<string, CellAnalysis>;
  proposals: TransferProposal[];
  selectedFac: FacilityId;
  selectedMed: MedicineId;
  onSelectCell: (fac: FacilityId, med?: MedicineId) => void;
  dispatchSignal: DispatchAnimationSignal | null;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onExecuteTopProposal?: () => void;
}

interface ActiveCargoPod {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  progress: number;
  speed: number;
  toFac: FacilityId;
  color: number;
  ambient: boolean;
}

interface ShockwaveEffect {
  mesh: THREE.Mesh;
  progress: number;
}

const CORRIDOR_PAIRS: Array<[FacilityId, FacilityId]> = [
  ["A", "B"],
  ["B", "C"],
  ["A", "C"],
];

export const SupplyNetwork3DCanvas: React.FC<SupplyNetwork3DCanvasProps> = ({
  simState,
  analyses,
  proposals,
  selectedFac,
  selectedMed,
  onSelectCell,
  dispatchSignal,
  fullscreen,
  onToggleFullscreen,
  onExecuteTopProposal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pinRefs = useRef<Record<FacilityId, HTMLDivElement | null>>({
    A: null,
    B: null,
    C: null,
  });

  const [layerMode, setLayerMode] = useState(false);
  const [hoveredTarget, setHoveredTarget] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Refs synced each render for 60fps loop access
  const stateRef = useRef(simState);
  const analysesRef = useRef(analyses);
  const proposalsRef = useRef(proposals);
  const selectedFacRef = useRef(selectedFac);
  const selectedMedRef = useRef(selectedMed);
  const layerModeRef = useRef(layerMode);
  const onSelectRef = useRef(onSelectCell);

  stateRef.current = simState;
  analysesRef.current = analyses;
  proposalsRef.current = proposals;
  selectedFacRef.current = selectedFac;
  selectedMedRef.current = selectedMed;
  layerModeRef.current = layerMode;
  onSelectRef.current = onSelectCell;

  const cameraActionsRef = useRef<{
    focusFacility: (fac: FacilityId) => void;
    resetView: () => void;
    topDownView: () => void;
    spawnCargoPod: (from: FacilityId, to: FacilityId, color: number, ambient?: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError("WebGL unavailable in this browser; switch to the intelligence panels on the right.");
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(Math.max(container.clientWidth, 1), Math.max(container.clientHeight, 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050814, 0.025);

    const camera = new THREE.PerspectiveCamera(
      46,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.1,
      120
    );
    const defaultCamPos = new THREE.Vector3(0.2, 8.6, 13.8);
    const defaultTarget = new THREE.Vector3(0.1, 0.4, 0.1);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 5.5;
    controls.maxDistance = 28;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.target.copy(defaultTarget);

    let desiredCamPos: THREE.Vector3 | null = null;
    let desiredTarget: THREE.Vector3 | null = null;
    const cancelTween = () => {
      desiredCamPos = null;
      desiredTarget = null;
    };
    controls.addEventListener("start", cancelTween);

    // Lighting
    scene.add(new THREE.AmbientLight(0x94a3b8, 0.9));
    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.85);
    keyLight.position.set(10, 18, 12);
    scene.add(keyLight);

    const cyanFill = new THREE.PointLight(0x22d3ee, 2.4, 30);
    cyanFill.position.set(-8, 6, 7);
    scene.add(cyanFill);

    const violetFill = new THREE.PointLight(0xa855f7, 2.2, 30);
    violetFill.position.set(8, 5, -7);
    scene.add(violetFill);

    // Terrain grid + radar range rings
    const grid = new THREE.GridHelper(32, 32, 0x1e3a5f, 0x0c1930);
    grid.position.y = -0.05;
    scene.add(grid);

    for (const radius of [3.5, 6.8, 10.2]) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(radius - 0.025, radius + 0.025, 72),
        new THREE.MeshBasicMaterial({
          color: 0x1e3a5f,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.45,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.03;
      scene.add(ring);
    }

    // Subtle atmospheric telemetry particles
    const starCount = 220;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 34;
      starPositions[i * 3 + 1] = Math.random() * 14 + 0.5;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0x67e8f9, size: 0.06, transparent: true, opacity: 0.45 })
    );
    scene.add(stars);

    // Build 3 Healthcare Facility Campuses + 9 Medicine Silos
    const clickableMeshes: THREE.Mesh[] = [];
    const facilityGroups: Record<FacilityId, THREE.Group> = {} as Record<FacilityId, THREE.Group>;
    const campusRings: Record<FacilityId, THREE.Mesh> = {} as Record<FacilityId, THREE.Mesh>;
    const siloMeshes: Record<
      string,
      {
        core: THREE.Mesh;
        coreMat: THREE.MeshPhysicalMaterial;
        expiryHalo: THREE.Mesh;
        highlightRing: THREE.Mesh;
        siloGroup: THREE.Group;
      }
    > = {};

    const makePhysical = (color: number, emissive = 0.28, opacity = 0.94) =>
      new THREE.MeshPhysicalMaterial({
        color,
        emissive: color,
        emissiveIntensity: emissive,
        roughness: 0.22,
        metalness: 0.35,
        clearcoat: 0.6,
        transparent: opacity < 1,
        opacity,
      });

    FACILITY_IDS.forEach((facId) => {
      const meta = FACILITIES[facId];
      const group = new THREE.Group();
      group.position.set(...meta.coords3d);

      // Campus base hexagonal platform
      const basePad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.35, 2.55, 0.22, 6),
        new THREE.MeshPhysicalMaterial({
          color: 0x0f172a,
          emissive: 0x1e293b,
          emissiveIntensity: 0.35,
          roughness: 0.35,
          metalness: 0.55,
        })
      );
      basePad.position.y = 0.08;
      basePad.userData = { pickType: "facility", facId };
      group.add(basePad);
      clickableMeshes.push(basePad);

      // Status perimeter ring
      const statusRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.45, 0.055, 12, 48),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85 })
      );
      statusRing.rotation.x = Math.PI / 2;
      statusRing.position.y = 0.2;
      group.add(statusRing);
      campusRings[facId] = statusRing;

      // Distinct architectural silhouette per hospital facility
      const buildingGroup = new THREE.Group();
      buildingGroup.position.set(0, 0.2, -0.45);

      if (facId === "A") {
        // Metro General Hospital: Main Tower + Trauma Wing + Helipad Cross
        const tower = new THREE.Mesh(
          new THREE.BoxGeometry(1.35, 1.85, 1.05),
          makePhysical(0x1e3a5f, 0.25)
        );
        tower.position.set(-0.25, 0.92, 0);
        tower.userData = { pickType: "facility", facId };
        buildingGroup.add(tower);
        clickableMeshes.push(tower);

        const wing = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.95, 0.85),
          makePhysical(0x0e7490, 0.3)
        );
        wing.position.set(0.82, 0.47, 0.08);
        wing.userData = { pickType: "facility", facId };
        buildingGroup.add(wing);
        clickableMeshes.push(wing);

        // Glowing window bands
        for (const h of [0.55, 1.05, 1.52]) {
          const band = new THREE.Mesh(
            new THREE.BoxGeometry(1.38, 0.1, 1.08),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
          );
          band.position.set(-0.25, h, 0);
          buildingGroup.add(band);
        }

        // Helipad beacon
        const padRing = new THREE.Mesh(
          new THREE.RingGeometry(0.28, 0.36, 24),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide })
        );
        padRing.rotation.x = -Math.PI / 2;
        padRing.position.set(-0.25, 1.87, 0);
        buildingGroup.add(padRing);
      } else if (facId === "B") {
        // Northside Regional Clinic & Buffer Hub: Wide Depot + Cold-Chain Domes
        const hub = new THREE.Mesh(
          new THREE.BoxGeometry(1.85, 0.95, 1.15),
          makePhysical(0x1e293b, 0.28)
        );
        hub.position.set(-0.2, 0.48, 0);
        hub.userData = { pickType: "facility", facId };
        buildingGroup.add(hub);
        clickableMeshes.push(hub);

        const dome1 = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2),
          makePhysical(0x2563eb, 0.38, 0.9)
        );
        dome1.position.set(0.95, 0.02, -0.1);
        dome1.userData = { pickType: "facility", facId };
        buildingGroup.add(dome1);
        clickableMeshes.push(dome1);

        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(1.88, 0.12, 1.18),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.75 })
        );
        strip.position.set(-0.2, 0.72, 0);
        buildingGroup.add(strip);
      } else {
        // Harbor Community Medical: Dual Wings + Glass Atrium
        const wingL = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 1.35, 0.95),
          makePhysical(0x1e3a5f, 0.28)
        );
        wingL.position.set(-0.62, 0.67, 0);
        wingL.userData = { pickType: "facility", facId };
        buildingGroup.add(wingL);
        clickableMeshes.push(wingL);

        const wingR = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 1.05, 0.95),
          makePhysical(0x312e81, 0.3)
        );
        wingR.position.set(0.62, 0.52, 0);
        wingR.userData = { pickType: "facility", facId };
        buildingGroup.add(wingR);
        clickableMeshes.push(wingR);

        const atrium = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.52, 1.55, 6),
          makePhysical(0x0284c7, 0.4, 0.85)
        );
        atrium.position.set(0, 0.78, 0.15);
        atrium.userData = { pickType: "facility", facId };
        buildingGroup.add(atrium);
        clickableMeshes.push(atrium);
      }

      group.add(buildingGroup);

      // 3 Medicine Silo Columns on the campus front apron (X, Y, Z)
      const siloOffsets: Record<MedicineId, number> = { X: -1.05, Y: 0, Z: 1.05 };
      MEDICINE_IDS.forEach((medId) => {
        const med = MEDICINES[medId];
        const siloGroup = new THREE.Group();
        siloGroup.position.set(siloOffsets[medId], 0.2, 1.12);

        const maxH = 2.6;
        // Translucent outer glass housing
        const casing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, maxH, 20),
          new THREE.MeshBasicMaterial({
            color: 0x94a3b8,
            transparent: true,
            opacity: 0.14,
            wireframe: false,
          })
        );
        casing.position.y = maxH / 2;
        casing.userData = { pickType: "silo", facId, medId };
        siloGroup.add(casing);
        clickableMeshes.push(casing);

        // Inner liquid-level core (unit height = 1, scaled on Y in animation loop)
        const coreGeo = new THREE.CylinderGeometry(0.185, 0.185, 1, 20);
        coreGeo.translate(0, 0.5, 0);
        const coreMat = makePhysical(med.accentInt, 0.55, 0.92);
        const core = new THREE.Mesh(coreGeo, coreMat);
        core.scale.y = 0.4;
        core.userData = { pickType: "silo", facId, medId };
        siloGroup.add(core);
        clickableMeshes.push(core);

        // Selection base halo
        const highlightRing = new THREE.Mesh(
          new THREE.RingGeometry(0.28, 0.36, 24),
          new THREE.MeshBasicMaterial({
            color: 0x22d3ee,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.0,
          })
        );
        highlightRing.rotation.x = -Math.PI / 2;
        highlightRing.position.y = 0.02;
        siloGroup.add(highlightRing);

        // Expiry warning halo above silo
        const expiryHalo = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.032, 10, 28),
          new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.0 })
        );
        expiryHalo.rotation.x = Math.PI / 2;
        expiryHalo.position.y = 1.2;
        siloGroup.add(expiryHalo);

        group.add(siloGroup);
        siloMeshes[cellKey(facId, medId)] = {
          core,
          coreMat,
          expiryHalo,
          highlightRing,
          siloGroup,
        };
      });

      scene.add(group);
      facilityGroups[facId] = group;
    });

    // Build Curved 3D Corridor Tubes between Facilities
    const corridorObjects: Array<{
      a: FacilityId;
      b: FacilityId;
      curveAB: THREE.CatmullRomCurve3;
      curveBA: THREE.CatmullRomCurve3;
      tubeMat: THREE.MeshBasicMaterial;
    }> = [];

    CORRIDOR_PAIRS.forEach(([a, b]) => {
      const pA = new THREE.Vector3(...FACILITIES[a].coords3d).add(new THREE.Vector3(0, 0.45, 0));
      const pB = new THREE.Vector3(...FACILITIES[b].coords3d).add(new THREE.Vector3(0, 0.45, 0));
      const mid = pA.clone().lerp(pB, 0.5);
      mid.y += 2.35;

      const curveAB = new THREE.CatmullRomCurve3([pA, mid, pB]);
      const curveBA = new THREE.CatmullRomCurve3([pB, mid, pA]);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
      });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curveAB, 36, 0.045, 8, false), tubeMat);
      scene.add(tube);

      corridorObjects.push({ a, b, curveAB, curveBA, tubeMat });
    });

    // Active 3D Cargo Pods & Arrival Shockwaves
    const cargoPods: ActiveCargoPod[] = [];
    const shockwaves: ShockwaveEffect[] = [];

    const spawnCargoPod = (from: FacilityId, to: FacilityId, color: number, ambient = false) => {
      const cor = corridorObjects.find((c) => (c.a === from && c.b === to) || (c.a === to && c.b === from));
      if (!cor) return;
      const curve = cor.a === from ? cor.curveAB : cor.curveBA;

      const podGroup = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(ambient ? 0.12 : 0.22, 0),
        new THREE.MeshBasicMaterial({ color })
      );
      podGroup.add(core);

      if (!ambient) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.025, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
        );
        ring.rotation.x = Math.PI / 2;
        podGroup.add(ring);
      }

      podGroup.position.copy(curve.getPointAt(0));
      scene.add(podGroup);

      cargoPods.push({
        group: podGroup,
        curve,
        progress: 0,
        speed: ambient ? 0.28 : 0.65,
        toFac: to,
        color,
        ambient,
      });
    };

    const spawnShockwave = (facId: FacilityId, color: number) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.65, 36),
        new THREE.MeshBasicMaterial({
          color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      const pos = FACILITIES[facId].coords3d;
      ring.position.set(pos[0], 0.26, pos[2]);
      scene.add(ring);
      shockwaves.push({ mesh: ring, progress: 0 });
    };

    // Camera Actions
    cameraActionsRef.current = {
      focusFacility: (fac: FacilityId) => {
        const pos = new THREE.Vector3(...FACILITIES[fac].coords3d);
        const dir = pos.clone().normalize().multiplyScalar(6.5);
        if (dir.lengthSq() < 0.1) dir.set(0, 0, 6.5);
        desiredTarget = pos.clone().add(new THREE.Vector3(0, 1.0, 0));
        desiredCamPos = pos.clone().add(new THREE.Vector3(dir.x * 0.6, 5.4, Math.abs(dir.z) + 5.8));
      },
      resetView: () => {
        desiredCamPos = defaultCamPos.clone();
        desiredTarget = defaultTarget.clone();
      },
      topDownView: () => {
        desiredCamPos = new THREE.Vector3(0.1, 15.8, 2.2);
        desiredTarget = new THREE.Vector3(0.1, 0, -0.2);
      },
      spawnCargoPod,
    };

    // Raycasting for Click & Hover
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getPointerCoords = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      getPointerCoords(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData as { pickType: string; facId: FacilityId; medId?: MedicineId };
        renderer.domElement.style.cursor = "pointer";
        setHoveredTarget(ud.medId ? `${FACILITIES[ud.facId].name} · ${MEDICINES[ud.medId].name}` : FACILITIES[ud.facId].name);
      } else {
        renderer.domElement.style.cursor = "grab";
        setHoveredTarget(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      getPointerCoords(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData as { pickType: string; facId: FacilityId; medId?: MedicineId };
        onSelectRef.current(ud.facId, ud.medId);
        cameraActionsRef.current?.focusFacility(ud.facId);
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    // ResizeObserver
    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation Loop
    let rafId = 0;
    const clock = new THREE.Clock();
    let ambientTimer = 0;
    const projVec = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      const curState = stateRef.current;
      const curAnalyses = analysesRef.current;
      const curProposals = proposalsRef.current;
      const curFac = selectedFacRef.current;
      const curMed = selectedMedRef.current;
      const exploded = layerModeRef.current;

      stars.rotation.y += dt * 0.015;

      // Smooth camera tween
      if (desiredCamPos && desiredTarget) {
        camera.position.lerp(desiredCamPos, 0.08);
        controls.target.lerp(desiredTarget, 0.08);
        if (camera.position.distanceTo(desiredCamPos) < 0.08) {
          desiredCamPos = null;
          desiredTarget = null;
        }
      }
      controls.update();

      // Update Facility Campus status rings & Layer Mode elevation
      for (const facId of FACILITY_IDS) {
        const group = facilityGroups[facId];
        group.position.y += (0 - group.position.y) * 0.1;

        let worstStatus: "crit" | "warn" | "ok" = "ok";
        let hasExpiry = false;
        for (const medId of MEDICINE_IDS) {
          const a = curAnalyses[cellKey(facId, medId)];
          if (!a) continue;
          const lead = getLeadTime(curState, medId);
          if (a.effectiveRunwayDays <= 5) worstStatus = "crit";
          else if (a.effectiveRunwayDays <= lead && worstStatus !== "crit") worstStatus = "warn";
          if (a.totalExpired30d > 0.5) hasExpiry = true;

          // Update Silo Height, Color & Expiry Halo
          const silo = siloMeshes[cellKey(facId, medId)];
          if (silo) {
            const targetHeight = Math.max(0.12, Math.min(2.5, (a.startStock / 120) * 2.5));
            silo.core.scale.y += (targetHeight - silo.core.scale.y) * 0.12;

            const isCrit = a.effectiveRunwayDays <= 5;
            const isWarn = !isCrit && a.effectiveRunwayDays <= lead;
            const targetColor = isCrit
              ? 0xf43f5e
              : isWarn
                ? 0xf59e0b
                : a.totalExpired30d > 0.5
                  ? 0x22d3ee
                  : 0x10b981;

            silo.coreMat.color.lerp(new THREE.Color(targetColor), 0.12);
            silo.coreMat.emissive.lerp(new THREE.Color(targetColor), 0.12);
            silo.coreMat.emissiveIntensity = isCrit
              ? 0.65 + Math.sin(elapsed * 5.2) * 0.35
              : medId === curMed && facId === curFac
                ? 0.72
                : 0.42;

            // Layer mode lifts silos above base
            const targetSiloY = exploded ? 1.65 : 0.2;
            silo.siloGroup.position.y += (targetSiloY - silo.siloGroup.position.y) * 0.1;

            // Highlight ring if this silo is selected
            const ringMat = silo.highlightRing.material as THREE.MeshBasicMaterial;
            const isCellSelected = facId === curFac && medId === curMed;
            const isMedHighlighted = medId === curMed;
            ringMat.opacity = isCellSelected ? 0.95 : isMedHighlighted ? 0.4 : 0;

            // Expiry warning halo
            const expMat = silo.expiryHalo.material as THREE.MeshBasicMaterial;
            if (a.totalExpired30d > 0.5) {
              expMat.opacity = 0.65 + Math.sin(elapsed * 3.5) * 0.25;
              silo.expiryHalo.position.y = Math.min(2.65, silo.core.scale.y + 0.22);
              silo.expiryHalo.rotation.z += dt * 1.4;
            } else {
              expMat.opacity = 0;
            }
          }
        }

        const ringMat = campusRings[facId].material as THREE.MeshBasicMaterial;
        const ringColor =
          worstStatus === "crit"
            ? 0xf43f5e
            : worstStatus === "warn" || hasExpiry
              ? 0xf59e0b
              : 0x10b981;
        ringMat.color.lerp(new THREE.Color(ringColor), 0.12);
        ringMat.opacity = facId === curFac ? 1 : worstStatus === "crit" ? 0.6 + Math.sin(elapsed * 4.5) * 0.35 : 0.58;
      }

      // Update Corridor Tube colors based on active AI transfer routes & disruptions
      corridorObjects.forEach((cor) => {
        const blocked = isRouteBlocked(curState, cor.a, cor.b);
        const activeRouteProp = curProposals.find(
          (p) =>
            p.allConstraintsPass &&
            ((p.from === cor.a && p.to === cor.b) || (p.from === cor.b && p.to === cor.a))
        );
        if (blocked) {
          cor.tubeMat.color.setHex(0xf43f5e);
          cor.tubeMat.opacity = 0.45 + Math.sin(elapsed * 6) * 0.25;
        } else if (activeRouteProp) {
          cor.tubeMat.color.setHex(0x22d3ee);
          cor.tubeMat.opacity = 0.55;
        } else {
          cor.tubeMat.color.setHex(0x334155);
          cor.tubeMat.opacity = 0.24;
        }
      });

      // Periodically spawn subtle ambient guide pulses along recommended transfer routes
      ambientTimer += dt;
      if (ambientTimer > 1.35) {
        ambientTimer = 0;
        const validProps = curProposals.filter((p) => p.allConstraintsPass);
        if (validProps.length > 0) {
          const idx = Math.floor(elapsed) % validProps.length;
          const p = validProps[idx];
          spawnCargoPod(p.from, p.to, MEDICINES[p.med].accentInt, true);
        }
      }

      // Advance active cargo pods
      for (let i = cargoPods.length - 1; i >= 0; i--) {
        const pod = cargoPods[i];
        pod.progress += dt * pod.speed;
        if (pod.progress >= 1) {
          if (!pod.ambient) {
            spawnShockwave(pod.toFac, pod.color);
          }
          scene.remove(pod.group);
          cargoPods.splice(i, 1);
          continue;
        }
        const pos = pod.curve.getPointAt(pod.progress);
        pod.group.position.copy(pos);
        pod.group.rotation.y += dt * 4.2;
      }

      // Advance arrival shockwaves
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.progress += dt * 1.4;
        if (sw.progress >= 1) {
          scene.remove(sw.mesh);
          shockwaves.splice(i, 1);
          continue;
        }
        const scale = 1 + sw.progress * 3.8;
        sw.mesh.scale.set(scale, scale, 1);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - sw.progress) * 0.85;
      }

      // Project 3D facility anchors to HTML pins
      const w = container.clientWidth;
      const h = container.clientHeight;
      FACILITY_IDS.forEach((facId) => {
        const pin = pinRefs.current[facId];
        if (!pin) return;
        const basePos = FACILITIES[facId].coords3d;
        projVec.set(basePos[0], 2.95, basePos[2]);
        projVec.project(camera);

        if (projVec.z > 1) {
          pin.style.opacity = "0";
          return;
        }
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;
        pin.style.left = `${sx}px`;
        pin.style.top = `${sy}px`;
        pin.style.opacity = "1";
      });

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", cancelTween);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Trigger dramatic 3D cargo pod whenever a transfer is authorised/dispatched
  useEffect(() => {
    if (!dispatchSignal) return;
    cameraActionsRef.current?.spawnCargoPod(
      dispatchSignal.from,
      dispatchSignal.to,
      MEDICINES[dispatchSignal.med].accentInt,
      false
    );
  }, [dispatchSignal]);

  const topProp = proposals.find((p) => p.allConstraintsPass);

  return (
    <section className="canvas-panel" aria-label="Interactive 3D Healthcare Supply Network">
      {/* Top Floating HUD */}
      <div className="canvas-hud-top">
        <div className="hud-pill-bar">
          <button
            className="hud-pill"
            onClick={() => cameraActionsRef.current?.resetView()}
            title="Reset 3D camera"
          >
            <RotateCcw size={13} style={{ display: "inline", marginRight: 4, verticalAlign: "-2px" }} />
            Overview
          </button>
          {FACILITY_IDS.map((f) => (
            <button
              key={f}
              className={`hud-pill ${selectedFac === f ? "active" : ""}`}
              onClick={() => {
                onSelectCell(f);
                cameraActionsRef.current?.focusFacility(f);
              }}
            >
              Facility {f}
            </button>
          ))}
          <button
            className="hud-pill"
            onClick={() => cameraActionsRef.current?.topDownView()}
            title="Top-down tactical view"
          >
            <Compass size={13} style={{ display: "inline", marginRight: 4, verticalAlign: "-2px" }} />
            Top Map
          </button>
        </div>

        <div className="hud-pill-bar">
          <button
            className={`hud-pill ${layerMode ? "active" : ""}`}
            onClick={() => setLayerMode((v) => !v)}
            title="Elevate 3D inventory silos into analytical layers"
          >
            <Layers size={13} style={{ display: "inline", marginRight: 4, verticalAlign: "-2px" }} />
            {layerMode ? "Layer View" : "Twin View"}
          </button>
          <button
            className="hud-pill"
            onClick={onToggleFullscreen}
            title="Toggle full-width 3D stage"
          >
            {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {/* Three.js Canvas Mount + Projected Pins */}
      <div ref={containerRef} className="canvas-mount">
        {webglError && (
          <div style={{ padding: 24, color: "var(--text-secondary)", fontSize: "0.85rem" }}>
            {webglError}
          </div>
        )}

        {!webglError &&
          FACILITY_IDS.map((facId) => {
            const ax = analyses[cellKey(facId, "X")];
            const ay = analyses[cellKey(facId, "Y")];
            const az = analyses[cellKey(facId, "Z")];
            const minRunway = Math.min(ax.effectiveRunwayDays, ay.effectiveRunwayDays, az.effectiveRunwayDays);
            const totalExp = ax.totalExpired30d + ay.totalExpired30d + az.totalExpired30d;
            const statusColor =
              minRunway <= 5 ? "#fb7185" : minRunway <= 11 || totalExp > 0 ? "#fbbf24" : "#34d399";

            return (
              <div
                key={facId}
                ref={(el) => {
                  pinRefs.current[facId] = el;
                }}
                className={`pin-3d ${selectedFac === facId ? "selected" : ""}`}
              >
                <div className="pin-3d-title">
                  <span>{FACILITIES[facId].name}</span>
                  <span style={{ color: statusColor }} className="tabular-nums">
                    {minRunway}d min
                  </span>
                </div>
                <div className="pin-3d-meta tabular-nums">
                  X:{Math.round(ax.startStock)} · Y:{Math.round(ay.startStock)} · Z:{Math.round(az.startStock)}
                </div>
              </div>
            );
          })}
      </div>

      {/* Bottom Floating Legend & Quick Dispatch */}
      <div className="canvas-hud-bottom">
        <div className="legend-strip">
          <span>
            <span className="legend-dot" style={{ background: "#f43f5e" }} />
            Critical (&le;5d)
          </span>
          <span>
            <span className="legend-dot" style={{ background: "#f59e0b" }} />
            Watch / Expiry Halo
          </span>
          <span>
            <span className="legend-dot" style={{ background: "#10b981" }} />
            Healthy
          </span>
          <span style={{ color: "var(--text-muted)" }}>
            {hoveredTarget ? `Click to inspect: ${hoveredTarget}` : "Drag to orbit · Click building or silo"}
          </span>
        </div>

        {topProp && onExecuteTopProposal && (
          <button
            className="btn btn-primary"
            onClick={() => {
              onExecuteTopProposal();
            }}
          >
            <Send size={13} />
            Dispatch {topProp.from}→{topProp.to} ({topProp.qty}u {topProp.med})
          </button>
        )}
      </div>
    </section>
  );
};
