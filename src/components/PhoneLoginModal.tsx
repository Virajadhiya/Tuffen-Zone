"use client";

import { useState } from "react";
import { Heart, Phone, ShieldCheck, X } from "lucide-react";

interface PhoneLoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (phone: string, likedCoverIds: string[]) => void;
  reason?: string;
}

export function PhoneLoginModal({
  open,
  onClose,
  onSuccess,
  reason,
}: PhoneLoginModalProps) {
  const [phoneInput, setPhoneInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    // Client-side quick pattern check before API call
    const cleaned = phoneInput.replace(/[\s()-]/g, "").replace(/^(\+91|0091)/, "");
    const normalized = cleaned.length === 11 && cleaned.startsWith("0") ? cleaned.slice(1) : cleaned;
    if (!/^\d{10}$/.test(normalized)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid phone number.");
        return;
      }
      setPhoneInput("");
      onSuccess(data.phone, data.likedCoverIds || []);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close login modal"
          className="absolute right-5 top-5 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <Heart className="h-6 w-6 fill-rose-500 text-rose-500" />
        </div>

        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          Save Your Liked Covers
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {reason ||
            "Enter your 10-digit mobile number to like covers and save your shortlist for when you visit our store."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="customer-phone"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2"
            >
              Mobile Number
            </label>
            <div className="relative flex items-center">
              <Phone className="absolute left-4 h-4 w-4 text-slate-400" />
              <input
                id="customer-phone"
                type="tel"
                inputMode="numeric"
                autoFocus
                placeholder="e.g. 98765 43210"
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-4 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 transition"
              />
            </div>
            {error && (
              <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-slate-950 py-3.5 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
          >
            {loading ? "Signing In..." : "Continue with Mobile Number"}
          </button>
        </form>

        <div className="mt-5 flex items-center gap-2 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Instant sign-in — no OTP required. Used only to keep your liked covers synced.</span>
        </div>
      </div>
    </div>
  );
}
