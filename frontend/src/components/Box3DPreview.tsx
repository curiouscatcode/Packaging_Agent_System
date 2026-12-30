"use client";

import * as React from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { MasterContainer } from "@/types/master-container";
import { MockupRenderParams } from "@/lib/agents/mockup";
import { INDUSTRY_PRESETS } from "@/lib/industries";
import { Cube, DownloadSimple } from "@phosphor-icons/react";

interface Box3DPreviewProps {
  container: MasterContainer;
  maxPx?: number;
  heightClass?: string;
  darkMode?: boolean;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/).filter(Boolean);
  let line = "";
  let cy = y;
  let count = 0;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      cy += lineHeight;
      count++;
      if (count >= maxLines) return cy;
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line && count < maxLines) {
    ctx.fillText(line, x, cy);
    cy += lineHeight;
  }
  return cy;
}

function createFrontTexture(
  container: MasterContainer,
  logoImg: HTMLImageElement | null,
  heroImg: HTMLImageElement | null
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;

  const primary = container.inputs.style.primary_hex ?? "#D4A017";
  const secondary = container.inputs.style.secondary_hex ?? "#F4F1EA";
  const textHex = container.inputs.style.text_hex ?? "#181818";
  const fontStyle = container.inputs.style.font_style ?? "Geometric Sans";
  const layoutStyle = container.inputs.style.layout_style ?? "Minimal";
  const frontPattern = container.inputs.style.front_pattern ?? "none";
  const finish = container.inputs.print_finish.surface_finish ?? "matte";
  const isFoil = container.inputs.print_finish.embellishments === "foil";

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle paper fiber grain for matte / kraft finishes
  if (finish === "matte" || finish === "soft_touch") {
    ctx.fillStyle = finish === "matte" ? "rgba(0,0,0,0.035)" : "rgba(255,255,255,0.025)";
    for (let i = 0; i < 650; i++) {
      const gx = (i * 197) % canvas.width;
      const gy = (i * 313) % canvas.height;
      ctx.fillRect(gx, gy, 3, 1.5);
    }
  }

  // Front Pattern / Motif
  if (frontPattern === "color_band") {
    ctx.fillStyle = secondary;
    ctx.fillRect(0, canvas.height * 0.7, canvas.width, canvas.height * 0.3);
  } else if (frontPattern === "arch") {
    ctx.save();
    ctx.fillStyle = secondary;
    ctx.globalAlpha = 0.22;
    const aw = canvas.width * 0.72;
    const ax = (canvas.width - aw) / 2;
    const ay = canvas.height * 0.16;
    const r = aw / 2;
    ctx.beginPath();
    ctx.moveTo(ax, canvas.height * 0.86);
    ctx.lineTo(ax, ay + r);
    ctx.arc(canvas.width / 2, ay + r, r, Math.PI, 0);
    ctx.lineTo(ax + aw, canvas.height * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  } else if (frontPattern === "foil_frame") {
    ctx.strokeStyle = isFoil ? "#D4AF37" : textHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);
  } else if (frontPattern === "botanical") {
    ctx.save();
    ctx.strokeStyle = textHex;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(canvas.width * 0.78, canvas.height * 0.92);
    ctx.quadraticCurveTo(canvas.width * 0.7, canvas.height * 0.76, canvas.width * 0.82, canvas.height * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(canvas.width * 0.71, canvas.height * 0.76, 28, 52, -0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(canvas.width * 0.83, canvas.height * 0.7, 28, 52, 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (frontPattern === "grid") {
    ctx.save();
    ctx.strokeStyle = textHex;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 2;
    [0.22, 0.62, 0.84].forEach((ratio) => {
      ctx.beginPath();
      ctx.moveTo(40, canvas.height * ratio);
      ctx.lineTo(canvas.width - 40, canvas.height * ratio);
      ctx.stroke();
    });
    ctx.restore();
  }

  // Subtle outer border frame
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  // Optional Callout Badge pill (top-right)
  const calloutBadge = container.inputs.brand.callout_badge?.trim();
  if (calloutBadge) {
    ctx.save();
    const bw = Math.min(Math.max(calloutBadge.length * 16 + 44, 140), 260);
    const bx = canvas.width - bw - 48;
    const by = 48;
    ctx.fillStyle = textHex;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 46, 23);
    ctx.fill();
    ctx.fillStyle = primary;
    ctx.font = "700 22px monospace";
    ctx.textAlign = "center";
    ctx.fillText(calloutBadge.slice(0, 16), bx + bw / 2, by + 30);
    ctx.restore();
  }

  const fontFamily =
    fontStyle === "Modern Serif"
      ? "Georgia, serif"
      : fontStyle === "Monospace Technical"
        ? "monospace"
        : "system-ui, -apple-system, sans-serif";

  const isLeftAligned =
    layoutStyle === "Bold Statement" || layoutStyle === "Utilitarian Dense";
  const textX = isLeftAligned ? 64 : canvas.width / 2;
  ctx.textAlign = isLeftAligned ? "left" : "center";
  ctx.fillStyle = textHex;

  if (layoutStyle === "Editorial Grid") {
    ctx.save();
    ctx.font = `600 22px monospace`;
    ctx.textAlign = "left";
    ctx.globalAlpha = 0.7;
    ctx.fillText(`${container.meta.project_id} · EDITORIAL`, 56, 78);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = textHex;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(56, 104);
    ctx.lineTo(canvas.width - 56, 104);
    ctx.stroke();
    ctx.restore();
  }

  let yCursor = 240;
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const maxLogoW = 240;
    const maxLogoH = 110;
    const ratio = Math.min(maxLogoW / logoImg.naturalWidth, maxLogoH / logoImg.naturalHeight);
    const drawW = logoImg.naturalWidth * ratio;
    const drawH = logoImg.naturalHeight * ratio;
    const drawX = isLeftAligned ? 64 : (canvas.width - drawW) / 2;
    ctx.drawImage(logoImg, drawX, 130, drawW, drawH);
    yCursor = 290;
  }

  // Brand name
  const titleSize = layoutStyle === "Bold Statement" ? 64 : 52;
  ctx.font = `700 ${titleSize}px ${fontFamily}`;
  yCursor = wrapCanvasText(
    ctx,
    (container.inputs.brand.brand_name ?? "BRAND").toUpperCase(),
    textX,
    yCursor,
    canvas.width - 128,
    titleSize * 1.15,
    3
  );

  // Product name
  ctx.font = `500 32px ${fontFamily}`;
  ctx.globalAlpha = 0.88;
  wrapCanvasText(
    ctx,
    container.inputs.brand.product_name ?? "Product Name",
    textX,
    yCursor + 18,
    canvas.width - 128,
    40,
    3
  );
  ctx.globalAlpha = 1;

  // Foil accent rule
  if (isFoil) {
    const grad = ctx.createLinearGradient(64, 0, canvas.width - 64, 0);
    grad.addColorStop(0, "#D4AF37");
    grad.addColorStop(0.5, "#FFF2B2");
    grad.addColorStop(1, "#B8860B");
    ctx.fillStyle = grad;
    const ruleW = 180;
    const ruleX = isLeftAligned ? 64 : (canvas.width - ruleW) / 2;
    ctx.fillRect(ruleX, yCursor + 115, ruleW, 6);
    ctx.fillStyle = textHex;
  }

  // Optional Hero Product Image (lower-middle front)
  if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
    const maxHW = 340;
    const maxHH = 260;
    const ratio = Math.min(maxHW / heroImg.naturalWidth, maxHH / heroImg.naturalHeight);
    const drawW = heroImg.naturalWidth * ratio;
    const drawH = heroImg.naturalHeight * ratio;
    ctx.drawImage(heroImg, (canvas.width - drawW) / 2, canvas.height * 0.56, drawW, drawH);
  }

  // Bottom volume / metadata
  ctx.font = `600 24px monospace`;
  ctx.globalAlpha = 0.82;
  if (layoutStyle === "Utilitarian Dense") {
    ctx.textAlign = "left";
    ctx.fillText(container.inputs.brand.volume ?? "", 64, canvas.height - 68);
    ctx.textAlign = "right";
    ctx.fillText(container.inputs.content.pao_months ?? "12M", canvas.width - 64, canvas.height - 68);
  } else {
    ctx.fillText(container.inputs.brand.volume ?? "", textX, canvas.height - 68);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBackTexture(container: MasterContainer): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;

  const secondary = container.inputs.style.secondary_hex ?? "#F4F1EA";
  const cleanSec = secondary.replace("#", "");
  const secLum = /^[0-9a-fA-F]{6}$/.test(cleanSec)
    ? (0.299 * parseInt(cleanSec.slice(0, 2), 16) +
        0.587 * parseInt(cleanSec.slice(2, 4), 16) +
        0.114 * parseInt(cleanSec.slice(4, 6), 16)) /
      255
    : 0.9;
  const textHex = secLum > 0.55 ? "#181818" : "#F4F1EA";
  const industry = container.inputs.content.industry ?? "cosmetics";
  const ind = INDUSTRY_PRESETS[industry];

  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (industry === "supplements" || industry === "food") {
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillRect(42, 48, canvas.width - 84, 362);
    ctx.strokeStyle = "#181818";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(42, 102);
    ctx.lineTo(canvas.width - 42, 102);
    ctx.stroke();
  }

  ctx.fillStyle = textHex;
  ctx.textAlign = "left";

  ctx.font = "700 24px system-ui, sans-serif";
  ctx.fillText(ind.artworkPrimaryHeader, 56, 86);
  ctx.font = "400 22px system-ui, sans-serif";
  let nextY = wrapCanvasText(
    ctx,
    container.inputs.content.ingredients ?? "",
    56,
    134,
    canvas.width - 112,
    30,
    9
  );

  if (industry === "supplements" || industry === "food") {
    const boxBottom = Math.max(nextY + 20, 410);
    ctx.strokeStyle = "#181818";
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 48, canvas.width - 84, boxBottom - 48);
    nextY = boxBottom + 44;
  } else {
    nextY = Math.max(nextY + 28, 440);
  }
  ctx.font = "700 24px system-ui, sans-serif";
  ctx.fillText(ind.artworkSecondaryHeader, 56, nextY);
  ctx.font = "400 22px system-ui, sans-serif";
  wrapCanvasText(
    ctx,
    container.inputs.content.directions ?? "",
    56,
    nextY + 36,
    canvas.width - 112,
    30,
    5
  );

  // Commercial & Traceability Block (MRP, Mfg, Exp, Batch, Origin, Mfg. by)
  const traceLine1 = [
    container.inputs.content.mrp ? `MRP: ${container.inputs.content.mrp}` : "",
    container.inputs.content.mfg_date ? `Mfg: ${container.inputs.content.mfg_date}` : "",
    container.inputs.content.expiry_date ? `Exp: ${container.inputs.content.expiry_date}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const traceLine2 = [
    container.inputs.content.batch_code ? `Batch: ${container.inputs.content.batch_code}` : "",
    container.inputs.content.country_of_origin ?? "",
    container.inputs.content.manufacturer_info ?? "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (traceLine1 || traceLine2) {
    ctx.font = "600 18px monospace";
    ctx.fillStyle = textHex;
    if (traceLine1) ctx.fillText(traceLine1.slice(0, 56), 56, canvas.height - 252);
    if (traceLine2) ctx.fillText(traceLine2.slice(0, 56), 56, canvas.height - 224);
  }

  // Scannable-style barcode block
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(56, canvas.height - 196, 260, 92);
  ctx.fillStyle = "#181818";
  const gtin = container.inputs.content.gtin ?? "0850012345678";
  for (let i = 0; i < 42; i++) {
    const bw = (i * 7 + gtin.charCodeAt(i % gtin.length)) % 3 === 0 ? 4 : 2;
    ctx.fillRect(72 + i * 5.4, canvas.height - 184, bw, 58);
  }
  ctx.font = "600 18px monospace";
  ctx.textAlign = "center";
  ctx.fillText(gtin, 186, canvas.height - 112);

  // Compliance Icons (Food Veg/Non-Veg Dot, Retail CE + WEEE)
  if (industry === "food") {
    const isNonVeg = (container.inputs.content.pao_months ?? "").toLowerCase().includes("non-veg");
    const dotCol = isNonVeg ? "#8B3A1A" : "#15803D";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(canvas.width - 124, canvas.height - 178, 64, 64);
    ctx.strokeStyle = dotCol;
    ctx.lineWidth = 5;
    ctx.strokeRect(canvas.width - 124, canvas.height - 178, 64, 64);
    ctx.fillStyle = dotCol;
    ctx.beginPath();
    ctx.arc(canvas.width - 92, canvas.height - 146, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (industry === "retail") {
    ctx.fillStyle = textHex;
    ctx.font = "700 38px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("CE", canvas.width - 126, canvas.height - 132);
    ctx.strokeStyle = textHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(canvas.width - 106, canvas.height - 170, 44, 48);
    ctx.beginPath();
    ctx.moveTo(canvas.width - 112, canvas.height - 176);
    ctx.lineTo(canvas.width - 56, canvas.height - 116);
    ctx.moveTo(canvas.width - 56, canvas.height - 176);
    ctx.lineTo(canvas.width - 112, canvas.height - 116);
    ctx.stroke();
  }

  // Footer
  ctx.fillStyle = textHex;
  ctx.textAlign = "left";
  ctx.font = "600 20px monospace";
  ctx.fillText(
    `${ind.artworkFooterPrefix}: ${container.inputs.content.pao_months ?? ind.defaultBadge} · ${container.inputs.content.target_market ?? ""}`,
    56,
    canvas.height - 56
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSideTexture(container: MasterContainer): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;

  const secondary = container.inputs.style.secondary_hex ?? "#F4F1EA";
  const cleanSec = secondary.replace("#", "");
  const secLum = /^[0-9a-fA-F]{6}$/.test(cleanSec)
    ? (0.299 * parseInt(cleanSec.slice(0, 2), 16) +
        0.587 * parseInt(cleanSec.slice(2, 4), 16) +
        0.114 * parseInt(cleanSec.slice(4, 6), 16)) /
      255
    : 0.9;
  const textHex = secLum > 0.55 ? "#181818" : "#F4F1EA";

  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = textHex;
  ctx.font = "600 32px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText((container.inputs.brand.brand_name ?? "BRAND").toUpperCase(), 0, 10);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function Box3DPreview({
  container,
  heightClass = "h-80",
  darkMode = false,
}: Box3DPreviewProps) {
  const mountRef = React.useRef<HTMLDivElement>(null);
  const rendererRef = React.useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = React.useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = React.useRef<OrbitControls | null>(null);
  const lidPivotRef = React.useRef<THREE.Group | null>(null);
  const lidTargetRef = React.useRef(0);

  const [lidOpen, setLidOpen] = React.useState(false);
  const [autoRotate, setAutoRotate] = React.useState(false);
  const [logoImg, setLogoImg] = React.useState<HTMLImageElement | null>(null);
  const [heroImg, setHeroImg] = React.useState<HTMLImageElement | null>(null);

  const renderParams = container.outputs.mockup
    .render_params as MockupRenderParams | null;
  const dims = renderParams?.dimensions_mm ?? {
    l: container.inputs.structure.internal_dims_mm.l ?? 90,
    w: container.inputs.structure.internal_dims_mm.w ?? 90,
    d: container.inputs.structure.internal_dims_mm.d ?? 230,
  };

  const finish = container.inputs.print_finish.surface_finish ?? "matte";
  const lightingPreset = container.inputs.presentation.lighting ?? "clinical";
  const templateId = container.inputs.structure.template_id ?? "rte";
  const crossSection = container.inputs.product.cross_section ?? "round";
  const insertRequired = Boolean(container.inputs.structure.insert.required);
  const logoDataUrl = container.inputs.brand.logo_data_url ?? null;
  const heroImageUrl = container.inputs.brand.hero_image_url ?? null;

  React.useEffect(() => {
    if (!logoDataUrl) {
      queueMicrotask(() => setLogoImg(null));
      return;
    }
    const img = new Image();
    img.onload = () => setLogoImg(img);
    img.src = logoDataUrl;
  }, [logoDataUrl]);

  React.useEffect(() => {
    if (!heroImageUrl) {
      queueMicrotask(() => setHeroImg(null));
      return;
    }
    const img = new Image();
    img.onload = () => setHeroImg(img);
    img.src = heroImageUrl;
  }, [heroImageUrl]);

  React.useEffect(() => {
    lidTargetRef.current = lidOpen ? -Math.PI * 0.58 : 0;
  }, [lidOpen]);

  React.useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
      controlsRef.current.autoRotateSpeed = 2.0;
    }
  }, [autoRotate]);

  const setCameraView = (view: "iso" | "front" | "back" | "side" | "top") => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    setAutoRotate(false);
    const dist = 4.2;
    if (view === "iso") cam.position.set(2.4, 1.8, 3.1);
    if (view === "front") cam.position.set(0, 0.25, dist);
    if (view === "back") cam.position.set(0, 0.25, -dist);
    if (view === "side") cam.position.set(dist, 0.25, 0);
    if (view === "top") cam.position.set(0, dist, 0.4);
    ctrl.target.set(0, 0, 0);
    ctrl.update();
  };

  const handleExportPng = () => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const dataUrl = renderer.domElement.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${container.meta.project_id}-3d-mockup.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  React.useEffect(() => {
    const host = mountRef.current;
    if (!host) return;

    const width = Math.max(host.clientWidth, 320);
    const height = Math.max(host.clientHeight, 260);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(2.4, 1.8, 3.1);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    rendererRef.current = renderer;

    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 7.5;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 2.0;
    controlsRef.current = controls;

    // Normalized box dimensions (largest axis = 2.1 units)
    const maxAxis = Math.max(dims.l, dims.w, dims.d, 1);
    const scale = 2.1 / maxAxis;
    const bw = dims.l * scale;
    const bh = dims.d * scale;
    const bd = dims.w * scale;

    // Materials from finish
    const roughness = finish === "glossy" ? 0.18 : finish === "soft_touch" ? 0.78 : 0.92;
    const metalness = finish === "glossy" ? 0.08 : 0.02;

    const primaryHex = container.inputs.style.primary_hex ?? "#D4A017";
    const secondaryHex = container.inputs.style.secondary_hex ?? "#F4F1EA";

    const frontTex = createFrontTexture(container, logoImg, heroImg);
    const backTex = createBackTexture(container);
    const sideTex = createSideTexture(container);

    const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness, metalness });
    const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness, metalness });
    const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness, metalness });
    const solidPrimaryMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(primaryHex),
      roughness,
      metalness,
    });
    const innerBoardMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#e8e2d5"),
      roughness: 0.9,
      side: THREE.DoubleSide,
    });

    const boxGroup = new THREE.Group();
    scene.add(boxGroup);

    const wallT = 0.014;

    // Front face (+Z)
    const frontMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, wallT), [
      sideMat, sideMat, solidPrimaryMat, solidPrimaryMat, frontMat, innerBoardMat,
    ]);
    frontMesh.position.set(0, 0, bd / 2 - wallT / 2);
    frontMesh.castShadow = true;
    frontMesh.receiveShadow = false;
    boxGroup.add(frontMesh);

    // Back face (-Z)
    const backMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, wallT), [
      sideMat, sideMat, solidPrimaryMat, solidPrimaryMat, innerBoardMat, backMat,
    ]);
    backMesh.position.set(0, 0, -bd / 2 + wallT / 2);
    backMesh.castShadow = true;
    backMesh.receiveShadow = false;
    boxGroup.add(backMesh);

    // Left face (-X)
    const leftMesh = new THREE.Mesh(new THREE.BoxGeometry(wallT, bh, bd), [
      innerBoardMat, sideMat, solidPrimaryMat, solidPrimaryMat, sideMat, sideMat,
    ]);
    leftMesh.position.set(-bw / 2 + wallT / 2, 0, 0);
    leftMesh.castShadow = true;
    leftMesh.receiveShadow = false;
    boxGroup.add(leftMesh);

    // Right face (+X)
    const rightMesh = new THREE.Mesh(new THREE.BoxGeometry(wallT, bh, bd), [
      sideMat, innerBoardMat, solidPrimaryMat, solidPrimaryMat, sideMat, sideMat,
    ]);
    rightMesh.position.set(bw / 2 - wallT / 2, 0, 0);
    rightMesh.castShadow = true;
    rightMesh.receiveShadow = false;
    boxGroup.add(rightMesh);

    // Subtle folded-board crease/bevel edge highlight
    const edgeLines = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(bw + 0.002, bh + 0.002, bd + 0.002)),
      new THREE.LineBasicMaterial({
        color: darkMode ? 0xffffff : 0x000000,
        transparent: true,
        opacity: darkMode ? 0.14 : 0.12,
      })
    );
    boxGroup.add(edgeLines);

    // Bottom face (-Y)
    const bottomMesh = new THREE.Mesh(
      new THREE.BoxGeometry(bw, wallT, bd),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(secondaryHex),
        roughness,
        metalness,
      })
    );
    bottomMesh.position.set(0, -bh / 2 + wallT / 2, 0);
    bottomMesh.castShadow = true;
    bottomMesh.receiveShadow = true;
    boxGroup.add(bottomMesh);

    // Articulated Top Lid (hinged at back-top edge)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, bh / 2, -bd / 2);
    lidPivot.rotation.x = lidTargetRef.current;
    lidPivotRef.current = lidPivot;
    boxGroup.add(lidPivot);

    const lidMesh = new THREE.Mesh(
      new THREE.BoxGeometry(bw, wallT, bd),
      solidPrimaryMat
    );
    lidMesh.position.set(0, -wallT / 2, bd / 2);
    lidMesh.castShadow = true;
    lidPivot.add(lidMesh);

    // Product bottle/container inside (visible when lid opens)
    const pL = (container.inputs.product.envelope_mm.l ?? 70) * scale;
    const pW = (container.inputs.product.envelope_mm.w ?? 70) * scale;
    const pH = (container.inputs.product.envelope_mm.h ?? 180) * scale;

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#d9ebe8"),
      roughness: 0.15,
      metalness: 0.05,
      transmission: 0.45,
      transparent: true,
      opacity: 0.88,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#1f1f1f"),
      roughness: 0.35,
      metalness: 0.4,
    });

    const bodyH = pH * 0.8;
    const bodyGeo =
      crossSection === "round"
        ? new THREE.CylinderGeometry(Math.min(pL, pW) * 0.46, Math.min(pL, pW) * 0.46, bodyH, 28)
        : new THREE.BoxGeometry(pL * 0.88, bodyH, pW * 0.88);
    const productMesh = new THREE.Mesh(bodyGeo, glassMat);
    productMesh.position.set(0, -bh / 2 + bodyH / 2 + wallT, 0);
    boxGroup.add(productMesh);

    const capH = pH * 0.16;
    const capGeo =
      crossSection === "round"
        ? new THREE.CylinderGeometry(Math.min(pL, pW) * 0.24, Math.min(pL, pW) * 0.24, capH, 24)
        : new THREE.BoxGeometry(pL * 0.5, capH, pW * 0.5);
    const capMesh = new THREE.Mesh(capGeo, capMat);
    capMesh.position.set(0, -bh / 2 + bodyH + capH / 2 + wallT, 0);
    boxGroup.add(capMesh);

    if (insertRequired) {
      const insertMesh = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.94, wallT * 1.4, bd * 0.94),
        innerBoardMat
      );
      insertMesh.position.set(0, bh * 0.18, 0);
      boxGroup.add(insertMesh);
    }

    // Studio floor shadow catcher
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.ShadowMaterial({ opacity: darkMode ? 0.42 : 0.16 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -bh / 2 - 0.01;
    floor.receiveShadow = true;
    scene.add(floor);

    // 3-Point Studio Lighting (Clinical Softbox vs Warm Sunlight)
    const isWarm = lightingPreset === "warm_sunlight";
    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(
      isWarm ? 0xfff5e4 : 0xffffff,
      isWarm ? 0x6b5842 : 0x52565e,
      isWarm ? 1.0 : 1.15
    );
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(isWarm ? 0xffe4c4 : 0xffffff, isWarm ? 1.65 : 1.55);
    keyLight.position.set(3.2, 4.6, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.95);
    fillLight.position.set(-3.0, 1.8, 3.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(isWarm ? 0xffcb94 : 0xd8e8ff, 0.85);
    rimLight.position.set(-3.2, 2.8, -3.5);
    scene.add(rimLight);

    const handleResize = () => {
      if (!host) return;
      const w = Math.max(host.clientWidth, 320);
      const h = Math.max(host.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(host);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (lidPivotRef.current) {
        lidPivotRef.current.rotation.x +=
          (lidTargetRef.current - lidPivotRef.current.rotation.x) * 0.14;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      frontTex.dispose();
      backTex.dispose();
      sideTex.dispose();
      renderer.dispose();
    };
  }, [
    container,
    dims.l,
    dims.w,
    dims.d,
    finish,
    lightingPreset,
    crossSection,
    insertRequired,
    darkMode,
    logoImg,
    heroImg,
    autoRotate,
  ]);

  return (
    <div className="rounded-xl border border-[#e5e3e3] bg-[#faf9f9] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e3e3] bg-[#ffffff] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-[#444746]">
          <Cube size={14} weight="bold" className="text-[#0b57d0]" />
          <span className="font-mono">
            {dims.l}×{dims.w}×{dims.d} mm · {templateId.toUpperCase()} · {crossSection} · {finish} · WebGL
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {(["iso", "front", "back", "side", "top"] as const).map((view) => (
            <button
              key={view}
              type="button"
              onClick={() => setCameraView(view)}
              className="rounded-full bg-[#f2f0f0] px-2.5 py-0.5 text-[11px] font-medium text-[#1f1f1f] hover:bg-[#e5e3e3] capitalize"
            >
              {view}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              autoRotate
                ? "bg-[#9dd2ff] text-[#000000]"
                : "bg-[#f2f0f0] text-[#1f1f1f]"
            }`}
          >
            {autoRotate ? "Stop" : "Spin"}
          </button>
          <button
            type="button"
            onClick={() => setLidOpen((v) => !v)}
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              lidOpen
                ? "bg-[#9dd2ff] text-[#000000]"
                : "bg-[#f2f0f0] text-[#1f1f1f]"
            }`}
          >
            {lidOpen ? "Close Lid" : "Open Lid"}
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 rounded-full bg-[#f2f0f0] px-2.5 py-0.5 text-[11px] font-medium text-[#0b57d0] hover:bg-[#e5e3e3]"
            title="Download studio 3D PNG"
          >
            <DownloadSimple size={12} weight="bold" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      <div
        ref={mountRef}
        className={`relative w-full ${heightClass} cursor-grab active:cursor-grabbing select-none overflow-hidden`}
        style={{
          background: darkMode
            ? lightingPreset === "warm_sunlight"
              ? "radial-gradient(circle at 50% 42%, #2a2117 0%, #131209 68%)"
              : "radial-gradient(circle at 50% 42%, #262930 0%, #141518 68%)"
            : lightingPreset === "warm_sunlight"
              ? "radial-gradient(circle at 50% 45%, #fff7eb 0%, #f2ebe1 75%)"
              : "radial-gradient(circle at 50% 45%, #ffffff 0%, #eef2f6 75%)",
        }}
      />
    </div>
  );
}
