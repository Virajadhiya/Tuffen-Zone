"use client";

import { useState } from "react";
import { Check, Store } from "lucide-react";
import { StoreSettings } from "@/types";

interface AdminSettingsPanelProps {
  settings: StoreSettings;
  onSettingsSaved: (settings: StoreSettings) => void;
}

export function AdminSettingsPanel({
  settings,
  onSettingsSaved,
}: AdminSettingsPanelProps) {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => ({}))) as {
        settings?: StoreSettings;
        error?: string;
      };
      if (!res.ok || !data.settings) {
        setErrorMessage(data.error || "Failed to save store branding.");
        return;
      }
      setForm(data.settings);
      onSettingsSaved(data.settings);
      setSavedBanner(true);
    } catch {
      setErrorMessage("Network error while saving store branding.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6"
    >
      <div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-indigo-600">
          <Store className="h-3.5 w-3.5" />
          White-Label Storefront Configuration
        </span>
        <h2 className="mt-1 text-xl font-extrabold text-slate-950">
          Business Branding &amp; Offline Store Info
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Rebrand this entire website for any mobile accessories shop in seconds
          without touching code.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Store / Business Name
          </label>
          <input
            type="text"
            value={form.storeName}
            onChange={(e) => setForm({ ...form, storeName: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Design Code Prefix (e.g. TZ)
          </label>
          <input
            type="text"
            maxLength={4}
            value={form.codePrefix}
            onChange={(e) =>
              setForm({ ...form, codePrefix: e.target.value.toUpperCase() })
            }
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono uppercase focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Hero Tagline
          </label>
          <input
            type="text"
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Top Announcement Bar
          </label>
          <input
            type="text"
            value={form.announcement}
            onChange={(e) => setForm({ ...form, announcement: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Shop Address
          </label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            City
          </label>
          <input
            type="text"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Display Phone
          </label>
          <input
            type="text"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            WhatsApp Number (with country code)
          </label>
          <input
            type="text"
            value={form.whatsapp}
            onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Opening Hours
          </label>
          <input
            type="text"
            value={form.hours}
            onChange={(e) => setForm({ ...form, hours: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Instagram Profile Link or Handle
          </label>
          <input
            type="text"
            value={form.instagram}
            placeholder="https://instagram.com/yourstore or @yourstore"
            onChange={(e) => setForm({ ...form, instagram: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Google Maps Link
          </label>
          <input
            type="url"
            value={form.mapsUrl}
            onChange={(e) => setForm({ ...form, mapsUrl: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        {errorMessage ? (
          <span className="text-xs font-semibold text-rose-600">
            {errorMessage}
          </span>
        ) : savedBanner ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
            <Check className="h-4 w-4" />
            Store branding updated live!
          </span>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded-2xl bg-slate-950 px-6 py-3 text-sm font-bold text-white hover:bg-slate-800 transition cursor-pointer"
        >
          {saving ? "Saving..." : "Save Store Branding"}
        </button>
      </div>
    </form>
  );
}
