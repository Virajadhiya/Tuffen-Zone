"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Camera,
  FolderKanban,
  Lock,
  LogOut,
  Settings,
} from "lucide-react";
import { AdminInsights, CoverItem, PhoneModel, StoreSettings } from "@/types";
import { AdminCatalogManager } from "./AdminCatalogManager";
import { AdminInsightsPanel } from "./AdminInsightsPanel";
import { AdminSettingsPanel } from "./AdminSettingsPanel";
import { CoverStudioUploader } from "./CoverStudioUploader";

interface AdminDashboardProps {
  initialAuthenticated: boolean;
  initialSettings: StoreSettings;
  initialModels: PhoneModel[];
  initialCovers: CoverItem[];
}

type AdminTab = "studio" | "insights" | "catalog" | "settings";

export function AdminDashboard({
  initialAuthenticated,
  initialSettings,
  initialModels,
  initialCovers,
}: AdminDashboardProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("studio");
  const [settings, setSettings] = useState<StoreSettings>(initialSettings);
  const [models, setModels] = useState<PhoneModel[]>(initialModels);
  const [covers, setCovers] = useState<CoverItem[]>(initialCovers);

  const [insights, setInsights] = useState<AdminInsights | null>(null);

  useEffect(() => {
    if (!authenticated) return;
    let cancelled = false;
    fetch("/api/admin/insights", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AdminInsights | null) => {
        if (!cancelled && data) {
          setInsights(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authenticated, activeTab, covers, models]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setLoggingIn(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Invalid password.");
        return;
      }
      setAuthenticated(true);
      setPassword("");
    } catch {
      setAuthError("Unable to verify password.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAFAFA] p-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950 text-white mb-5">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
            {settings.storeName} Admin
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Enter your static store owner password to access the Cover Studio
            Scanner, Insights &amp; Branding Controls.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Admin Password
              </label>
              <input
                type="password"
                autoFocus
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-slate-950 focus:bg-white focus:outline-none"
              />
              {authError && (
                <p className="mt-2 text-xs font-semibold text-rose-600">
                  {authError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-2xl bg-slate-950 py-3.5 text-sm font-bold text-white hover:bg-slate-800 transition cursor-pointer"
            >
              {loggingIn ? "Unlocking..." : "Unlock Owner Portal"}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
            <Link
              href="/"
              prefetch={false}
              className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-950"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Storefront
            </Link>
            <span className="font-mono text-[11px] text-slate-400">
              ADMIN_PASSWORD
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0B0D12]">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              prefetch={false}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              View Live Store
            </Link>
            <div>
              <h1 className="text-base font-extrabold text-slate-950">
                {settings.storeName} · Owner Studio
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {(
              [
                { id: "studio", label: "Cover Studio Scanner", icon: Camera },
                { id: "insights", label: "Insights", icon: BarChart3 },
                { id: "catalog", label: "Catalog & Models", icon: FolderKanban },
                { id: "settings", label: "Store Branding", icon: Settings },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-slate-950 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Lock Admin"
              className="rounded-full border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === "studio" && (
          <CoverStudioUploader
            models={models}
            onCoverPublished={(newCover) => {
              setCovers((prev) => [newCover, ...prev]);
            }}
          />
        )}

        {activeTab === "insights" && (
          <AdminInsightsPanel insights={insights} loading={!insights} />
        )}

        {activeTab === "catalog" && (
          <AdminCatalogManager
            covers={covers}
            models={models}
            onCoverUpdated={(updated) =>
              setCovers((prev) =>
                prev.map((c) => (c.id === updated.id ? updated : c))
              )
            }
            onCoverDeleted={(id) =>
              setCovers((prev) => prev.filter((c) => c.id !== id))
            }
            onModelAdded={(m) =>
              setModels((prev) =>
                prev.some((x) => x.id === m.id) ? prev : [...prev, m]
              )
            }
            onModelRemoved={(id) =>
              setModels((prev) => prev.filter((m) => m.id !== id))
            }
          />
        )}

        {activeTab === "settings" && (
          <AdminSettingsPanel
            settings={settings}
            onSettingsSaved={(s) => setSettings(s)}
          />
        )}
      </main>
    </div>
  );
}
