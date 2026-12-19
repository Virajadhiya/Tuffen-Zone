"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Images,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import {
  autoTransformCoverPhoto,
  encodeOriginalCoverPhoto,
  preloadStudioAI,
  renderStudioFromCutout,
  StudioAnglePreset,
  StudioProcessOptions,
} from "@/lib/studio-processor";
import { CoverItem, CoverStyle, PhoneModel } from "@/types";

interface CoverStudioUploaderProps {
  models: PhoneModel[];
  onCoverPublished: (cover: CoverItem) => void;
}

interface QueuedOriginalPhoto {
  id: string;
  name: string;
  originalDataUrl: string;
  sourceInput: Blob | string;
}

const COVER_STYLES: CoverStyle[] = [
  "MagSafe",
  "Matte",
  "Transparent",
  "Leather",
  "Aramid",
  "Rugged",
  "Designer",
  "Silicone",
];

const QUICK_HIGHLIGHTS = [
  "MagSafe Compatible",
  "Raised Camera Lip",
  "Anti-Yellowing",
  "Microfiber Lining",
  "Shockproof Corners",
  "Matte Anti-Fingerprint",
];

export function CoverStudioUploader({
  models,
  onCoverPublished,
}: CoverStudioUploaderProps) {
  const [inputMode, setInputMode] = useState<"upload" | "camera">("upload");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const addMoreInputRef = useRef<HTMLInputElement | null>(null);
  const pipelineRunIdRef = useRef(0);

  // Batch & Studio processing state
  const [queuedPhotos, setQueuedPhotos] = useState<QueuedOriginalPhoto[]>([]);
  const [cutoutDataUrl, setCutoutDataUrl] = useState<string | null>(null);
  const [studioDataUrl, setStudioDataUrl] = useState<string | null>(null);
  const [photoMode, setPhotoMode] = useState<"studio" | "original">("original");
  const [engineUsed, setEngineUsed] = useState<
    "ai-segmentation" | "smart-edge-cutout" | null
  >(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [preparingCount, setPreparingCount] = useState<number>(0);
  const [processing, setProcessing] = useState(false);
  const [processStage, setProcessStage] = useState("");
  const [showOriginalCompare, setShowOriginalCompare] = useState(false);

  const [studioOptions, setStudioOptions] = useState<StudioProcessOptions>({
    angle: "hero",
    studioLighting: true,
    backgroundTone: "pure-white",
  });

  // Phone model assignment (only compulsory input) + optional metadata
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [isNewLaunch, setIsNewLaunch] = useState(true);
  const [modelBrandFilter, setModelBrandFilter] = useState(() => models[0]?.brand || "Apple");

  const [showOptionalDetails, setShowOptionalDetails] = useState(false);
  const [title, setTitle] = useState("");
  const [style, setStyle] = useState<CoverStyle | "">("");
  const [colorName, setColorName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedHighlights, setSelectedHighlights] = useState<string[]>([]);

  const [publishing, setPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishSuccess, setPublishSuccess] = useState<string | null>(null);

  const brands = useMemo(() => {
    return Array.from(new Set(models.map((m) => m.brand)));
  }, [models]);

  const effectiveBrandFilter = brands.includes(modelBrandFilter)
    ? modelBrandFilter
    : brands[0] || "";

  const brandModels = useMemo(() => {
    return models.filter((m) => m.brand === effectiveBrandFilter);
  }, [models, effectiveBrandFilter]);

  const singlePhoto = queuedPhotos.length === 1 ? queuedPhotos[0] : null;
  const isBatchMode = queuedPhotos.length > 1;
  const hasPhotos = queuedPhotos.length > 0;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  async function startCamera() {
    setCameraError(null);
    setInputMode("camera");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 1600 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        "Camera permission was denied or no camera was detected. You can still upload cover photos directly."
      );
      setCameraActive(false);
    }
  }

  async function addOriginalPhotos(
    items: Array<{ input: Blob | string; name: string }>,
    replaceExisting: boolean
  ) {
    if (items.length === 0) return;

    pipelineRunIdRef.current += 1;
    setProcessing(false);
    setProcessStage("");
    setStudioDataUrl(null);
    setCutoutDataUrl(null);
    setEngineUsed(null);
    setFallbackReason(null);
    setShowOriginalCompare(false);
    setPhotoMode("original");
    setPublishSuccess(null);
    setPublishError(null);
    setPreparingCount(items.length);

    try {
      const encoded: QueuedOriginalPhoto[] = [];
      const chunkSize = 4;
      for (let i = 0; i < items.length; i += chunkSize) {
        const chunk = items.slice(i, i + chunkSize);
        const results = await Promise.all(
          chunk.map(async (item, idx) => {
            const dataUrl = await encodeOriginalCoverPhoto(item.input, 1280);
            return {
              id: `q-${Date.now()}-${i + idx}-${Math.random().toString(36).slice(2, 7)}`,
              name: item.name,
              originalDataUrl: dataUrl,
              sourceInput: item.input,
            };
          })
        );
        encoded.push(...results);
      }

      setQueuedPhotos((prev) => (replaceExisting ? encoded : [...prev, ...encoded]));
    } catch (err) {
      setPublishError(
        err instanceof Error
          ? err.message
          : "Could not read one of the selected photos. Please try again."
      );
    } finally {
      setPreparingCount(0);
    }
  }

  async function runStudioPipeline() {
    if (!singlePhoto) return;

    const runId = ++pipelineRunIdRef.current;
    void preloadStudioAI();
    setPhotoMode("studio");
    setStudioDataUrl(null);
    setCutoutDataUrl(null);
    setFallbackReason(null);
    setShowOriginalCompare(false);
    setPublishError(null);
    setProcessing(true);

    try {
      const result = await autoTransformCoverPhoto(
        singlePhoto.sourceInput,
        studioOptions,
        (stage) => {
          if (pipelineRunIdRef.current === runId) {
            setProcessStage(stage);
          }
        }
      );
      if (pipelineRunIdRef.current !== runId) return;
      setCutoutDataUrl(result.cutoutDataUrl);
      setStudioDataUrl(result.studioDataUrl);
      setEngineUsed(result.engine);
      setFallbackReason(result.fallbackReason ?? null);
    } catch (err) {
      if (pipelineRunIdRef.current !== runId) return;
      setPhotoMode("original");
      setPublishError(
        err instanceof Error
          ? err.message
          : "Could not transform photo. Original photo is still kept."
      );
    } finally {
      if (pipelineRunIdRef.current === runId) {
        setProcessing(false);
        setProcessStage("");
      }
    }
  }

  function handleTogglePhotoMode(targetMode: "original" | "studio") {
    if (targetMode === "original") {
      if (processing) {
        pipelineRunIdRef.current += 1;
        setProcessing(false);
        setProcessStage("");
      }
      setPhotoMode("original");
      setShowOriginalCompare(false);
      return;
    }

    if (isBatchMode || !singlePhoto) return;
    setPhotoMode("studio");
    setShowOriginalCompare(false);
    if (!studioDataUrl && !processing) {
      void runStudioPipeline();
    }
  }

  async function handleCaptureFromCamera() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);

    stopCamera();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92)
    );
    if (blob) {
      await addOriginalPhotos(
        [{ input: blob, name: `Scan ${queuedPhotos.length + 1}` }],
        queuedPhotos.length === 0
      );
    }
  }

  async function handleFilesSelected(
    fileList: FileList | null | undefined,
    append: boolean
  ) {
    if (!fileList || fileList.length === 0) return;
    const imageFiles = Array.from(fileList).filter(
      (f) =>
        f.type.startsWith("image/") ||
        /\.(jpe?g|png|webp|heic|heif|avif|bmp|gif)$/i.test(f.name)
    );
    if (imageFiles.length === 0) return;

    stopCamera();
    await addOriginalPhotos(
      imageFiles.map((f) => ({ input: f, name: f.name })),
      !append
    );
  }

  function handleRemoveQueuedPhoto(photoId: string) {
    pipelineRunIdRef.current += 1;
    setQueuedPhotos((prev) => prev.filter((p) => p.id !== photoId));
    setStudioDataUrl(null);
    setCutoutDataUrl(null);
    setEngineUsed(null);
    setFallbackReason(null);
    setPhotoMode("original");
    setProcessing(false);
    setProcessStage("");
  }

  async function updateStudioOption(patch: Partial<StudioProcessOptions>) {
    const next = { ...studioOptions, ...patch };
    setStudioOptions(next);
    if (cutoutDataUrl) {
      const updatedUrl = await renderStudioFromCutout(cutoutDataUrl, next);
      setStudioDataUrl(updatedUrl);
    }
  }

  function handleClearAll() {
    pipelineRunIdRef.current += 1;
    setQueuedPhotos([]);
    setCutoutDataUrl(null);
    setStudioDataUrl(null);
    setPhotoMode("original");
    setFallbackReason(null);
    setPreparingCount(0);
    setProcessing(false);
    setProcessStage("");
    setEngineUsed(null);
    if (inputMode === "camera") {
      void startCamera();
    }
  }

  async function handleRetryAI() {
    await runStudioPipeline();
  }

  function toggleModelSelection(modelId: string) {
    setSelectedModelIds((prev) =>
      prev.includes(modelId)
        ? prev.filter((id) => id !== modelId)
        : [...prev, modelId]
    );
  }

  function toggleHighlight(tag: string) {
    setSelectedHighlights((prev) =>
      prev.includes(tag) ? prev.filter((h) => h !== tag) : [...prev, tag]
    );
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setPublishError(null);
    setPublishSuccess(null);

    if (!hasPhotos || preparingCount > 0 || processing) {
      setPublishError(
        "Upload at least one cover photo (or wait for processing to finish) first."
      );
      return;
    }

    if (photoMode === "studio" && !studioDataUrl) {
      setPublishError("Studio transformation is not ready yet.");
      return;
    }

    if (selectedModelIds.length === 0) {
      setPublishError("Select at least one compatible phone model.");
      return;
    }

    const itemsToPublish =
      photoMode === "studio" && studioDataUrl && singlePhoto
        ? [{ id: singlePhoto.id, imageDataUrl: studioDataUrl }]
        : queuedPhotos.map((p) => ({
            id: p.id,
            imageDataUrl: p.originalDataUrl,
          }));

    setPublishing(true);
    setPublishProgress({ current: 0, total: itemsToPublish.length });

    let publishedCount = 0;
    let lastPublishedCover: CoverItem | null = null;
    const baseTitle = title.trim();

    try {
      for (let i = 0; i < itemsToPublish.length; i++) {
        const item = itemsToPublish[i];
        setPublishProgress({ current: i + 1, total: itemsToPublish.length });

        const itemTitle = baseTitle
          ? itemsToPublish.length > 1
            ? `${baseTitle} #${i + 1}`
            : baseTitle
          : "";

        const res = await fetch("/api/covers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: itemTitle,
            style: style || undefined,
            colorName: colorName.trim(),
            description: description.trim(),
            highlights: selectedHighlights,
            modelIds: selectedModelIds,
            isNewLaunch,
            imageDataUrl: item.imageDataUrl,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.error ||
              `Failed on photo ${i + 1} of ${itemsToPublish.length}.`
          );
        }

        publishedCount += 1;
        lastPublishedCover = data.cover;
        onCoverPublished(data.cover);
        // Remove published photo from queue immediately so retries never duplicate
        setQueuedPhotos((prev) => prev.filter((p) => p.id !== item.id));
      }

      setPublishSuccess(
        publishedCount === 1 && lastPublishedCover
          ? `Published "${lastPublishedCover.title}" (${lastPublishedCover.designCode}) to the live storefront!`
          : `Published ${publishedCount} covers to the live storefront!`
      );

      // Reset for next batch
      pipelineRunIdRef.current += 1;
      setTitle("");
      setStyle("");
      setColorName("");
      setDescription("");
      setSelectedHighlights([]);
      setQueuedPhotos([]);
      setCutoutDataUrl(null);
      setStudioDataUrl(null);
      setPhotoMode("original");
      setFallbackReason(null);
      setEngineUsed(null);
      setPreparingCount(0);
      setProcessing(false);
      setProcessStage("");
      setSelectedModelIds([]);
    } catch (err) {
      const prefix =
        publishedCount > 0
          ? `${publishedCount} cover${publishedCount === 1 ? "" : "s"} published, remaining kept in queue. `
          : "";
      setPublishError(
        prefix +
          (err instanceof Error
            ? err.message
            : "Network error while saving cover.")
      );
    } finally {
      setPublishing(false);
      setPublishProgress(null);
    }
  }

  const readyToPublishCount =
    photoMode === "studio" ? (studioDataUrl ? 1 : 0) : queuedPhotos.length;

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* LEFT: Multi-Photo Original Uploader & Optional Studio Processor */}
      <div className="lg:col-span-6 space-y-5">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-indigo-600">
                <Wand2 className="h-3.5 w-3.5" />
                Fast Batch &amp; Studio Upload
              </span>
              <h2 className="text-lg font-extrabold text-slate-950">
                Cover Photo Uploader &amp; Scanner
              </h2>
            </div>

            {!hasPhotos && preparingCount === 0 && !processing && (
              <div className="inline-flex rounded-full bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setInputMode("upload");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    inputMode === "upload"
                      ? "bg-white text-slate-950 shadow-sm"
                      : "text-slate-600"
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    inputMode === "camera"
                      ? "bg-white text-slate-950 shadow-sm"
                      : "text-slate-600"
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" />
                  Scanner Cam
                </button>
              </div>
            )}
          </div>

          {/* Hidden input for appending additional photos */}
          <input
            ref={addMoreInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleFilesSelected(e.target.files, true);
              e.target.value = "";
            }}
          />

          {/* Always-visible Mode Toggle Bar (Keep Original ON by default; Studio for single photo) */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-bold text-slate-900">
                {photoMode === "original"
                  ? "Keep Original: ON"
                  : "Studio Mode: ON"}
              </p>
              <p className="text-[11px] text-slate-500">
                {!hasPhotos && !processing
                  ? "Select one or multiple photos — uploaded as-is for fast publishing."
                  : isBatchMode
                    ? `${queuedPhotos.length} original photos queued for same phone model.`
                    : photoMode === "original"
                      ? "Keeping original photo. Add more photos or toggle Studio ON."
                      : processing
                        ? "Transforming original photo into Studio White-BG..."
                        : "Studio White-BG & 3D angle active."}
              </p>
            </div>

            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => handleTogglePhotoMode("original")}
                aria-pressed={photoMode === "original"}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  photoMode === "original"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    photoMode === "original" ? "bg-white" : "bg-slate-400"
                  }`}
                />
                Keep Original
              </button>
              <button
                type="button"
                disabled={!singlePhoto && !processing}
                onClick={() => handleTogglePhotoMode("studio")}
                aria-pressed={photoMode === "studio"}
                title={
                  isBatchMode
                    ? "Studio White-BG works on 1 photo at a time"
                    : !singlePhoto && !processing
                      ? "Upload a single photo first"
                      : "Transform photo with Studio White-BG"
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  !singlePhoto && !processing
                    ? "text-slate-400 cursor-not-allowed"
                    : photoMode === "studio"
                      ? "bg-slate-950 text-white shadow-sm cursor-pointer"
                      : "text-slate-600 hover:text-slate-950 cursor-pointer"
                }`}
              >
                <Sparkles className="h-3 w-3" />
                Studio
              </button>
            </div>
          </div>

          {/* STATE 1: Preparing Original Photos */}
          {preparingCount > 0 && (
            <div className="flex aspect-[4/4.4] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
              <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-lg">
                <Loader2 className="h-7 w-7 animate-spin" />
              </div>
              <p className="mt-5 text-sm font-bold text-slate-950">
                Preparing {preparingCount}{" "}
                {preparingCount === 1 ? "Original Photo" : "Original Photos"}...
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Optimizing for fast upload without background removal.
              </p>
            </div>
          )}

          {/* STATE 2A: Multi-Photo Batch Grid (Keep Original) */}
          {preparingCount === 0 && isBatchMode && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
                  <Images className="h-3.5 w-3.5" />
                  {queuedPhotos.length} Original Photos Ready
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={publishing}
                    onClick={() => addMoreInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add More
                  </button>
                  <button
                    type="button"
                    disabled={publishing}
                    onClick={handleClearAll}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-rose-600 hover:border-rose-200 disabled:opacity-50 transition cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear All
                  </button>
                </div>
              </div>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!publishing) {
                    void handleFilesSelected(e.dataTransfer.files, true);
                  }
                }}
                className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[400px] overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
              >
                {queuedPhotos.map((photo, index) => (
                  <div
                    key={photo.id}
                    className="group relative aspect-[4/4.6] overflow-hidden rounded-xl border border-slate-200 bg-white"
                  >
                    <img
                      src={photo.originalDataUrl}
                      alt={photo.name || `Cover ${index + 1}`}
                      className="h-full w-full object-contain p-1.5"
                    />
                    <span className="absolute left-2 top-2 rounded-full bg-slate-950/80 px-2 py-0.5 text-[10px] font-bold text-white">
                      #{index + 1}
                    </span>
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => handleRemoveQueuedPhoto(photo.id)}
                      aria-label={`Remove ${photo.name}`}
                      className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/95 text-slate-600 shadow-sm border border-slate-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 transition cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STATE 2B: Single Photo Preview — Keep Original (default) / Studio Mode */}
          {preparingCount === 0 && (singlePhoto || processing) && (
            <div className="space-y-4">
              {processing && photoMode === "studio" ? (
                <div className="flex aspect-[4/4.4] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
                  <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-lg">
                    <Loader2 className="h-7 w-7 animate-spin" />
                  </div>
                  <p className="mt-5 text-sm font-bold text-slate-950">
                    Transforming Into Studio White-BG Shot...
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {processStage || "Removing background & applying 3D angle..."}
                  </p>
                </div>
              ) : (
                <>
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (!publishing) {
                        void handleFilesSelected(e.dataTransfer.files, true);
                      }
                    }}
                    className="relative aspect-[4/4.4] overflow-hidden rounded-2xl border border-slate-200 bg-white"
                  >
                    <img
                      src={
                        photoMode === "original" || showOriginalCompare
                          ? singlePhoto?.originalDataUrl || ""
                          : studioDataUrl || singlePhoto?.originalDataUrl || ""
                      }
                      alt={
                        photoMode === "original"
                          ? "Original cover photo preview"
                          : "Processed studio cover preview"
                      }
                      className="h-full w-full object-contain p-3"
                    />

                    <div className="absolute left-3.5 top-3.5 flex items-center gap-2">
                      <span className="rounded-full bg-slate-950/90 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                        {photoMode === "original"
                          ? "Original Photo"
                          : showOriginalCompare
                            ? "Original Raw Photo"
                            : "Studio White-BG Angle"}
                      </span>
                      {engineUsed &&
                        photoMode === "studio" &&
                        !showOriginalCompare && (
                          <span
                            className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                              engineUsed === "ai-segmentation"
                                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                : "bg-amber-50 border-amber-200 text-amber-800"
                            }`}
                          >
                            {engineUsed === "ai-segmentation"
                              ? "AI Cutout"
                              : "Fallback Edge Cutout"}
                          </span>
                        )}
                    </div>

                    {singlePhoto && photoMode === "studio" && studioDataUrl && (
                      <button
                        type="button"
                        onClick={() => setShowOriginalCompare((v) => !v)}
                        className="absolute right-3.5 top-3.5 rounded-full border border-slate-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-slate-100 cursor-pointer"
                      >
                        {showOriginalCompare ? "Show Studio" : "Compare Original"}
                      </button>
                    )}

                    <div className="absolute bottom-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow-md">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {photoMode === "original"
                        ? "Original Photo Ready to Publish"
                        : "Studio Photo Ready to Publish"}
                    </div>
                  </div>

                  {engineUsed === "smart-edge-cutout" && photoMode === "studio" && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                        <div>
                          <p className="font-semibold">
                            Studio AI fell back to basic edge cutout
                          </p>
                          <p className="text-[11px] text-amber-800/90">
                            {fallbackReason ||
                              "The AI model took too long or was unreachable."}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRetryAI()}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-800 transition cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Retry AI Cutout
                      </button>
                    </div>
                  )}

                  {/* Quick Studio Angle & Lighting Fine-Tuner (only in Studio mode) */}
                  {photoMode === "studio" && studioDataUrl && (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Product Angle
                        </span>
                        <div className="flex items-center gap-1.5">
                          {(
                            [
                              { id: "hero", label: "3D Hero Angle" },
                              { id: "floating", label: "Floating Tilt" },
                              { id: "straight", label: "Straight" },
                            ] as Array<{ id: StudioAnglePreset; label: string }>
                          ).map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() =>
                                void updateStudioOption({ angle: preset.id })
                              }
                              className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                                studioOptions.angle === preset.id
                                  ? "bg-slate-950 text-white"
                                  : "bg-white border border-slate-200 text-slate-600 hover:border-slate-400"
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5">
                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={studioOptions.studioLighting}
                            onChange={(e) =>
                              void updateStudioOption({
                                studioLighting: e.target.checked,
                              })
                            }
                            className="rounded accent-slate-950"
                          />
                          Auto Studio Lighting Polish
                        </label>

                        <button
                          type="button"
                          onClick={() =>
                            void updateStudioOption({
                              backgroundTone:
                                studioOptions.backgroundTone === "pure-white"
                                  ? "soft-alabaster"
                                  : "pure-white",
                            })
                          }
                          className="text-xs font-semibold text-slate-600 hover:text-slate-950 cursor-pointer"
                        >
                          BG:{" "}
                          <span className="underline">
                            {studioOptions.backgroundTone === "pure-white"
                              ? "Pure #FFFFFF"
                              : "Soft Alabaster"}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={handleClearAll}
                      className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-300 bg-white py-2.5 px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Retake / Clear
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {photoMode === "original" && (
                        <>
                          <button
                            type="button"
                            disabled={publishing}
                            onClick={() => addMoreInputRef.current?.click()}
                            className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-300 bg-white py-2.5 px-3.5 text-xs font-semibold text-slate-800 hover:border-slate-900 disabled:opacity-50 transition cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add More Photos
                          </button>
                          <button
                            type="button"
                            disabled={publishing}
                            onClick={() => handleTogglePhotoMode("studio")}
                            className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-slate-950 py-2.5 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition cursor-pointer"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Studio White-BG
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* STATE 3: Live Camera Scanner Mode */}
          {preparingCount === 0 && !hasPhotos && !processing && inputMode === "camera" && (
            <div className="space-y-4">
              {cameraError ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center space-y-3">
                  <p className="text-sm font-semibold text-amber-900">
                    {cameraError}
                  </p>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-amber-900 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputMode("upload")}
                      className="rounded-full border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900 cursor-pointer"
                    >
                      Switch to File Upload
                    </button>
                  </div>
                </div>
              ) : (
                <div className="relative aspect-[4/4.4] overflow-hidden rounded-2xl bg-slate-950">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="h-full w-full object-cover"
                  />
                  {/* Alignment Guide Frame */}
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-10">
                    <div className="h-full w-3/4 rounded-[2.2rem] border-2 border-dashed border-white/75 shadow-[0_0_0_9999px_rgba(0,0,0,0.32)] flex items-end justify-center pb-4">
                      <span className="rounded-full bg-black/60 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                        Align phone cover inside frame
                      </span>
                    </div>
                  </div>
                  <div className="absolute bottom-4 inset-x-0 flex justify-center">
                    <button
                      type="button"
                      disabled={!cameraActive}
                      onClick={() => void handleCaptureFromCamera()}
                      className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-white/25 backdrop-blur-md hover:scale-105 active:scale-95 transition cursor-pointer"
                      aria-label="Capture cover photo"
                    >
                      <span className="h-10 w-10 rounded-full bg-white" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STATE 4: Drag & Drop / Multi-File Picker Mode */}
          {preparingCount === 0 && !hasPhotos && !processing && inputMode === "upload" && (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleFilesSelected(e.dataTransfer.files, false);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="flex aspect-[4/4.2] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/80 p-8 text-center hover:border-slate-950 hover:bg-slate-50 transition"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFilesSelected(e.target.files, false);
                  e.target.value = "";
                }}
              />
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-200 text-slate-800">
                <Images className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Drop One or Multiple Cover Photos
              </h3>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500">
                Select multiple photos together for the same phone model — kept
                as original for instant upload, or toggle Studio for a single
                white-BG cutout.
              </p>
              <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-5 py-2.5 text-xs font-semibold text-white">
                <Upload className="h-3.5 w-3.5" />
                Select Cover Photos
              </span>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Model Assignment (Only Compulsory Field) + Optional Details */}
      <form
        onSubmit={handlePublish}
        className="lg:col-span-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5 h-fit"
      >
        <div>
          <h2 className="text-lg font-extrabold text-slate-950">
            Phone Model &amp; Publish
          </h2>
          <p className="text-xs text-slate-500">
            Only compatible phone model is required — name, style, and color are
            completely optional.
          </p>
        </div>

        {/* Compatible Models Multi-Select (ONLY Compulsory Step) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-slate-700">
              Compatible Phone Models * ({selectedModelIds.length} selected)
            </label>
            {selectedModelIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedModelIds([])}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2">
            {brands.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setModelBrandFilter(b)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  effectiveBrandFilter === b
                    ? "bg-slate-950 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {b}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5">
            {brandModels.map((m) => {
              const checked = selectedModelIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleModelSelection(m.id)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                    checked
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                  }`}
                >
                  <span className="truncate pr-1">{m.name}</span>
                  {checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer">
          <div>
            <p className="text-xs font-bold text-slate-900">
              Highlight in &ldquo;New Launches&rdquo; Section
            </p>
            <p className="text-[11px] text-slate-500">
              Automatically showcases uploaded cover(s) in the homepage New
              Launches strip
            </p>
          </div>
          <input
            type="checkbox"
            checked={isNewLaunch}
            onChange={(e) => setIsNewLaunch(e.target.checked)}
            className="h-4 w-4 accent-slate-950"
          />
        </label>

        {/* Collapsible Optional Cover Metadata */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/60">
          <button
            type="button"
            onClick={() => setShowOptionalDetails((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-700 hover:text-slate-950 cursor-pointer"
          >
            <span>
              Optional Details{" "}
              <span className="font-normal text-slate-400">
                (Name, Style, Color, Highlights)
              </span>
            </span>
            {showOptionalDetails ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {showOptionalDetails && (
            <div className="space-y-4 border-t border-slate-200/80 p-4 bg-white rounded-b-2xl">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Cover Name
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Auto-named if left blank"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-950 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Color / Finish
                  </label>
                  <input
                    type="text"
                    value={colorName}
                    onChange={(e) => setColorName(e.target.value)}
                    placeholder="e.g. Matte Charcoal"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-950 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Style / Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COVER_STYLES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStyle((prev) => (prev === s ? "" : s))}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        style === s
                          ? "bg-slate-950 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Design Highlights
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_HIGHLIGHTS.map((h) => {
                    const active = selectedHighlights.includes(h);
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => toggleHighlight(h)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer ${
                          active
                            ? "border-slate-950 bg-slate-950 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {h}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional notes..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-950 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {publishError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            {publishError}
          </div>
        )}

        {publishSuccess && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            {publishSuccess}
          </div>
        )}

        <button
          type="submit"
          disabled={
            publishing ||
            preparingCount > 0 ||
            processing ||
            readyToPublishCount === 0
          }
          className="w-full rounded-2xl bg-slate-950 py-3.5 text-sm font-bold text-white shadow-lg shadow-slate-950/15 hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
        >
          {publishing
            ? publishProgress
              ? `Publishing ${publishProgress.current} of ${publishProgress.total}...`
              : "Publishing..."
            : preparingCount > 0
              ? `Preparing ${preparingCount} Photo${preparingCount === 1 ? "" : "s"}...`
              : processing
                ? "Transforming Studio Photo..."
                : readyToPublishCount === 0
                  ? "Select or Drop Cover Photo(s) First"
                  : photoMode === "studio"
                    ? "Publish Studio Cover to Storefront"
                    : readyToPublishCount === 1
                      ? "Publish Cover to Storefront"
                      : `Publish ${readyToPublishCount} Covers to Storefront`}
        </button>
      </form>
    </div>
  );
}
