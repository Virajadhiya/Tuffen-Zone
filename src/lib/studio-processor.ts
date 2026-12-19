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
  /** Clean web-ready encoding of the original photo (no background removal or tilt) */
  originalDataUrl: string;
  /** Which segmentation engine was used */
  engine: "ai-segmentation" | "smart-edge-cutout";
  /** If fallback was used, brief reason why AI segmentation did not complete */
  fallbackReason?: string;
  width: number;
  height: number;
}

const STUDIO_AI_BASE_CONFIG = {
  model: "isnet_fp16" as const,
  output: {
    format: "image/png" as const,
    quality: 0.92,
  },
};

let aiPreloadPromise: Promise<void> | null = null;

/**
 * Warms up the browser-side AI background-removal model & ONNX runtime in the background
 * so the first cover scan or upload completes quickly without hitting cold-download delays.
 */
export function preloadStudioAI(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (!aiPreloadPromise) {
    aiPreloadPromise = (async () => {
      try {
        const { preload } = await import("@imgly/background-removal");
        await preload(STUDIO_AI_BASE_CONFIG);
      } catch (err) {
        // Allow future retry if preload fails (e.g. temporary offline state)
        aiPreloadPromise = null;
        console.warn("[StudioProcessor] Background AI preload deferred:", err);
      }
    })();
  }
  return aiPreloadPromise;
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

async function renderScaledCanvas(
  input: Blob | string,
  maxDim = 1280
): Promise<HTMLCanvasElement> {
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
    return canvas;
  } finally {
    if (typeof input !== "string") {
      URL.revokeObjectURL(url);
    }
  }
}

function encodeCanvasDataUrl(canvas: HTMLCanvasElement): string {
  const webp = canvas.toDataURL("image/webp", 0.92);
  return webp.startsWith("data:image/webp")
    ? webp
    : canvas.toDataURL("image/jpeg", 0.92);
}

/**
 * Fast encoder for multi-photo Keep Original uploads: resizes and outputs a compact
 * WebP/JPEG data URL without generating an extra PNG blob.
 */
export async function encodeOriginalCoverPhoto(
  input: Blob | string,
  maxDim = 1280
): Promise<string> {
  const canvas = await renderScaledCanvas(input, maxDim);
  return encodeCanvasDataUrl(canvas);
}

/**
 * Downscale oversized camera photos (e.g. 12MP+) for fast, reliable browser execution,
 * and produce a clean web-ready data URL of the untouched original photo.
 */
export async function prepareOriginalCoverPhoto(
  input: Blob | string,
  maxDim = 1280
): Promise<{ workingBlob: Blob; originalDataUrl: string }> {
  const canvas = await renderScaledCanvas(input, maxDim);
  const originalDataUrl = encodeCanvasDataUrl(canvas);

  const workingBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode working image."))),
      "image/png",
      0.95
    );
  });

  return { workingBlob, originalDataUrl };
}

/**
 * Cleans up an RGBA cutout: removes faint semi-transparent haze, drops tiny disconnected
 * background islands (stray leaves/shadows), and crispens the subject alpha ramp.
 */
