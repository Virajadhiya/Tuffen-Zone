"use client";

import { Heart, Sparkles, Store } from "lucide-react";
import { CoverItem, PhoneModel } from "@/types";

interface CoverCardProps {
  cover: CoverItem;
  models: PhoneModel[];
  isLiked: boolean;
  rankBadge?: number;
  selectedModelId?: string | null;
  onToggleLike: (coverId: string) => void;
  onSelectCover: (cover: CoverItem) => void;
}

export function CoverCard({
  cover,
  models,
  isLiked,
  rankBadge,
  selectedModelId,
  onToggleLike,
  onSelectCover,
}: CoverCardProps) {
  const compatibleModels = models.filter((m) => cover.modelIds.includes(m.id));
  const activeModel = selectedModelId
    ? compatibleModels.find((m) => m.id === selectedModelId)
    : undefined;
  const primaryModelName =
    activeModel?.name || compatibleModels[0]?.name || "Universal";
  const extraCount = Math.max(0, compatibleModels.length - 1);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_45px_-15px_rgba(15,23,42,0.14)]">
      {/* Pure White Studio Showcase Frame */}
      <div
        onClick={() => onSelectCover(cover)}
        className="relative aspect-[4/4.2] sm:aspect-[4/4.6] w-full cursor-pointer overflow-hidden bg-white p-2 sm:p-4"
      >
        <img
          src={cover.imageUrl}
          alt={cover.title}
          className="h-full w-full object-contain transition-transform duration-500 ease-out group-hover:scale-105"
          loading="lazy"
        />

        {/* Top-Left Badges */}
        <div className="absolute left-2 top-2 sm:left-3.5 sm:top-3.5 flex flex-wrap items-center gap-1 sm:gap-1.5 max-w-[62%]">
          {rankBadge && rankBadge <= 4 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-950 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[11px] font-bold tracking-wide text-white shadow-sm">
              #{rankBadge}
              <span className="hidden sm:inline"> TRENDING</span>
            </span>
          )}
          {cover.isNewLaunch && (
            <span className="inline-flex items-center gap-0.5 sm:gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[11px] font-semibold tracking-wide text-emerald-700">
              <Sparkles className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              NEW
            </span>
          )}
        </div>

        {/* Top-Right Like Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleLike(cover.id);
          }}
          aria-label={isLiked ? `Unlike ${cover.title}` : `Like ${cover.title}`}
          className={`absolute right-2 top-2 sm:right-3.5 sm:top-3.5 flex items-center gap-1 sm:gap-1.5 rounded-full border px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold shadow-sm backdrop-blur-md transition cursor-pointer ${
            isLiked
              ? "border-rose-200 bg-rose-50/95 text-rose-600"
              : "border-slate-200/90 bg-white/90 text-slate-700 hover:border-rose-200 hover:text-rose-600"
          }`}
        >
          <Heart
            className={`h-3 w-3 sm:h-3.5 sm:w-3.5 transition ${
              isLiked ? "fill-rose-500 text-rose-500 animate-heart-pop" : ""
            }`}
          />
          <span>{cover.likesCount}</span>
        </button>

        {/* Bottom-Left Style Chip */}
        <span className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3.5 rounded-full bg-slate-100/90 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[11px] font-medium text-slate-600 backdrop-blur-sm">
          {cover.style}
        </span>
      </div>

      {/* Product Info Footer (Zero Prices — Boutique Offline Model) */}
      <div
        onClick={() => onSelectCover(cover)}
        className="flex flex-1 cursor-pointer flex-col justify-between border-t border-slate-100 bg-white p-2.5 sm:p-4 sm:pt-3.5"
      >
        <div>
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-mono text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {cover.designCode}
            </span>
            {cover.colorName && (
              <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 truncate">
                {cover.colorName}
              </span>
            )}
          </div>

          <h3 className="mt-0.5 sm:mt-1 line-clamp-1 text-xs sm:text-base font-bold tracking-tight text-slate-900 group-hover:text-slate-700">
            {cover.title}
          </h3>

          <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-slate-500 truncate">
            Fits{" "}
            <span className="font-semibold text-slate-700">{primaryModelName}</span>
            {extraCount > 0 && !selectedModelId ? ` +${extraCount}` : ""}
            {extraCount > 0 && !selectedModelId ? (
              <span className="hidden sm:inline"> models</span>
            ) : null}
          </p>
        </div>

        <div className="mt-2 sm:mt-3.5 flex items-center justify-between border-t border-slate-100 pt-2 sm:pt-3">
          <span className="inline-flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-semibold text-slate-700">
            <Store className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-slate-400 shrink-0" />
            <span className="sm:hidden">In-Store</span>
            <span className="hidden sm:inline">Available In-Store</span>
          </span>
          <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 group-hover:text-slate-900 transition">
            View <span className="hidden sm:inline">Design </span>→
          </span>
        </div>
      </div>
    </article>
  );
}
