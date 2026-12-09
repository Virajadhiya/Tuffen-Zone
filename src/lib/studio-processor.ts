export type StudioAnglePreset = "hero" | "floating" | "straight";

export interface StudioProcessOptions {
  angle: StudioAnglePreset;
  studioLighting: boolean;
  backgroundTone: "pure-white" | "soft-alabaster";
}

export interface StudioProcessedResult {
  /** Transparent subject cutout cached for instant angle re-rendering without re-running BG removal */
  cutoutDataUrl: string;
  /** Final white-background studio product photo */
  studioDataUrl: string;
  /** Which segmentation engine was used */
  engine: "ai-segmentation" | "smart-edge-cutout";
  width: number;
  height: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image."));
    img.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read image blob."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Downscale oversized camera photos (e.g. 12MP+) before processing for fast, reliable browser execution.
 */
async function downscaleSource(input: Blob | string, maxDim = 1280): Promise<Blob> {
  const url = typeof input === "string" ? input : URL.createObjectURL(input);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");
    ctx.drawImage(img, 0, 0, w, h);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Failed to encode working image."))),
        "image/png",
        0.95
      );
    });
  } finally {
    if (typeof input !== "string") {
      URL.revokeObjectURL(url);
    }
  }
}

/**
 * Fallback background removal using border color sampling + BFS flood-fill + soft alpha feathering.
 * Runs instantaneously in pure Canvas if the AI WASM model is unavailable offline.
 */
