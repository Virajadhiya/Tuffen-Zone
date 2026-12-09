"use client";

import { BarChart3, Flame, Heart, Layers, Smartphone, Sparkles, Users } from "lucide-react";
import { AdminInsights } from "@/types";

interface AdminInsightsPanelProps {
  insights: AdminInsights | null;
  loading: boolean;
}

export function AdminInsightsPanel({
  insights,
  loading,
}: AdminInsightsPanelProps) {
  if (loading || !insights) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-3xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    );
  }

  const maxCoverLikes = Math.max(
    1,
    insights.topLikedCovers[0]?.likesCount || 1
  );
  const maxBrandLikes = Math.max(
    1,
    insights.brandBreakdown[0]?.likesCount || 1
  );
  const maxModelLikes = Math.max(
    1,
    insights.topModelsByLikes[0]?.likesCount || 1
  );

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Total Likes
            </span>
            <Heart className="h-4 w-4 text-rose-500 fill-rose-500" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-950">
            {insights.totalLikes}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {insights.totalCovers} active designs
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Signed Customers
            </span>
            <Users className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-950">
            {insights.totalCustomers}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Phone numbers with saved likes
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">
              New Launches
            </span>
            <Sparkles className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-950">
            {insights.newLaunchesCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Featured in homepage drops
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Phone Models
            </span>
            <Smartphone className="h-4 w-4 text-slate-700" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-950">
            {insights.activeModelsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Supported in model finder
          </p>
        </div>
      </div>

      {/* Top Liked Covers Leaderboard & Brand/Model Demand */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-950 flex items-center gap-2">
                <Flame className="h-4 w-4 text-rose-500" />
                Most Liked Covers (Restock Priority)
              </h3>
              <p className="text-xs text-slate-500">
                Top designs driving customer interest for offline store visits
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            {insights.topLikedCovers.map((cover, idx) => {
              const pct = Math.round((cover.likesCount / maxCoverLikes) * 100);
              return (
                <div key={cover.id} className="flex items-center gap-3.5">
                  <span className="w-6 text-center font-mono text-xs font-bold text-slate-400">
                    #{idx + 1}
                  </span>
                  <div className="h-12 w-10 shrink-0 rounded-xl border border-slate-100 bg-white p-1">
                    <img
                      src={cover.imageUrl}
                      alt={cover.title}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-bold text-slate-900">
                        {cover.title}{" "}
                        <span className="font-mono font-normal text-slate-400">
                          ({cover.designCode})
                        </span>
                      </span>
                      <span className="shrink-0 font-bold text-rose-600">
                        {cover.likesCount} likes
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-slate-950 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Demand by Phone Brand */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-extrabold text-slate-950 flex items-center gap-2 mb-4">
              <BarChart3 className="h-4 w-4 text-slate-700" />
              Likes by Phone Brand
            </h3>
            <div className="space-y-3">
              {insights.brandBreakdown.slice(0, 6).map((b) => {
                const pct = Math.round((b.likesCount / maxBrandLikes) * 100);
                return (
                  <div key={b.brand}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-800">
                        {b.brand}{" "}
                        <span className="text-slate-400 font-normal">
                          ({b.coverCount} covers)
                        </span>
                      </span>
                      <span className="font-bold text-slate-950">
                        {b.likesCount} likes
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Top Requested Models */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-extrabold text-slate-950 flex items-center gap-2 mb-4">
              <Layers className="h-4 w-4 text-emerald-600" />
              Top Models by Customer Likes
            </h3>
            <div className="space-y-2.5">
              {insights.topModelsByLikes.slice(0, 5).map((m) => {
                const pct = Math.round((m.likesCount / maxModelLikes) * 100);
                return (
                  <div key={m.modelId} className="text-xs">
                    <div className="flex justify-between mb-1">
                      <span className="font-semibold text-slate-800">
                        {m.modelName}
                      </span>
                      <span className="text-slate-500">
                        {m.likesCount} likes · {m.coverCount} covers
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