async function refineCutoutAlpha(cutoutDataUrl: string): Promise<string> {
  const img = await loadImage(cutoutDataUrl);
  const w = img.naturalWidth;
  const h = img.naturalHeight;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return cutoutDataUrl;
  ctx.drawImage(img, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const total = w * h;

  // 1. Connected-component analysis on foreground pixels (alpha >= 44)
  const labels = new Int32Array(total);
  const queue = new Int32Array(total);
  const compSizes: number[] = [0]; // 1-indexed component pixel counts
  let currentLabel = 0;

  for (let i = 0; i < total; i++) {
    if (labels[i] !== 0 || data[i * 4 + 3] < 44) continue;
    currentLabel++;
    let head = 0;
    let tail = 0;
    labels[i] = currentLabel;
    queue[tail++] = i;
    let size = 0;

    while (head < tail) {
      const p = queue[head++];
      size++;
      const x = p % w;
      const y = (p - x) / w;

      if (x > 0) {
        const n = p - 1;
        if (labels[n] === 0 && data[n * 4 + 3] >= 44) {
          labels[n] = currentLabel;
          queue[tail++] = n;
        }
      }
      if (x < w - 1) {
        const n = p + 1;
        if (labels[n] === 0 && data[n * 4 + 3] >= 44) {
          labels[n] = currentLabel;
          queue[tail++] = n;
        }
      }
      if (y > 0) {
        const n = p - w;
        if (labels[n] === 0 && data[n * 4 + 3] >= 44) {
          labels[n] = currentLabel;
          queue[tail++] = n;
        }
      }
      if (y < h - 1) {
        const n = p + w;
        if (labels[n] === 0 && data[n * 4 + 3] >= 44) {
          labels[n] = currentLabel;
          queue[tail++] = n;
        }
      }
    }
    compSizes.push(size);
  }

  // Find dominant subject component
  let maxSize = 0;
  let mainLabel = 0;
  for (let lbl = 1; lbl < compSizes.length; lbl++) {
    if (compSizes[lbl] > maxSize) {
      maxSize = compSizes[lbl];
      mainLabel = lbl;
    }
  }

  // Keep the primary cover plus any substantial detached part (>= 20% of primary area)
  const keepLabel = new Uint8Array(compSizes.length);
  if (mainLabel > 0) {
    for (let lbl = 1; lbl < compSizes.length; lbl++) {
      if (lbl === mainLabel || compSizes[lbl] >= maxSize * 0.2) {
        keepLabel[lbl] = 1;
      }
    }
  }

  // 2. Apply island removal + clean alpha decontamination ramp
  for (let i = 0; i < total; i++) {
    const aIdx = i * 4 + 3;
    const a = data[aIdx];

    if (a < 26) {
      data[aIdx] = 0;
      continue;
    }

    const lbl = labels[i];
    if (mainLabel > 0 && lbl !== 0 && !keepLabel[lbl]) {
      data[aIdx] = 0;
      continue;
    }

    // Remove isolated semi-transparent wisps not adjacent to a kept foreground component
    if (mainLabel > 0 && lbl === 0) {
      const x = i % w;
      const y = (i - x) / w;
      const nearKept =
        (x > 0 && keepLabel[labels[i - 1]]) ||
        (x < w - 1 && keepLabel[labels[i + 1]]) ||
        (y > 0 && keepLabel[labels[i - w]]) ||
        (y < h - 1 && keepLabel[labels[i + w]]);
      if (!nearKept) {
        data[aIdx] = 0;
        continue;
      }
    }

    // Crispen subject edge while keeping smooth 1px anti-aliasing
    if (a >= 195) {
      data[aIdx] = 255;
    } else {
      data[aIdx] = Math.round(((a - 26) / (195 - 26)) * 255);
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL("image/png");
}

/**
 * Fallback background removal for offline environments:
 * Uses multi-palette border sampling + Sobel edge-aware flood-fill + connected-component isolation.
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
    const total = w * h;

    // 1. Build a multi-color border palette (quantized 24-step RGB buckets) instead of a single mean
    const buckets = new Map<number, { r: number; g: number; b: number; count: number }>();
    const borderDepth = Math.max(4, Math.round(Math.min(w, h) * 0.03));
    const step = Math.max(1, Math.floor(Math.min(w, h) / 80));

    const addSample = (x: number, y: number) => {
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const existing = buckets.get(key);
      if (existing) {
        existing.r += r;
        existing.g += g;
        existing.b += b;
        existing.count++;
      } else {
        buckets.set(key, { r, g, b, count: 1 });
      }
    };

    for (let x = 0; x < w; x += step) {
      for (let dy = 0; dy < borderDepth; dy += 2) {
        addSample(x, dy);
        addSample(x, h - 1 - dy);
      }
    }
    for (let y = 0; y < h; y += step) {
      for (let dx = 0; dx < borderDepth; dx += 2) {
        addSample(dx, y);
        addSample(w - 1 - dx, y);
      }
    }

    const bgPalette = Array.from(buckets.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 14)
      .map((entry) => ({
        r: entry.r / entry.count,
        g: entry.g / entry.count,
        b: entry.b / entry.count,
      }));

    const minPaletteDist = (pIdx: number) => {
      const i = pIdx * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      let best = Infinity;
      for (let k = 0; k < bgPalette.length; k++) {
        const c = bgPalette[k];
        const dr = r - c.r;
        const dg = g - c.g;
        const db = b - c.b;
        const d = Math.sqrt(dr * dr + dg * dg + db * db);
        if (d < best) best = d;
      }
      return best;
    };

    // 2. Compute luminance & Sobel gradient magnitude to stop flood-fill at crisp object boundaries
    const luma = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      const i4 = i * 4;
      luma[i] = 0.299 * data[i4] + 0.587 * data[i4 + 1] + 0.114 * data[i4 + 2];
    }

    const edgeMag = new Float32Array(total);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        const gx =
          -luma[p - w - 1] +
          luma[p - w + 1] -
          2 * luma[p - 1] +
          2 * luma[p + 1] -
          luma[p + w - 1] +
          luma[p + w + 1];
        const gy =
          -luma[p - w - 1] -
          2 * luma[p - w] -
          luma[p - w + 1] +
          luma[p + w - 1] +
          2 * luma[p + w] +
          luma[p + w + 1];
        edgeMag[p] = Math.hypot(gx, gy) * 0.25;
      }
    }

    // 3. Edge-aware BFS flood-fill seeded from all 4 outer borders
    const visited = new Uint8Array(total);
    const isBg = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const seedBorder = (p: number) => {
      if (visited[p]) return;
      if (minPaletteDist(p) < 76) {
        visited[p] = 1;
        isBg[p] = 1;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < w; x++) {
      seedBorder(x);
      seedBorder((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      seedBorder(y * w);
      seedBorder(y * w + (w - 1));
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
        if (edgeMag[n] > 42) continue;

        const n4 = n * 4;
        const localDiff = Math.hypot(data[n4] - pR, data[n4 + 1] - pG, data[n4 + 2] - pB);
        const palDist = minPaletteDist(n);
        if (palDist < 48 || (localDiff < 24 && palDist < 84)) {
          isBg[n] = 1;
          queue[tail++] = n;
        }
      }
    }

    // 4. Apply alpha with 1px soft feather along foreground boundary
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
    return await refineCutoutAlpha(canvas.toDataURL("image/png"));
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
  bgGlow.addColorStop(
    1,
    options.backgroundTone === "soft-alabaster"
      ? "rgba(241,245,249,0.75)"
      : "rgba(255,255,255,1)"
  );
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, outW, outH);

  // Fit subject neatly inside studio safe zone (~68% height)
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
 * Runs AI background segmentation with real progress updates and a stall-aware timeout
 * (never killing an actively downloading model early).
 */
async function runBackgroundAIWithProgress(
  workingBlob: Blob,
  onStageChange?: (stage: string) => void
): Promise<Blob> {
  const { removeBackground } = await import("@imgly/background-removal");

  let lastProgressAt = Date.now();
  const startedAt = Date.now();
  const STALL_MS = 45000;
  const MAX_TOTAL_MS = 120000;

  return new Promise<Blob>((resolve, reject) => {
    let settled = false;

    const watchdog = setInterval(() => {
      if (settled) return;
      const now = Date.now();
      if (now - lastProgressAt > STALL_MS) {
        settled = true;
        clearInterval(watchdog);
        reject(new Error("AI model download stalled (no progress for 45s)."));
      } else if (now - startedAt > MAX_TOTAL_MS) {
        settled = true;
        clearInterval(watchdog);
        reject(new Error("AI background removal timed out."));
      }
    }, 1000);

    removeBackground(workingBlob, {
      ...STUDIO_AI_BASE_CONFIG,
      progress: (key, current, total) => {
        lastProgressAt = Date.now();
        if (key.startsWith("fetch:") && total > 0) {
          const pct = Math.min(99, Math.round((current / total) * 100));
          onStageChange?.(`Loading Studio AI model (${pct}%)...`);
        } else if (key === "compute:inference") {
          onStageChange?.("Isolating phone cover from background...");
        } else if (key === "compute:mask") {
          onStageChange?.("Refining cutout edges...");
        }
      },
    })
      .then((blob) => {
        if (settled) return;
        settled = true;
        clearInterval(watchdog);
        resolve(blob);
      })
      .catch((err) => {
        if (settled) return;
        settled = true;
        clearInterval(watchdog);
        reject(err);
      });
  });
}

/**
 * Full automated pipeline:
 * 1. Downscale raw photo for fast processing
 * 2. Auto-remove background (ML WASM primary + edge-aware multi-palette fallback)
 * 3. Refine mask, auto-orient, apply studio lighting, 3D product angle & pure white background
 */
export async function autoTransformCoverPhoto(
  input: Blob | string | { workingBlob: Blob; originalDataUrl: string },
  options: StudioProcessOptions = {
    angle: "hero",
    studioLighting: true,
    backgroundTone: "pure-white",
  },
  onStageChange?: (stage: string) => void
): Promise<StudioProcessedResult> {
  onStageChange?.("Preparing photo...");
  const { workingBlob, originalDataUrl } =
    typeof input === "object" && "workingBlob" in input && "originalDataUrl" in input
      ? input
      : await prepareOriginalCoverPhoto(input, 1280);

  let cutoutDataUrl = "";
  let engine: StudioProcessedResult["engine"] = "ai-segmentation";
  let fallbackReason: string | undefined;

  try {
    onStageChange?.("Removing background with Studio AI...");
    const resultBlob = await runBackgroundAIWithProgress(workingBlob, onStageChange);
    const rawCutoutUrl = await blobToDataUrl(resultBlob);
    onStageChange?.("Cleaning up cutout edges...");
    cutoutDataUrl = await refineCutoutAlpha(rawCutoutUrl);
  } catch (err) {
    console.error("[StudioProcessor] AI background removal failed:", err);
    fallbackReason =
      err instanceof Error
        ? err.message
        : "Studio AI model could not be loaded.";
    onStageChange?.("Applying smart edge isolation...");
    engine = "smart-edge-cutout";
    cutoutDataUrl = await smartEdgeCutoutFallback(workingBlob);
  }

  onStageChange?.("Applying 3D studio angle & white backdrop...");
  const studioDataUrl = await renderStudioFromCutout(cutoutDataUrl, options);

  return {
    cutoutDataUrl,
    studioDataUrl,
    originalDataUrl,
    engine,
    fallbackReason,
    width: 840,
    height: 1000,
  };
}
