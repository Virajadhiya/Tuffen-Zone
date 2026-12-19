"use client";

import { useMemo, useState } from "react";
import { Check, Search, Smartphone, X } from "lucide-react";
import { CoverItem, PhoneModel } from "@/types";

interface ModelSelectorModalProps {
  open: boolean;
  models: PhoneModel[];
  covers: CoverItem[];
  selectedModelId: string | null;
  onSelectModel: (modelId: string | null) => void;
  onClose: () => void;
}

export function ModelSelectorModal({
  open,
  models,
  covers,
  selectedModelId,
  onSelectModel,
  onClose,
}: ModelSelectorModalProps) {
  const [query, setQuery] = useState("");
  const [activeBrand, setActiveBrand] = useState<string>("All");

  const brands = useMemo(() => {
    const set = new Set(models.map((m) => m.brand));
    return ["All", ...Array.from(set)];
  }, [models]);

  const coverCountByModel = useMemo(() => {
    const map = new Map<string, number>();
    for (const cover of covers) {
      for (const mId of cover.modelIds) {
        map.set(mId, (map.get(mId) || 0) + 1);
      }
    }
    return map;
  }, [covers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return models.filter((m) => {
      const brandOk = activeBrand === "All" || m.brand === activeBrand;
      const searchOk =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.brand.toLowerCase().includes(q) ||
        (m.series || "").toLowerCase().includes(q);
      return brandOk && searchOk;
    });
  }, [models, activeBrand, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4 sm:px-6 sm:py-5">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-950 flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-slate-700" />
              Choose Your Phone Model
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              See only phone covers crafted to fit your exact device
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close model selector"
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-100 px-4 py-3 sm:px-6 sm:py-4 space-y-3 bg-slate-50/70">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search model (e.g. iPhone 16 Pro, S24 Ultra, OnePlus 13)..."
              className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {brands.map((brand) => (
              <button
                key={brand}
                type="button"
                onClick={() => setActiveBrand(brand)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  activeBrand === brand
                    ? "bg-slate-950 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:border-slate-400"
                }`}
              >
                {brand}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mb-3.5 sm:mb-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectModel(null);
                onClose();
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                selectedModelId === null
                  ? "border-slate-950 bg-slate-950 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Show All ({covers.length} covers)
            </button>
            <span className="text-[11px] sm:text-xs text-slate-400">
              {filtered.length} models
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No models match &ldquo;{query}&rdquo;. Try another brand or device name.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              {filtered.map((model) => {
                const count = coverCountByModel.get(model.id) || 0;
                const active = selectedModelId === model.id;
                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => {
                      onSelectModel(model.id);
                      onClose();
                    }}
                    className={`flex items-center justify-between rounded-xl sm:rounded-2xl border p-2.5 sm:p-3.5 text-left transition cursor-pointer ${
                      active
                        ? "border-slate-950 bg-slate-950 text-white shadow-sm"
                        : "border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0 pr-1.5">
                      <span
                        className={`text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider ${
                          active ? "text-slate-300" : "text-slate-400"
                        }`}
                      >
                        {model.brand}
                      </span>
                      <p className="truncate text-xs sm:text-sm font-bold">{model.name}</p>
                    </div>
                    <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold ${
                          active
                            ? "bg-white/15 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {count}
                      </span>
                      {active && <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-400" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
