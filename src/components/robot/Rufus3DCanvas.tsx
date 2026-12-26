import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export type ComponentNodeId = "brain" | "oled" | "speaker" | "legs" | "power";

export interface ComponentStatusCallout {
  id: ComponentNodeId;
  title: string;
  pin: string;
  stateLabel: string;
  detail?: string;
  tone: "ok" | "warn" | "muted";
}

interface HoveredTip {
  id: ComponentNodeId;
  x: number;
  y: number;
}

export interface Rufus3DCanvasProps {
  online: boolean;
  activeMood: string;
  servoAngles: [number, number, number, number];
  servosAttached: boolean;
  callouts: Record<ComponentNodeId, ComponentStatusCallout>;
}

const MOOD_COLORS: Record<string, number> = {
  idle: 0x00e5ff,
  neutral: 0x00e5ff,
  happy: 0x34d399,
  listening: 0x38bdf8,
  thinking: 0xa78bfa,
  sleepy: 0x64748b,
  confused: 0xfbbf24,
  alert: 0xf43f5e,
};

function createRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius: number,
  segments = 4
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = width / 2 - radius;
  const hh = height / 2 - radius;
  shape.moveTo(-hw, -height / 2);
  shape.lineTo(hw, -height / 2);
  shape.quadraticCurveTo(width / 2, -height / 2, width / 2, -hh);
  shape.lineTo(width / 2, hh);
  shape.quadraticCurveTo(width / 2, height / 2, hw, height / 2);
  shape.lineTo(-hw, height / 2);
  shape.quadraticCurveTo(-width / 2, height / 2, -width / 2, hh);
  shape.lineTo(-width / 2, -hh);
  shape.quadraticCurveTo(-width / 2, -height / 2, -hw, -height / 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depth - radius * 2,
    bevelEnabled: true,
    bevelSegments: segments,
    steps: 1,
    bevelSize: radius,
    bevelThickness: radius,
  });
  geo.center();
  return geo;
}

