"use client";

import { Heart, LogOut, MessageCircle, Store, Trash2, X } from "lucide-react";
import { CoverItem, StoreSettings } from "@/types";

interface LikedDrawerModalProps {
  open: boolean;
  userPhone: string | null;
  likedCovers: CoverItem[];
  settings: StoreSettings;
  onClose: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  onUnlike: (coverId: string) => void;
  onSelectCover: (cover: CoverItem) => void;
}

export function LikedDrawerModal({
  open,
  userPhone,
  likedCovers,
  settings,
  onClose,
  onOpenLogin,
  onLogout,
  onUnlike,
  onSelectCover,
}: LikedDrawerModalProps) {
  if (!open) return null;

  const formattedPhone = userPhone
    ? `+91 ${userPhone.slice(0, 5)} ${userPhone.slice(5)}`
    : "";

  const codesList = likedCovers.map((c) => `${c.designCode} (${c.title})`).join(", ");
  const whatsappUrl = `https://wa.me/${settings.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
    `Hi ${settings.storeName}! My mobile number is ${userPhone}. I liked these cover designs on your site: ${codesList}. Can I check them out in-store?`
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
          <div>
            <h2 className="text-lg font-bold text-slate-950 flex items-center gap-2">
              <Heart className="h-5 w-5 fill-rose-500 text-rose-500" />
              My Liked Covers
            </h2>
            {userPhone ? (
              <p className="text-xs text-slate-500 mt-0.5">
                Signed in as <span className="font-mono font-semibold text-slate-800">{formattedPhone}</span>
              </p>
            ) : (
              <p className="text-xs text-slate-500 mt-0.5">
                Sign in with your phone number to save favorites
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {userPhone && (
              <button
                type="button"
                onClick={onLogout}
                title="Switch phone number"
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close liked drawer"
              className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!userPhone ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                <Heart className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Your Shortlist Awaits
              </h3>
              <p className="mt-1.5 text-sm text-slate-500">
                Sign in using your 10-digit mobile number to view and manage the
                covers you liked across visits.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLogin();
                }}
                className="mt-6 rounded-2xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
              >
                Sign In with Phone
              </button>
            </div>
          ) : likedCovers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <Heart className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                No Liked Covers Yet
              </h3>
              <p className="mt-1.5 text-sm text-slate-500">
                Tap the heart icon on any cover design to save it here for your
                visit to {settings.storeName}.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {likedCovers.map((cover) => (
                <div
                  key={cover.id}
                  className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-3 hover:border-slate-300 transition"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectCover(cover);
                    }}
                    className="h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-white border border-slate-100 p-1 cursor-pointer"
                  >
                    <img
                      src={cover.imageUrl}
                      alt={cover.title}
                      className="h-full w-full object-contain"
                    />
                  </button>
                  <div
                    onClick={() => {
                      onClose();
                      onSelectCover(cover);
                    }}
                    className="min-w-0 flex-1 cursor-pointer"
                  >
                    <span className="font-mono text-[11px] font-semibold text-slate-400">
                      {cover.designCode}
                    </span>
                    <h4 className="truncate text-sm font-bold text-slate-900">
                      {cover.title}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {cover.style} · {cover.colorName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUnlike(cover.id)}
                    aria-label={`Remove ${cover.title} from liked`}
                    className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {userPhone && likedCovers.length > 0 && (
          <div className="border-t border-slate-100 bg-slate-50 p-5 space-y-3">
            <div className="flex items-start gap-2.5 text-xs text-slate-600">
              <Store className="h-4 w-4 shrink-0 text-slate-800 mt-0.5" />
              <span>
                Show these design codes at{" "}
                <strong className="text-slate-900">{settings.storeName}</strong>{" "}
                for instant fitting & offline store pricing.
              </span>
            </div>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition"
            >
              <MessageCircle className="h-4 w-4" />
              Send My {likedCovers.length} Liked Codes on WhatsApp
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