async function smartEdgeCutoutFallback(blob: Blob): Promise<string> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas 2D unavailable.");
    ctx.drawImage(img, 0, 0, w, h);

    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;

    // Sample border ring pixels to estimate dominant background color
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    const step = Math.max(1, Math.floor(Math.min(w, h) / 40));

    for (let x = 0; x < w; x += step) {
      for (const y of [0, 2, h - 3, h - 1]) {
        if (y < 0 || y >= h) continue;
        const idx = (y * w + x) * 4;
        sumR += data[idx];
        sumG += data[idx + 1];
        sumB += data[idx + 2];
        count++;
      }
    }
    for (let y = 0; y < h; y += step) {
      for (const x of [0, 2, w - 3, w - 1]) {
        if (x < 0 || x >= w) continue;
        const idx = (y * w + x) * 4;
        sumR += data[idx];
        sumG += data[idx + 1];
        sumB += data[idx + 2];
        count++;
      }
    }

    const bgR = sumR / Math.max(1, count);
    const bgG = sumG / Math.max(1, count);
    const bgB = sumB / Math.max(1, count);

    const visited = new Uint8Array(w * h);
    const isBg = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const colorDist = (pIdx: number) => {
      const i = pIdx * 4;
      const dr = data[i] - bgR;
      const dg = data[i + 1] - bgG;
      const db = data[i + 2] - bgB;
      return Math.sqrt(dr * dr + dg * dg + db * db);
    };

    const seedThreshold = 58;
    const growThreshold = 46;

    // Seed all 4 edges
    for (let x = 0; x < w; x++) {
      for (const y of [0, h - 1]) {
        const p = y * w + x;
        if (!visited[p] && colorDist(p) < seedThreshold) {
          visited[p] = 1;
          isBg[p] = 1;
          queue[tail++] = p;
        }
      }
    }
    for (let y = 0; y < h; y++) {
      for (const x of [0, w - 1]) {
        const p = y * w + x;
        if (!visited[p] && colorDist(p) < seedThreshold) {
          visited[p] = 1;
          isBg[p] = 1;
          queue[tail++] = p;
        }
      }
    }

    while (head < tail) {
      const p = queue[head++];
      const x = p % w;
      const y = (p - x) / w;
      const p4 = p * 4;
      const pR = data[p4];
      const pG = data[p4 + 1];
      const pB = data[p4 + 2];

      const neighbors = [
        x > 0 ? p - 1 : -1,
        x < w - 1 ? p + 1 : -1,
        y > 0 ? p - w : -1,
        y < h - 1 ? p + w : -1,
      ];

      for (const n of neighbors) {
        if (n < 0 || visited[n]) continue;
        visited[n] = 1;
        const n4 = n * 4;
        const localDiff = Math.hypot(data[n4] - pR, data[n4 + 1] - pG, data[n4 + 2] - pB);
        if (colorDist(n) < growThreshold || (localDiff < 16 && colorDist(n) < 75)) {
          isBg[n] = 1;
          queue[tail++] = n;
        }
      }
    }

    // Apply alpha with 1px soft feather along foreground boundary
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (isBg[p]) {
          data[p * 4 + 3] = 0;
        } else {
          let bgNeighbors = 0;
          if (x > 0 && isBg[p - 1]) bgNeighbors++;
          if (x < w - 1 && isBg[p + 1]) bgNeighbors++;
          if (y > 0 && isBg[p - w]) bgNeighbors++;
          if (y < h - 1 && isBg[p + w]) bgNeighbors++;
          if (bgNeighbors > 0) {
            data[p * 4 + 3] = Math.max(90, 255 - bgNeighbors * 45);
          }
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Finds tight alpha bounding box of the isolated phone cover and normalizes portrait orientation.
 */
async function trimAndOrientSubject(cutoutDataUrl: string): Promise<HTMLCanvasElement> {
  const img = await loadImage(cutoutDataUrl);
  const w = img.naturalWidth;
  const h = img.naturalHeight;

  const tmp = document.createElement("canvas");
  tmp.width = w;
  tmp.height = h;
  const tctx = tmp.getContext("2d", { willReadFrequently: true });
  if (!tctx) throw new Error("Canvas 2D unavailable.");
  tctx.drawImage(img, 0, 0);

  const pixels = tctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = pixels[(y * w + x) * 4 + 3];
      if (a > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  if (!found) {
    return tmp;
  }

  const cropW = Math.max(1, maxX - minX + 1);
  const cropH = Math.max(1, maxY - minY + 1);

  // If cover was photographed sideways (landscape), auto-rotate upright to portrait
  const shouldRotateUpright = cropW > cropH * 1.18;

  const trimmed = document.createElement("canvas");
  if (shouldRotateUpright) {
    trimmed.width = cropH;
    trimmed.height = cropW;
    const ctx = trimmed.getContext("2d");
    if (!ctx) return tmp;
    ctx.translate(cropH / 2, cropW / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(tmp, minX, minY, cropW, cropH, -cropW / 2, -cropH / 2, cropW, cropH);
  } else {
    trimmed.width = cropW;
    trimmed.height = cropH;
    const ctx = trimmed.getContext("2d");
    if (!ctx) return tmp;
    ctx.drawImage(tmp, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
  }

  return trimmed;
}

/**
 * Renders an isolated cover cutout into a studio-grade white-background product image
 * with 3D product angle, edge depth, contact shadow, and studio lighting polish.
 */
export async function renderStudioFromCutout(
  cutoutDataUrl: string,
  options: StudioProcessOptions = {
    angle: "hero",
    studioLighting: true,
    backgroundTone: "pure-white",
  }
): Promise<string> {
  const subject = await trimAndOrientSubject(cutoutDataUrl);

  const outW = 840;
  const outH = 1000;
  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable.");

  // 1. Studio White Background
  ctx.fillStyle = options.backgroundTone === "soft-alabaster" ? "#F8FAFC" : "#FFFFFF";
  ctx.fillRect(0, 0, outW, outH);

  // Subtle studio radial key-light glow on backdrop
  const bgGlow = ctx.createRadialGradient(
    outW * 0.48,
    outH * 0.42,
    60,
    outW * 0.5,
    outH * 0.48,
    outW * 0.65
  );
  bgGlow.addColorStop(0, "rgba(255,255,255,1)");
  bgGlow.addColorStop(1, options.backgroundTone === "soft-alabaster" ? "rgba(241,245,249,0.75)" : "rgba(255,255,255,1)");
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, outW, outH);

  // Fit subject neatly inside studio safe zone (~64% height)
  const maxSubjectW = outW * 0.54;
  const maxSubjectH = outH * 0.68;
  const scale = Math.min(maxSubjectW / subject.width, maxSubjectH / subject.height);
  const drawW = Math.round(subject.width * scale);
  const drawH = Math.round(subject.height * scale);

  // Prepare an optional studio-lit copy of the subject
  const litSubject = document.createElement("canvas");
  litSubject.width = drawW;
  litSubject.height = drawH;
  const litCtx = litSubject.getContext("2d");
  if (!litCtx) throw new Error("Canvas 2D unavailable.");
  if (options.studioLighting) {
    litCtx.filter = "contrast(1.07) brightness(1.04) saturate(1.06)";
  }
  litCtx.drawImage(subject, 0, 0, drawW, drawH);
  litCtx.filter = "none";

  // Build dark-tinted 3D edge extrusion silhouette for Hero angle
  const edgeSilhouette = document.createElement("canvas");
  edgeSilhouette.width = drawW;
  edgeSilhouette.height = drawH;
  const edgeCtx = edgeSilhouette.getContext("2d");
  if (edgeCtx) {
    edgeCtx.drawImage(litSubject, 0, 0);
    edgeCtx.globalCompositeOperation = "source-atop";
    edgeCtx.fillStyle = "rgba(15, 23, 42, 0.55)";
    edgeCtx.fillRect(0, 0, drawW, drawH);
  }

  // 2. Studio Contact Floor Shadow (underneath product)
  ctx.save();
  const shadowY = outH * 0.875;
  const shadowRx = options.angle === "straight" ? drawW * 0.52 : drawW * 0.62;
  const floorShadow = ctx.createRadialGradient(
    outW / 2 + (options.angle === "hero" ? 18 : 0),
    shadowY,
    10,
    outW / 2 + (options.angle === "hero" ? 18 : 0),
    shadowY,
    shadowRx
  );
  floorShadow.addColorStop(0, "rgba(15, 23, 42, 0.22)");
  floorShadow.addColorStop(0.55, "rgba(15, 23, 42, 0.08)");
  floorShadow.addColorStop(1, "rgba(15, 23, 42, 0)");
  ctx.fillStyle = floorShadow;
  ctx.beginPath();
  ctx.ellipse(
    outW / 2 + (options.angle === "hero" ? 18 : 0),
    shadowY,
    shadowRx,
    26,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // 3. Apply 3D Product Angle & Perspective Transform
  ctx.save();
  const centerX = outW / 2;
  const centerY = outH * 0.47;
  ctx.translate(centerX, centerY);

  if (options.angle === "hero") {
    // Sleek studio hero angle: gentle tilt + subtle perspective skew + extruded depth
    ctx.rotate((-6.5 * Math.PI) / 180);
    ctx.transform(0.96, 0.035, 0.03, 1.0, 0, 0);

    // Ambient studio drop shadow
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.22)";
    ctx.shadowBlur = 42;
    ctx.shadowOffsetX = 22;
    ctx.shadowOffsetY = 28;
    ctx.drawImage(edgeSilhouette, -drawW / 2 + 12, -drawH / 2 + 8);
    ctx.restore();

    // Multi-step 3D edge extrusion to give realistic case thickness
    for (let step = 10; step >= 2; step -= 2) {
      ctx.globalAlpha = 0.85;
      ctx.drawImage(edgeSilhouette, -drawW / 2 + step, -drawH / 2 + step * 0.6);
    }
    ctx.globalAlpha = 1;
  } else if (options.angle === "floating") {
    ctx.rotate((5.5 * Math.PI) / 180);
    ctx.transform(0.97, -0.025, -0.02, 1.0, 0, 0);
    ctx.shadowColor = "rgba(15, 23, 42, 0.2)";
    ctx.shadowBlur = 44;
    ctx.shadowOffsetX = -18;
    ctx.shadowOffsetY = 26;
  } else {
    // Straight catalog studio shot
    ctx.shadowColor = "rgba(15, 23, 42, 0.16)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 18;
  }

  // Draw crisp lit cover subject
  ctx.drawImage(litSubject, -drawW / 2, -drawH / 2);

  // Subtle diagonal specular studio sheen masked to cover silhouette
  if (options.studioLighting) {
    const sheenCanvas = document.createElement("canvas");
    sheenCanvas.width = drawW;
    sheenCanvas.height = drawH;
    const sctx = sheenCanvas.getContext("2d");
    if (sctx) {
      sctx.drawImage(litSubject, 0, 0);
      sctx.globalCompositeOperation = "source-in";
      const sheenGrad = sctx.createLinearGradient(0, 0, drawW, drawH * 0.75);
      sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0.16)");
      sheenGrad.addColorStop(0.45, "rgba(255, 255, 255, 0.03)");
      sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      sctx.fillStyle = sheenGrad;
      sctx.fillRect(0, 0, drawW, drawH);

      ctx.shadowColor = "transparent";
      ctx.drawImage(sheenCanvas, -drawW / 2, -drawH / 2);
    }
  }

  ctx.restore();

  const webp = canvas.toDataURL("image/webp", 0.92);
  if (webp.startsWith("data:image/webp")) {
    return webp;
  }
  return canvas.toDataURL("image/png");
}

/**
 * Full automated pipeline:
 * 1. Downscale raw photo for fast processing
 * 2. Auto-remove background (ML WASM primary + smart edge-cutout fallback)
 * 3. Auto-orient, apply studio lighting, 3D product angle & pure white background
 */
export async function autoTransformCoverPhoto(
  input: Blob | string,
  options: StudioProcessOptions = {
    angle: "hero",
    studioLighting: true,
    backgroundTone: "pure-white",
  },
  onStageChange?: (stage: string) => void
): Promise<StudioProcessedResult> {
  onStageChange?.("Preparing photo...");
  const workingBlob = await downscaleSource(input, 1280);

  let cutoutDataUrl = "";
  let engine: StudioProcessedResult["engine"] = "ai-segmentation";

  try {
    onStageChange?.("Removing background with Studio AI...");
    const { removeBackground } = await import("@imgly/background-removal");
    const resultBlob = await Promise.race([
      removeBackground(workingBlob, {
        output: { format: "image/png", quality: 0.92 },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("AI model timeout")), 25000)
      ),
    ]);
    cutoutDataUrl = await blobToDataUrl(resultBlob);
  } catch {
    onStageChange?.("Applying smart edge isolation...");
    engine = "smart-edge-cutout";
    cutoutDataUrl = await smartEdgeCutoutFallback(workingBlob);
  }

  onStageChange?.("Applying 3D studio angle & white backdrop...");
  const studioDataUrl = await renderStudioFromCutout(cutoutDataUrl, options);

  return {
    cutoutDataUrl,
    studioDataUrl,
    engine,
    width: 840,
    height: 1000,
  };
}