export const Rufus3DCanvas: React.FC<Rufus3DCanvasProps> = ({
  online,
  activeMood,
  servoAngles,
  servosAttached,
  callouts,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<HoveredTip | null>(null);

  const liveRef = useRef({ online, activeMood, servoAngles, servosAttached });
  liveRef.current = { online, activeMood, servoAngles, servosAttached };

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Studio Three-Point Lighting so frosted translucent white PLA pops cleanly
    const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x0f172a, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(3.5, 5.5, 4.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.75);
    fillLight.position.set(-4.0, 2.2, 2.0);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0x00e5ff, 1.6, 10);
    rimLight.position.set(0, 2.4, -3.2);
    scene.add(rimLight);

    // Soft Studio Floor Glow (no grid lines)
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sctx = shadowCanvas.getContext("2d");
    if (sctx) {
      const grad = sctx.createRadialGradient(128, 128, 14, 128, 128, 124);
      grad.addColorStop(0, "rgba(0, 229, 255, 0.22)");
      grad.addColorStop(0.55, "rgba(15, 23, 42, 0.45)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const floorShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.position.y = 0.004;
    scene.add(floorShadow);

    // Materials matching the physical frosted white 3D-printed Rufus + blue SG90s
    const plaShellMat = new THREE.MeshPhysicalMaterial({
      color: 0xeaf1f8,
      roughness: 0.42,
      metalness: 0.04,
      transmission: 0.22,
      thickness: 0.6,
      transparent: true,
      opacity: 0.94,
    });
    const plaSolidMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.48,
      metalness: 0.05,
    });
    const baseSledMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.52,
      metalness: 0.08,
    });
    const sg90BlueMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.35,
      metalness: 0.15,
    });
    const pcbGreenMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      emissive: 0x052e16,
      emissiveIntensity: 0.4,
      roughness: 0.45,
      metalness: 0.25,
    });
    const speakerMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.55,
      metalness: 0.45,
    });
    const oledGlassMat = new THREE.MeshStandardMaterial({
      color: 0x050911,
      roughness: 0.15,
      metalness: 0.2,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const internalLedMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.55,
    });

    // Root Character Group (scaled cleanly to leave breathing room inside viewport)
    const dogGroup = new THREE.Group();
    dogGroup.scale.setScalar(0.82);
    scene.add(dogGroup);

    // Interactive part registry for Raycaster hover glow
    const partMeshes: Array<{ mesh: THREE.Object3D; nodeId: ComponentNodeId }> = [];
    const partMaterials: Record<ComponentNodeId, THREE.MeshStandardMaterial[]> = {
      brain: [plaShellMat],
      oled: [oledGlassMat, plaSolidMat],
      speaker: [speakerMat],
      legs: [sg90BlueMat, plaSolidMat],
      power: [baseSledMat],
    };
    const registerPart = (obj: THREE.Object3D, nodeId: ComponentNodeId) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          partMeshes.push({ mesh: child, nodeId });
        }
      });
    };

    // 1. Frosted White Rounded Torso Shell (matches photo proportions)
    const torsoGroup = new THREE.Group();
    const torsoShell = new THREE.Mesh(
      createRoundedBoxGeometry(1.12, 0.72, 1.38, 0.08, 4),
      plaShellMat
    );
    torsoShell.position.set(0, 0.74, 0);
    torsoGroup.add(torsoShell);

    // Subtle vertical PLA ribs along sides (from photo)
    for (let i = -3; i <= 3; i++) {
      const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.52, 0.045), plaSolidMat);
      ribL.position.set(-0.565, 0.74, i * 0.16);
      const ribR = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.52, 0.045), plaSolidMat);
      ribR.position.set(0.565, 0.74, i * 0.16);
      torsoGroup.add(ribL, ribR);
    }

    // Internal ESP32 PCB glow faintly visible through frosted shell
    const espBoard = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.88), pcbGreenMat);
    espBoard.position.set(0, 0.62, 0.04);
    const espGlow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.48), internalLedMat);
    espGlow.position.set(0, 0.68, 0.06);
    torsoGroup.add(espBoard, espGlow);
    dogGroup.add(torsoGroup);
    registerPart(torsoGroup, "brain");

    // 2. Lower Servo Sled & USB-C Power Rail
    const powerGroup = new THREE.Group();
    const bottomSled = new THREE.Mesh(
      createRoundedBoxGeometry(1.16, 0.12, 1.44, 0.03, 3),
      baseSledMat
    );
    bottomSled.position.set(0, 0.34, 0);
    powerGroup.add(bottomSled);

    const usbPort = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.08), speakerMat);
    usbPort.position.set(0, 0.35, -0.73);
    powerGroup.add(usbPort);
    dogGroup.add(powerGroup);
    registerPart(powerGroup, "power");

    // 3. Recessed Circular 8-ohm Speaker Bay (on front/side face like photo)
    const speakerGroup = new THREE.Group();
    const spkRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.27, 0.06, 32),
      plaSolidMat
    );
    spkRing.rotation.x = Math.PI / 2;
    spkRing.position.set(0, 0.72, 0.68);
    const spkCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.18, 0.07, 28),
      speakerMat
    );
    spkCone.rotation.x = Math.PI / 2;
    spkCone.position.set(0, 0.72, 0.685);
    const spkSlot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.08), oledGlassMat);
    spkSlot.position.set(0, 0.91, 0.685);
    speakerGroup.add(spkRing, spkCone, spkSlot);
    dogGroup.add(speakerGroup);
    registerPart(speakerGroup, "speaker");

    // 4. Square Rounded-Corner Head Housing + 1.3" SH1106 OLED + Internal Amp PCB
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.12, 0.28);
    dogGroup.add(headPivot);

    const headHousing = new THREE.Mesh(
      createRoundedBoxGeometry(0.84, 0.74, 0.24, 0.06, 4),
      plaShellMat
    );
    headHousing.position.set(0, 0.39, 0.06);
    headPivot.add(headHousing);

    // Green HW-104 amp board silhouette inside head cavity (seen in real photo!)
    const headPcb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.03), pcbGreenMat);
    headPcb.position.set(0, 0.38, 0.02);
    headPivot.add(headPcb);

    // 1.3" SH1106 OLED Screen on front of head housing
    const oledBezel = new THREE.Mesh(
      createRoundedBoxGeometry(0.66, 0.44, 0.03, 0.02, 2),
      oledGlassMat
    );
    oledBezel.position.set(0, 0.4, 0.185);
    headPivot.add(oledBezel);

    const leftEye = new THREE.Mesh(
      createRoundedBoxGeometry(0.17, 0.2, 0.02, 0.03, 2),
      eyeMat
    );
    leftEye.position.set(-0.15, 0.4, 0.205);
    const rightEye = new THREE.Mesh(
      createRoundedBoxGeometry(0.17, 0.2, 0.02, 0.03, 2),
      eyeMat
    );
    rightEye.position.set(0.15, 0.4, 0.205);
    headPivot.add(leftEye, rightEye);
    registerPart(headPivot, "oled");

    // 5. 4x Blue SG90 Servos + White Pill-Shaped Side Legs (from real photo!)
    const legsGroup = new THREE.Group();
    dogGroup.add(legsGroup);

    const makeLeg = (xSide: number, zPos: number) => {
      const servoBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.34), sg90BlueMat);
      servoBody.position.set(xSide * 0.44, 0.34, zPos);
      legsGroup.add(servoBody);

      const pivot = new THREE.Group();
      pivot.position.set(xSide * 0.64, 0.34, zPos);

      const hornHub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.08, 16),
        plaSolidMat
      );
      hornHub.rotation.z = Math.PI / 2;
      pivot.add(hornHub);

      const pillLeg = new THREE.Mesh(
        createRoundedBoxGeometry(0.14, 0.46, 0.2, 0.055, 4),
        plaSolidMat
      );
      pillLeg.position.set(xSide * 0.05, -0.14, 0);
      pivot.add(pillLeg);

      legsGroup.add(pivot);
      return pivot;
    };

    const legFL = makeLeg(-1, 0.42);
    const legFR = makeLeg(1, 0.42);
    const legBL = makeLeg(-1, -0.42);
    const legBR = makeLeg(1, -0.42);
    registerPart(legsGroup, "legs");

    // Orbit Drag + Raycaster Hover
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(-99, -99);
    let hoveredNode: ComponentNodeId | null = null;
    let yaw = 0.56;
    let pitch = 0.25;
    let radius = 5.45;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const dom = renderer.domElement;

    const updateHoverRaycast = (clientX: number, clientY: number) => {
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      pointerNdc.x = (localX / rect.width) * 2 - 1;
      pointerNdc.y = -(localY / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        partMeshes.map((p) => p.mesh),
        false
      );
      if (hits.length > 0) {
        const match = partMeshes.find((p) => p.mesh === hits[0].object);
        if (match) {
          hoveredNode = match.nodeId;
          dom.style.cursor = dragging ? "grabbing" : "pointer";
          setHovered({
            id: match.nodeId,
            x: Math.min(Math.max(localX, 110), rect.width - 110),
            y: Math.max(localY - 16, 54),
          });
          return;
        }
      }
      hoveredNode = null;
      dom.style.cursor = dragging ? "grabbing" : "grab";
      setHovered(null);
    };

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      dom.style.cursor = "grabbing";
      dom.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        yaw -= dx * 0.008;
        pitch = Math.max(0.06, Math.min(1.05, pitch + dy * 0.006));
        setHovered(null);
        return;
      }
      updateHoverRaycast(e.clientX, e.clientY);
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      dom.style.cursor = "grab";
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onPointerLeave = () => {
      if (!dragging) {
        hoveredNode = null;
        setHovered(null);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.max(3.2, Math.min(7.2, radius + e.deltaY * 0.003));
    };

    dom.addEventListener("pointerdown", onPointerDown);
    dom.addEventListener("pointermove", onPointerMove);
    dom.addEventListener("pointerup", onPointerUp);
    dom.addEventListener("pointerleave", onPointerLeave);
    dom.addEventListener("wheel", onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Tab-gated Animation Loop
    let rafId = 0;
    const smoothAngles = [90, 90, 90, 90];

    const animate = (nowMs: number) => {
      rafId = window.requestAnimationFrame(animate);
      if (document.visibilityState === "hidden") return;

      const t = nowMs * 0.001;
      const { online: isOn, activeMood: mood, servoAngles: targetDeg, servosAttached: attached } = liveRef.current;

      if (!dragging && !hoveredNode) {
        yaw += 0.002;
      }

      camera.position.x = Math.sin(yaw) * Math.cos(pitch) * radius;
      camera.position.y = 0.7 + Math.sin(pitch) * radius * 0.62;
      camera.position.z = Math.cos(yaw) * Math.cos(pitch) * radius;
      camera.lookAt(0, 0.66, 0.04);

      // Animate 4 SG90 legs cleanly from live telemetry angles
      for (let i = 0; i < 4; i++) {
        smoothAngles[i] += (targetDeg[i] - smoothAngles[i]) * 0.15;
      }
      legFL.rotation.x = THREE.MathUtils.degToRad(smoothAngles[0] - 90);
      legFR.rotation.x = THREE.MathUtils.degToRad(90 - smoothAngles[1]);
      legBL.rotation.x = THREE.MathUtils.degToRad(smoothAngles[2] - 90);
      legBR.rotation.x = THREE.MathUtils.degToRad(90 - smoothAngles[3]);

      dogGroup.position.y = isOn ? Math.sin(t * 2.0) * 0.012 : 0;
      headPivot.rotation.y =
        mood === "thinking" ? 0.22 : mood === "confused" ? Math.sin(t * 6.0) * 0.14 : Math.sin(t * 0.8) * 0.04;
      headPivot.rotation.x = mood === "sleepy" ? 0.14 : 0;

      // Mood color + subtle internal ESP32 LED glow
      const hexColor = isOn ? MOOD_COLORS[mood] ?? 0x00e5ff : 0x64748b;
      eyeMat.color.setHex(hexColor);
      internalLedMat.color.setHex(isOn ? (attached ? 0xfbbf24 : 0x00e5ff) : 0x334155);
      internalLedMat.opacity = isOn ? 0.45 + Math.sin(t * 3.0) * 0.15 : 0.12;

      const isBlinking = isOn && (t % 4.3) > 4.16;
      const eyeScaleY = isBlinking ? 0.08 : mood === "sleepy" ? 0.4 : mood === "happy" ? 0.72 : 1.0;
      leftEye.scale.y = eyeScaleY;
      rightEye.scale.y = eyeScaleY;

      // Subtle hover glow ONLY on the currently hovered 3D component
      (Object.keys(partMaterials) as ComponentNodeId[]).forEach((nid) => {
        const isHit = hoveredNode === nid;
        partMaterials[nid].forEach((mat) => {
          if ("emissive" in mat && mat !== pcbGreenMat) {
            mat.emissive.setHex(isHit ? 0x0284c7 : 0x000000);
            mat.emissiveIntensity = isHit ? 0.35 : 0;
          }
        });
      });

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener("pointerdown", onPointerDown);
      dom.removeEventListener("pointermove", onPointerMove);
      dom.removeEventListener("pointerup", onPointerUp);
      dom.removeEventListener("pointerleave", onPointerLeave);
      dom.removeEventListener("wheel", onWheel);
      shadowTex.dispose();
      renderer.dispose();
    };
  }, []);

  const hoveredInfo = hovered ? callouts[hovered.id] : null;

  return (
    <div className="rufus-3d-stage">
      <div ref={hostRef} className="rufus-3d-canvas-host" />
      {hovered && hoveredInfo && (
        <div
          className="rufus-hover-tooltip"
          style={{ left: `${hovered.x}px`, top: `${hovered.y}px` }}
        >
          <div className="hover-tip-top">
            <span className={`badge-dot tone-${hoveredInfo.tone}`} />
            <span className="hover-tip-title">{hoveredInfo.title}</span>
            <span className={`hover-tip-state tone-${hoveredInfo.tone}`}>
              {hoveredInfo.stateLabel}
            </span>
          </div>
          <div className="hover-tip-pin">{hoveredInfo.pin}</div>
          {hoveredInfo.detail && <div className="hover-tip-detail">{hoveredInfo.detail}</div>}
        </div>
      )}
    </div>
  );
};
