"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AtSign,
  ChevronDown,
  Clock,
  Flame,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  X,
} from "lucide-react";
import { CoverItem, CoverStyle, PhoneModel, StoreSettings } from "@/types";
import { CoverCard } from "./CoverCard";
import { CoverQuickViewModal } from "./CoverQuickViewModal";
import { LikedDrawerModal } from "./LikedDrawerModal";
import { ModelSelectorModal } from "./ModelSelectorModal";
import { PhoneLoginModal } from "./PhoneLoginModal";

interface StorefrontClientProps {
  initialSettings: StoreSettings;
  initialModels: PhoneModel[];
  initialCovers: CoverItem[];
  initialUserPhone: string | null;
  initialLikedCoverIds: string[];
}

const STYLE_FILTERS: Array<"All" | CoverStyle> = [
  "All",
  "MagSafe",
  "Matte",
  "Transparent",
  "Leather",
  "Aramid",
  "Rugged",
  "Designer",
  "Silicone",
];

export function StorefrontClient({
  initialSettings,
  initialModels,
  initialCovers,
  initialUserPhone,
  initialLikedCoverIds,
}: StorefrontClientProps) {
  const [settings] = useState<StoreSettings>(initialSettings);
  const [models] = useState<PhoneModel[]>(initialModels);
  const [covers, setCovers] = useState<CoverItem[]>(initialCovers);

  const [userPhone, setUserPhone] = useState<string | null>(initialUserPhone);
  const [likedCoverIds, setLikedCoverIds] = useState<string[]>(initialLikedCoverIds);

  // Interactive Filters
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [heroBrand, setHeroBrand] = useState<string>(() => initialModels[0]?.brand || "Apple");
  const [heroModelSearch, setHeroModelSearch] = useState("");
  const [activeStyle, setActiveStyle] = useState<"All" | CoverStyle>("All");
  const [gallerySearch, setGallerySearch] = useState("");
  const [sortBy, setSortBy] = useState<"popular" | "newest">("popular");

  // Modals & Drawers
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginReason, setLoginReason] = useState<string | undefined>(undefined);
  const [pendingLikeCoverId, setPendingLikeCoverId] = useState<string | null>(null);
  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [likedDrawerOpen, setLikedDrawerOpen] = useState(false);
  const [quickViewCover, setQuickViewCover] = useState<CoverItem | null>(null);

  const galleryRef = useRef<HTMLElement | null>(null);

  const likedSet = useMemo(() => new Set(likedCoverIds), [likedCoverIds]);

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) || null,
    [models, selectedModelId]
  );

  const brands = useMemo(() => {
    const set = new Set(models.map((m) => m.brand));
    return Array.from(set);
  }, [models]);

  const effectiveHeroBrand = brands.includes(heroBrand)
    ? heroBrand
    : brands[0] || "";

  const heroModels = useMemo(() => {
    const q = heroModelSearch.trim().toLowerCase();
    if (q) {
      return models
        .filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.brand.toLowerCase().includes(q)
        )
        .slice(0, 10);
    }
    return models.filter((m) => m.brand === effectiveHeroBrand);
  }, [models, effectiveHeroBrand, heroModelSearch]);

  // New Launches: Only covers explicitly flagged as new launch
  const newLaunches = useMemo(() => {
    return covers
      .filter((c) => c.isNewLaunch)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 8);
  }, [covers]);

  // Top Liked Covers: Social proof showcase
  const topLikedCovers = useMemo(() => {
    return [...covers]
      .sort((a, b) => b.likesCount - a.likesCount)
      .slice(0, 4);
  }, [covers]);

  const topRankMap = useMemo(() => {
    const map = new Map<string, number>();
    [...covers]
      .sort((a, b) => b.likesCount - a.likesCount)
      .slice(0, 4)
      .forEach((c, idx) => map.set(c.id, idx + 1));
    return map;
  }, [covers]);

  // Filtered Main Gallery
  const filteredCovers = useMemo(() => {
    const q = gallerySearch.trim().toLowerCase();
    const list = covers.filter((c) => {
      const modelMatch =
        !selectedModelId || c.modelIds.includes(selectedModelId);
      const styleMatch = activeStyle === "All" || c.style === activeStyle;
      const searchMatch =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.colorName.toLowerCase().includes(q) ||
        c.designCode.toLowerCase().includes(q) ||
        c.style.toLowerCase().includes(q);
      return modelMatch && styleMatch && searchMatch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "newest") {
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      return b.likesCount - a.likesCount;
    });
  }, [covers, selectedModelId, activeStyle, gallerySearch, sortBy]);

  const likedCoversList = useMemo(
    () => covers.filter((c) => likedSet.has(c.id)),
    [covers, likedSet]
  );

  function selectModelAndScroll(modelId: string | null) {
    setSelectedModelId(modelId);
    if (modelId) {
      setTimeout(() => {
        galleryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    }
  }

  async function executeLikeToggle(coverId: string) {
    // Optimistic update
    const wasLiked = likedSet.has(coverId);
    setCovers((prev) =>
      prev.map((c) =>
        c.id === coverId
          ? { ...c, likesCount: Math.max(0, c.likesCount + (wasLiked ? -1 : 1)) }
          : c
      )
    );
    setLikedCoverIds((prev) =>
      wasLiked ? prev.filter((id) => id !== coverId) : [...prev, coverId]
    );

    try {
      const res = await fetch("/api/likes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverId }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Revert optimistic update
        setCovers((prev) =>
          prev.map((c) =>
            c.id === coverId
              ? { ...c, likesCount: Math.max(0, c.likesCount + (wasLiked ? 1 : -1)) }
              : c
          )
        );
        setLikedCoverIds((prev) =>
          wasLiked ? [...prev, coverId] : prev.filter((id) => id !== coverId)
        );
        if (data.requiresAuth) {
          setPendingLikeCoverId(coverId);
          setLoginReason("Sign in with your mobile number to like & save this cover.");
          setLoginModalOpen(true);
        }
        return;
      }

      setLikedCoverIds(data.likedCoverIds || []);
      setCovers((prev) =>
        prev.map((c) =>
          c.id === coverId ? { ...c, likesCount: data.likesCount } : c
        )
      );
      if (quickViewCover?.id === coverId) {
        setQuickViewCover((prev) =>
          prev ? { ...prev, likesCount: data.likesCount } : null
        );
      }
    } catch {
      // Revert on network error
      setCovers((prev) =>
        prev.map((c) =>
          c.id === coverId
            ? { ...c, likesCount: Math.max(0, c.likesCount + (wasLiked ? 1 : -1)) }
            : c
        )
      );
      setLikedCoverIds((prev) =>
        wasLiked ? [...prev, coverId] : prev.filter((id) => id !== coverId)
      );
    }
  }

  function handleToggleLike(coverId: string) {
    if (!userPhone) {
      setPendingLikeCoverId(coverId);
      setLoginReason(
        "Enter your mobile number to like this cover and save it to your account."
      );
      setLoginModalOpen(true);
      return;
    }
    void executeLikeToggle(coverId);
  }

  async function handlePhoneLoginSuccess(
    phone: string,
    serverLikedIds: string[]
  ) {
    setUserPhone(phone);
    setLikedCoverIds(serverLikedIds);
    setLoginModalOpen(false);

    if (pendingLikeCoverId) {
      const targetId = pendingLikeCoverId;
      setPendingLikeCoverId(null);
      if (!serverLikedIds.includes(targetId)) {
        await executeLikeToggle(targetId);
      }
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/phone", { method: "DELETE" });
    setUserPhone(null);
    setLikedCoverIds([]);
    setLikedDrawerOpen(false);
  }

  const whatsappStoreUrl = `https://wa.me/${settings.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
    `Hi ${settings.storeName}! I'm browsing your phone cover catalog and would like to know store availability.`
  )}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0B0D12]">
      {/* Announcement Strip */}
      <div className="bg-slate-950 text-white text-center px-4 py-2 text-xs font-medium tracking-wide">
        {settings.announcement}
      </div>

      {/* Sticky Glassmorphic Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 h-16">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-white font-bold text-sm tracking-tight shadow-sm">
              {settings.storeName.slice(0, 2).toUpperCase()}
            </div>
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-slate-950">
                {settings.storeName}
              </span>
              <span className="hidden sm:block text-[10px] font-medium uppercase tracking-widest text-slate-400">
                Phone Cover Studio
              </span>
            </div>
          </Link>

          {/* Active Phone Model Pill */}
          <button
            type="button"
            onClick={() => setModelModalOpen(true)}
            className="hidden md:flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50/80 px-4 py-2 text-xs font-semibold text-slate-800 hover:border-slate-400 hover:bg-white transition cursor-pointer"
          >
            <Smartphone className="h-3.5 w-3.5 text-slate-500" />
            <span>
              {selectedModel ? selectedModel.name : "Select Your Phone Model"}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-slate-600">
            {newLaunches.length > 0 && (
              <a href="#new-launches" className="hover:text-slate-950 transition">
                New Launches
              </a>
            )}
            <a href="#top-liked" className="hover:text-slate-950 transition">
              Top Liked
            </a>
            <a href="#catalog" className="hover:text-slate-950 transition">
              All Covers
            </a>
            <a href="#visit-store" className="hover:text-slate-950 transition">
              Visit Store
            </a>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setModelModalOpen(true)}
              className="md:hidden inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="max-w-[95px] truncate">
                {selectedModel ? selectedModel.name : "Model"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLikedDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-rose-200 hover:bg-rose-50/60 transition cursor-pointer"
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  likedCoverIds.length > 0
                    ? "fill-rose-500 text-rose-500"
                    : "text-slate-500"
                }`}
              />
              <span className="hidden sm:inline">My Liked</span>
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                {likedCoverIds.length}
              </span>
            </button>

            {!userPhone ? (
              <button
                type="button"
                onClick={() => {
                  setPendingLikeCoverId(null);
                  setLoginReason(undefined);
                  setLoginModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <Phone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Login</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setLikedDrawerOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-mono font-semibold text-emerald-800 cursor-pointer"
              >
                {userPhone.slice(0, 5)} {userPhone.slice(5)}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* HERO: Boutique Editorial + Interactive Phone Model Picker */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(15,23,42,0.04),transparent_55%)]" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700">
                <Store className="h-3.5 w-3.5 text-slate-900" />
                <span>In-Store Exclusive Collection · Zero Online Checkout</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-tight text-slate-950 leading-[1.08]">
                Studio-Curated Phone Covers for Your Exact Model.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600">
                {settings.tagline}. Pick your phone below to browse every
                available design, save your favorites, and visit{" "}
                <strong className="font-semibold text-slate-900">
                  {settings.storeName}
                </strong>{" "}
                for pricing &amp; live fitting.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#catalog"
                  className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 hover:bg-slate-800 transition"
                >
                  Browse All Designs
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#visit-store"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-800 hover:border-slate-400 transition"
                >
                  <MapPin className="h-4 w-4 text-slate-500" />
                  Store Location
                </a>
              </div>

              {/* Quick Feature Strip */}
              <div className="grid grid-cols-3 gap-4 border-t border-slate-100 pt-6">
                <div>
                  <p className="text-lg font-extrabold text-slate-950">
                    {covers.length}+
                  </p>
                  <p className="text-xs text-slate-500">Studio Cover Designs</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-slate-950">
                    {models.length}+
                  </p>
                  <p className="text-xs text-slate-500">Phone Models Supported</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-slate-950">100%</p>
                  <p className="text-xs text-slate-500">In-Store Fit &amp; Trial</p>
                </div>
              </div>
            </div>

            {/* Right Interactive Phone Model Selector Card */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-slate-200/90 bg-slate-50/75 p-5 sm:p-6 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.12)]">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-950 flex items-center gap-2">
                      <Smartphone className="h-4 w-4 text-slate-700" />
                      Find Covers for Your Phone
                    </h2>
                    <p className="text-xs text-slate-500">
                      Tap your brand &amp; model to filter instantly
                    </p>
                  </div>
                  {selectedModel && (
                    <button
                      type="button"
                      onClick={() => setSelectedModelId(null)}
                      className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:text-slate-950 cursor-pointer"
                    >
                      Clear
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* Model Search Bar */}
                <div className="relative mb-4">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={heroModelSearch}
                    onChange={(e) => setHeroModelSearch(e.target.value)}
                    placeholder="Type your model (e.g. iPhone 16 Pro, S24 Ultra, OnePlus 13)..."
                    className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-950 focus:outline-none"
                  />
                  {heroModelSearch && (
                    <button
                      type="button"
                      onClick={() => setHeroModelSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Brand Tabs */}
                {!heroModelSearch && (
                  <div className="mb-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {brands.map((brand) => (
                      <button
                        key={brand}
                        type="button"
                        onClick={() => setHeroBrand(brand)}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          effectiveHeroBrand === brand
                            ? "bg-slate-950 text-white shadow-sm"
                            : "bg-white border border-slate-200 text-slate-600 hover:border-slate-400"
                        }`}
                      >
                        {brand}
                      </button>
                    ))}
                  </div>
                )}

                {/* Model Chips Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                  {heroModels.length === 0 ? (
                    <div className="col-span-2 py-8 text-center text-xs text-slate-500">
                      No matching phone model found.
                    </div>
                  ) : (
                    heroModels.map((model) => {
                      const count = covers.filter((c) =>
                        c.modelIds.includes(model.id)
                      ).length;
                      const isSelected = selectedModelId === model.id;
                      return (
                        <button
                          key={model.id}
                          type="button"
                          onClick={() => selectModelAndScroll(model.id)}
                          className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                            isSelected
                              ? "border-slate-950 bg-slate-950 text-white shadow-sm"
                              : "border-slate-200/90 bg-white hover:border-slate-400"
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <p className="truncate text-xs font-bold">
                              {model.name}
                            </p>
                            <p
                              className={`text-[10px] ${
                                isSelected ? "text-slate-300" : "text-slate-400"
                              }`}
                            >
                              {model.brand}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isSelected
                                ? "bg-white/20 text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3.5">
                  <span className="text-xs text-slate-500">
                    Can&apos;t see your model?
                  </span>
                  <button
                    type="button"
                    onClick={() => setModelModalOpen(true)}
                    className="text-xs font-bold text-slate-900 hover:underline cursor-pointer"
                  >
                    View all {models.length} models →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* NEW LAUNCHES SECTION */}
      {newLaunches.length > 0 && (
        <section
          id="new-launches"
          className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-14"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                Fresh In-Store Drops
              </span>
              <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
                New Launches
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setSortBy("newest");
                galleryRef.current?.scrollIntoView({ behavior: "smooth" });
              }}
              className="text-xs font-semibold text-slate-600 hover:text-slate-950 transition cursor-pointer"
            >
              Sort gallery by newest →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {newLaunches.slice(0, 4).map((cover) => (
              <CoverCard
                key={`new-${cover.id}`}
                cover={cover}
                models={models}
                isLiked={likedSet.has(cover.id)}
                onToggleLike={handleToggleLike}
                onSelectCover={setQuickViewCover}
              />
            ))}
          </div>
        </section>
      )}

      {/* TOP LIKED COVERS SECTION */}
      <section
        id="top-liked"
        className="border-y border-slate-200/80 bg-white py-14"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-rose-600">
                <Flame className="h-3.5 w-3.5" />
                Customer Favorites
              </span>
              <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
                Top Liked Covers
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Most loved designs voted by our walk-in shoppers — tap the heart
                to vote for your favorite.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {topLikedCovers.map((cover, idx) => (
              <CoverCard
                key={`top-${cover.id}`}
                cover={cover}
                models={models}
                isLiked={likedSet.has(cover.id)}
                rankBadge={idx + 1}
                onToggleLike={handleToggleLike}
                onSelectCover={setQuickViewCover}
              />
            ))}
          </div>
        </div>
      </section>

      {/* MAIN FILTERABLE COVER GALLERY */}
      <section
        id="catalog"
        ref={galleryRef}
        className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-14"
      >
        <div className="flex flex-col gap-5 mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
                {selectedModel
                  ? `Covers for ${selectedModel.name}`
                  : "Explore All Phone Covers"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {selectedModel
                  ? `Showing ${filteredCovers.length} studio cover ${
                      filteredCovers.length === 1 ? "design" : "designs"
                    } tailored for ${selectedModel.brand} ${selectedModel.name}.`
                  : `Showing ${filteredCovers.length} phone cover designs. Select your phone model for exact compatibility.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setModelModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-slate-950 transition cursor-pointer"
              >
                <Smartphone className="h-3.5 w-3.5" />
                {selectedModel ? "Switch Phone Model" : "Filter by Phone Model"}
              </button>

              {selectedModel && (
                <button
                  type="button"
                  onClick={() => setSelectedModelId(null)}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition cursor-pointer"
                >
                  All Models
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Search, Style Chips & Sort Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
              {STYLE_FILTERS.map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setActiveStyle(style)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    activeStyle === style
                      ? "bg-slate-950 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={gallerySearch}
                  onChange={(e) => setGallerySearch(e.target.value)}
                  placeholder="Search design, color, code..."
                  className="w-full rounded-full border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
                <select
                  aria-label="Sort covers"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as "popular" | "newest")
                  }
                  className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
                >
                  <option value="popular">Most Liked</option>
                  <option value="newest">Newest Launches</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Cover Grid */}
        {filteredCovers.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 px-6 text-center">
            <Smartphone className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              No Covers Found for This Filter
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
              Try switching to another cover style or clearing your current
              phone model filter — or visit our store as new stock arrives daily!
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setActiveStyle("All");
                  setGallerySearch("");
                  setSelectedModelId(null);
                }}
                className="rounded-full bg-slate-950 px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
              >
                Reset Filters
              </button>
              <a
                href={whatsappStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700"
              >
                Request Model on WhatsApp
              </a>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredCovers.map((cover) => (
              <CoverCard
                key={cover.id}
                cover={cover}
                models={models}
                isLiked={likedSet.has(cover.id)}
                rankBadge={topRankMap.get(cover.id)}
                selectedModelId={selectedModelId}
                onToggleLike={handleToggleLike}
                onSelectCover={setQuickViewCover}
              />
            ))}
          </div>
        )}
      </section>

      {/* VISIT OUR OFFLINE STORE SECTION */}
      <section
        id="visit-store"
        className="border-t border-slate-200/80 bg-white py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 rounded-3xl bg-slate-950 p-7 sm:p-11 text-white lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Visit Store for Pricing &amp; Live Fitting
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                Feel the Grip &amp; Fit Before You Buy at {settings.storeName}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-slate-300 max-w-2xl">
                We showcase our cover designs online so you can pick your
                favorites before walking in. Pricing and purchases happen
                exclusively offline at our store counter — simply show your
                liked designs or Design Code!
              </p>

              <div className="grid sm:grid-cols-2 gap-4 pt-3 text-sm text-slate-200">
                <div className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-emerald-400 mt-1" />
                  <div>
                    <p className="font-semibold text-white">Store Address</p>
                    <p className="text-xs text-slate-300 mt-0.5">
                      {settings.address}, {settings.city}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-emerald-400 mt-1" />
                  <div>
                    <p className="font-semibold text-white">Opening Hours</p>
                    <p className="text-xs text-slate-300 mt-0.5">
                      {settings.hours}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3 rounded-2xl bg-white/5 border border-white/10 p-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                Quick Store Actions
              </p>
              <a
                href={settings.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3.5 text-sm font-bold text-slate-950 hover:bg-slate-100 transition"
              >
                <MapPin className="h-4 w-4" />
                Open Google Maps Directions
              </a>
              <a
                href={whatsappStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-white hover:bg-emerald-600 transition"
              >
                <MessageCircle className="h-4 w-4" />
                Message Store on WhatsApp
              </a>
              <div className="flex items-center justify-between pt-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5" />
                  {settings.phone}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <AtSign className="h-3.5 w-3.5" />
                  {settings.instagram}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-[#FAFAFA] py-8">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {settings.storeName} · Phone Covers
            Showroom Catalog
          </p>
          <div className="flex items-center gap-5">
            <span>{settings.city}</span>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-950 transition"
            >
              <Lock className="h-3 w-3" />
              Store Admin
            </Link>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <PhoneLoginModal
        open={loginModalOpen}
        reason={loginReason}
        onClose={() => {
          setLoginModalOpen(false);
          setPendingLikeCoverId(null);
        }}
        onSuccess={handlePhoneLoginSuccess}
      />

      <ModelSelectorModal
        open={modelModalOpen}
        models={models}
        covers={covers}
        selectedModelId={selectedModelId}
        onSelectModel={(id) => selectModelAndScroll(id)}
        onClose={() => setModelModalOpen(false)}
      />

      <LikedDrawerModal
        open={likedDrawerOpen}
        userPhone={userPhone}
        likedCovers={likedCoversList}
        settings={settings}
        onClose={() => setLikedDrawerOpen(false)}
        onOpenLogin={() => setLoginModalOpen(true)}
        onLogout={handleLogout}
        onUnlike={handleToggleLike}
        onSelectCover={setQuickViewCover}
      />

      <CoverQuickViewModal
        cover={quickViewCover}
        models={models}
        settings={settings}
        isLiked={quickViewCover ? likedSet.has(quickViewCover.id) : false}
        onClose={() => setQuickViewCover(null)}
        onToggleLike={handleToggleLike}
        onPickModel={(id) => selectModelAndScroll(id)}
      />
    </div>
  );
}
