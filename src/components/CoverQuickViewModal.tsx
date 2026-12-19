"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Heart,
  MapPin,
  MessageCircle,
  Shield,
  Sparkles,
  Store,
  X,
} from "lucide-react";
import { CoverItem, PhoneModel, StoreSettings } from "@/types";

interface CoverQuickViewModalProps {
  cover: CoverItem | null;
  models: PhoneModel[];
  settings: StoreSettings;
  isLiked: boolean;
  onClose: () => void;
  onToggleLike: (coverId: string) => void;
  onPickModel: (modelId: string) => void;
}

export function CoverQuickViewModal({
  cover,
  models,
  settings,
  isLiked,
  onClose,
  onToggleLike,
  onPickModel,
}: CoverQuickViewModalProps) {
  const [copied, setCopied] = useState(false);

  if (!cover) return null;

  const compatibleModels = models.filter((m) => cover.modelIds.includes(m.id));

  function copyCode() {
    if (!cover) return;
    navigator.clipboard?.writeText(cover.designCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const whatsappText = encodeURIComponent(
    `Hi ${settings.storeName}! I saw design "${cover.title}" (Code: ${cover.designCode}) on your website. Is it available at your store?`
  );
  const whatsappUrl = `https://wa.me/${settings.whatsapp.replace(/\D/g, "")}?text=${whatsappText}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative grid w-full max-w-4xl overflow-y-auto md:overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200 md:grid-cols-2 max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close cover preview"
          className="absolute right-3.5 top-3.5 z-10 rounded-full bg-white/90 p-2 text-slate-500 shadow-sm border border-slate-200 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Left: Studio White Product Photo */}
        <div className="relative flex items-center justify-center bg-white p-4 sm:p-6 md:p-10 border-b md:border-b-0 md:border-r border-slate-100">
          <img
            src={cover.imageUrl}
            alt={cover.title}
            className="max-h-[240px] sm:max-h-[340px] md:max-h-[460px] w-full object-contain"
          />
          {cover.isNewLaunch && (
            <span className="absolute left-4 top-4 sm:left-5 sm:top-5 inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-emerald-700">
              <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              New Launch
            </span>
          )}
        </div>

        {/* Right: Design Specs & Offline Store Callout */}
        <div className="flex flex-col justify-between md:overflow-y-auto p-5 sm:p-6 md:p-8">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyCode}
                title="Copy Design Code to show in store"
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-800 hover:bg-slate-200 transition cursor-pointer"
              >
                {cover.designCode}
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>
              <span className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600">
                {cover.style}
              </span>
              {cover.colorName && (
                <span className="text-xs font-medium text-slate-500">
                  {cover.colorName}
                </span>
              )}
            </div>

            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
              {cover.title}
            </h2>

            {cover.description && (
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                {cover.description}
              </p>
            )}

            {/* Highlights */}
            {cover.highlights.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {cover.highlights.map((h) => (
                  <span
                    key={h}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <Shield className="h-3.5 w-3.5 text-slate-500" />
                    {h}
                  </span>
                ))}
              </div>
            )}

            {/* Compatible Phone Models */}
            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Available For Models ({compatibleModels.length})
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {compatibleModels.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onPickModel(m.id);
                      onClose();
                    }}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:border-slate-900 hover:bg-slate-950 hover:text-white transition cursor-pointer"
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Offline Store Pricing & Like CTA */}
          <div className="mt-7 space-y-3 border-t border-slate-100 pt-5">
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5">
              <div className="flex items-start gap-2.5">
                <Store className="mt-0.5 h-4 w-4 shrink-0 text-slate-800" />
                <div className="text-xs leading-relaxed text-slate-600">
                  <span className="font-semibold text-slate-900">
                    Offline Store Exclusive Pricing
                  </span>{" "}
                  — Show code{" "}
                  <span className="font-mono font-semibold text-slate-900">
                    {cover.designCode}
                  </span>{" "}
                  at {settings.storeName} ({settings.address}) to try the fit &
                  check pricing.
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onToggleLike(cover.id)}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold border transition cursor-pointer ${
                  isLiked
                    ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                    : "border-slate-950 bg-slate-950 text-white hover:bg-slate-800"
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${
                    isLiked ? "fill-rose-500 text-rose-500" : ""
                  }`}
                />
                {isLiked ? `Liked (${cover.likesCount})` : `Like Design (${cover.likesCount})`}
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 transition"
              >
                <MessageCircle className="h-4 w-4" />
                Ask on WhatsApp
              </a>

              <a
                href={settings.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Store Directions"
                className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 text-slate-700 hover:bg-slate-100 transition"
              >
                <MapPin className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
