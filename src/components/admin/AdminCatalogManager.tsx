"use client";

import { useMemo, useState } from "react";
import { Plus, Search, Smartphone, Sparkles, Trash2 } from "lucide-react";
import { CoverItem, PhoneModel } from "@/types";

interface AdminCatalogManagerProps {
  covers: CoverItem[];
  models: PhoneModel[];
  onCoverUpdated: (cover: CoverItem) => void;
  onCoverDeleted: (coverId: string) => void;
  onModelAdded: (model: PhoneModel) => void;
  onModelRemoved: (modelId: string) => void;
}

export function AdminCatalogManager({
  covers,
  models,
  onCoverUpdated,
  onCoverDeleted,
  onModelAdded,
  onModelRemoved,
}: AdminCatalogManagerProps) {
  const [search, setSearch] = useState("");
  const [newBrand, setNewBrand] = useState("Apple");
  const [newModelName, setNewModelName] = useState("");
  const [addingModel, setAddingModel] = useState(false);
  const [busyCoverId, setBusyCoverId] = useState<string | null>(null);
  const [busyModelId, setBusyModelId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredCovers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return covers;
    return covers.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.designCode.toLowerCase().includes(q) ||
        c.style.toLowerCase().includes(q)
    );
  }, [covers, search]);

  async function toggleNewLaunch(cover: CoverItem) {
    setActionError(null);
    setBusyCoverId(cover.id);
    try {
      const res = await fetch(`/api/covers/${cover.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isNewLaunch: !cover.isNewLaunch }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        cover?: CoverItem;
        error?: string;
      };
      if (!res.ok || !data.cover) {
        setActionError(data.error || "Failed to update cover in Supabase.");
        return;
      }
      onCoverUpdated(data.cover);
    } catch {
      setActionError("Network error while updating cover.");
    } finally {
      setBusyCoverId(null);
    }
  }

  async function handleDeleteCover(coverId: string) {
    setActionError(null);
    setBusyCoverId(coverId);
    try {
      const res = await fetch(`/api/covers/${coverId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setActionError(data.error || "Failed to delete cover in Supabase.");
        return;
      }
      onCoverDeleted(coverId);
    } catch {
      setActionError("Network error while deleting cover.");
    } finally {
      setBusyCoverId(null);
    }
  }

  async function handleAddModel(e: React.FormEvent) {
    e.preventDefault();
    if (!newBrand.trim() || !newModelName.trim()) return;
    setActionError(null);
    setAddingModel(true);
    try {
      const res = await fetch("/api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand: newBrand.trim(),
          name: newModelName.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        model?: PhoneModel;
        error?: string;
      };
      if (!res.ok || !data.model) {
        setActionError(data.error || "Failed to add phone model in Supabase.");
        return;
      }
      onModelAdded(data.model);
      setNewModelName("");
    } catch {
      setActionError("Network error while adding phone model.");
    } finally {
      setAddingModel(false);
    }
  }

  async function handleDeleteModel(modelId: string) {
    setActionError(null);
    setBusyModelId(modelId);
    try {
      const res = await fetch(`/api/models?id=${encodeURIComponent(modelId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setActionError(data.error || "Failed to delete phone model in Supabase.");
        return;
      }
      onModelRemoved(modelId);
    } catch {
      setActionError("Network error while removing phone model.");
    } finally {
      setBusyModelId(null);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Left: Covers List */}
      <div className="lg:col-span-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-950">
              Cover Catalog ({covers.length})
            </h2>
            <p className="text-xs text-slate-500">
              Toggle &ldquo;New Launch&rdquo; spotlight or remove discontinued
              covers
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or code..."
              className="w-full rounded-full border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-xs focus:border-slate-950 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {actionError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            {actionError}
          </div>
        )}

        <div className="space-y-3">
          {filteredCovers.map((cover) => (
            <div
              key={cover.id}
              className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 p-3.5 hover:border-slate-300 transition"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-16 w-14 shrink-0 rounded-xl border border-slate-100 bg-white p-1">
                  <img
                    src={cover.imageUrl}
                    alt={cover.title}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-slate-400">
                      {cover.designCode}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {cover.style}
                    </span>
                    <span className="text-[11px] font-semibold text-rose-600">
                      ♥ {cover.likesCount}
                    </span>
                  </div>
                  <h4 className="truncate text-sm font-bold text-slate-950">
                    {cover.title}
                  </h4>
                  <p className="text-xs text-slate-500">
                    Fits {cover.modelIds.length} phone{" "}
                    {cover.modelIds.length === 1 ? "model" : "models"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyCoverId === cover.id}
                  onClick={() => void toggleNewLaunch(cover)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                    cover.isNewLaunch
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-400"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {cover.isNewLaunch ? "New Launch" : "Standard"}
                </button>

                <button
                  type="button"
                  disabled={busyCoverId === cover.id}
                  onClick={() => void handleDeleteCover(cover.id)}
                  aria-label={`Delete ${cover.title}`}
                  className="rounded-full p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Phone Models Manager */}
      <div className="lg:col-span-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5 h-fit">
        <div>
          <h2 className="text-lg font-extrabold text-slate-950 flex items-center gap-2">
            <Smartphone className="h-4 w-4" />
            Phone Models ({models.length})
          </h2>
          <p className="text-xs text-slate-500">
            Add new phone releases anytime so customers can filter for them
          </p>
        </div>

        <form onSubmit={handleAddModel} className="space-y-3 rounded-2xl bg-slate-50 p-4 border border-slate-200/70">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Brand
            </label>
            <input
              type="text"
              required
              value={newBrand}
              onChange={(e) => setNewBrand(e.target.value)}
              placeholder="e.g. Apple, Samsung, Vivo"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-slate-950 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Phone Model Name
            </label>
            <input
              type="text"
              required
              value={newModelName}
              onChange={(e) => setNewModelName(e.target.value)}
              placeholder="e.g. iPhone 17 Pro Max"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-slate-950 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={addingModel}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-950 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Phone Model
          </button>
        </form>

        <div className="max-h-96 overflow-y-auto space-y-1.5 pr-1">
          {models.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 px-3 py-2 text-xs"
            >
              <div>
                <span className="font-bold text-slate-900">{m.name}</span>
                <span className="ml-2 text-slate-400">{m.brand}</span>
              </div>
              <button
                type="button"
                disabled={busyModelId === m.id}
                onClick={() => void handleDeleteModel(m.id)}
                className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer disabled:opacity-50"
                aria-label={`Remove ${m.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
