import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { DEFAULT_STORE_SETTINGS } from "@/config/store";
import { DEFAULT_PHONE_MODELS } from "@/data/models";
import { DEFAULT_SEED_COVERS } from "@/data/seed";
import {
  AdminInsights,
  CoverItem,
  CoverStyle,
  PhoneModel,
  StoreDatabase,
  StoreSettings,
} from "@/types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "store-db.json");
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "covers");

// Simple in-process queue to serialize file writes safely
let writeQueue: Promise<void> = Promise.resolve();

function createInitialDb(): StoreDatabase {
  return {
    settings: { ...DEFAULT_STORE_SETTINGS },
    models: [...DEFAULT_PHONE_MODELS],
    covers: [...DEFAULT_SEED_COVERS],
    userLikes: {},
  };
}

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

function buildSupabaseAuthHeaders(key: string): Record<string, string> {
  // New Supabase secret keys (`sb_secret_...`) are not JWTs and must only be sent in `apikey`
  if (key.startsWith("sb_secret_")) {
    return { apikey: key };
  }
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
  };
}

async function supabaseFetch(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers: {
      ...buildSupabaseAuthHeaders(key),
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    cache: "no-store",
  });
}

async function readLocalDb(): Promise<StoreDatabase> {
  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
    return {
      settings: { ...DEFAULT_STORE_SETTINGS, ...(parsed.settings || {}) },
      models: Array.isArray(parsed.models) && parsed.models.length > 0 ? parsed.models : [...DEFAULT_PHONE_MODELS],
      covers: Array.isArray(parsed.covers) ? parsed.covers : [...DEFAULT_SEED_COVERS],
      userLikes: parsed.userLikes && typeof parsed.userLikes === "object" ? parsed.userLikes : {},
    };
  } catch {
    const initial = createInitialDb();
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
    } catch {
      // Read-only filesystem (e.g. Vercel without Supabase) — serve seeded state in-memory
    }
    return initial;
  }
}

async function writeLocalDb(db: StoreDatabase): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(db, null, 2), "utf8");
    await fs.rename(tmpFile, DB_FILE);
  });
  return writeQueue;
}

interface SupabaseCoverRow {
  id: string;
  design_code: string;
  title: string;
  style: CoverStyle;
  color_name: string;
  description: string;
  highlights: string[];
  model_ids: string[];
  image_url: string;
  is_new_launch: boolean;
  likes_count: number;
  created_at: string;
}

function mapSupabaseCover(c: SupabaseCoverRow): CoverItem {
  return {
    id: c.id,
    designCode: c.design_code,
    title: c.title,
    style: c.style,
    colorName: c.color_name,
    description: c.description,
    highlights: c.highlights || [],
    modelIds: c.model_ids || [],
    imageUrl: c.image_url,
    isNewLaunch: Boolean(c.is_new_launch),
    likesCount: Number(c.likes_count || 0),
    createdAt: c.created_at,
  };
}

async function readSupabaseDb(): Promise<StoreDatabase> {
  const [settingsRes, modelsRes, coversRes, likesRes] = await Promise.all([
    supabaseFetch("/rest/v1/store_settings?id=eq.default&select=data"),
    supabaseFetch("/rest/v1/phone_models?select=*&order=brand.asc,name.asc"),
    supabaseFetch("/rest/v1/covers?select=*&order=created_at.desc"),
    supabaseFetch("/rest/v1/user_likes?select=phone,cover_id"),
  ]);

  if (!settingsRes.ok || !modelsRes.ok || !coversRes.ok || !likesRes.ok) {
    const details = {
      store_settings: settingsRes.ok ? "ok" : `${settingsRes.status} ${await settingsRes.text()}`,
      phone_models: modelsRes.ok ? "ok" : `${modelsRes.status} ${await modelsRes.text()}`,
      covers: coversRes.ok ? "ok" : `${coversRes.status} ${await coversRes.text()}`,
      user_likes: likesRes.ok ? "ok" : `${likesRes.status} ${await likesRes.text()}`,
    };
    throw new Error(`Supabase read failed: ${JSON.stringify(details)}`);
  }

  const settingsRows = (await settingsRes.json()) as Array<{ data: StoreSettings }>;
  if (settingsRows.length === 0) {
    const seedRes = await supabaseFetch("/rest/v1/store_settings?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
      body: JSON.stringify({ id: "default", data: DEFAULT_STORE_SETTINGS }),
    });
    if (!seedRes.ok) {
      throw new Error(`Failed to seed default store_settings in Supabase: ${await seedRes.text()}`);
    }
    const seeded = (await seedRes.json()) as Array<{ data: StoreSettings }>;
    if (seeded[0]?.data) {
      settingsRows.push(seeded[0]);
    }
  }
  const modelsRows = (await modelsRes.json()) as Array<{
    id: string;
    brand: string;
    name: string;
    series?: string;
    popular?: boolean;
  }>;
  const coversRows = (await coversRes.json()) as SupabaseCoverRow[];
  const likesRows = (await likesRes.json()) as Array<{
    phone: string;
    cover_id: string;
  }>;

  const userLikes: Record<string, string[]> = {};
  for (const row of likesRows) {
    if (!userLikes[row.phone]) userLikes[row.phone] = [];
    userLikes[row.phone].push(row.cover_id);
  }

  return {
    settings: settingsRows[0]?.data ? { ...DEFAULT_STORE_SETTINGS, ...settingsRows[0].data } : { ...DEFAULT_STORE_SETTINGS },
    models: modelsRows,
    covers: coversRows.map(mapSupabaseCover),
    userLikes,
  };
}

export async function getDatabase(): Promise<StoreDatabase> {
  if (isSupabaseConfigured()) {
    return readSupabaseDb();
  }
  return readLocalDb();
}

export async function saveImageAsset(
  imageDataUrl: string,
  coverId: string
): Promise<string> {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(imageDataUrl);
  if (!match) {
    throw new Error("Invalid studio image format. Expected PNG, JPEG, or WebP data URL.");
  }

  const mimeType = match[1];
  const ext = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  const buffer = Buffer.from(match[2], "base64");
  const filename = `${coverId}.${ext}`;

  if (isSupabaseConfigured()) {
    const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, "");
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const uploadRes = await fetch(
      `${baseUrl}/storage/v1/object/cover-images/${filename}`,
      {
        method: "POST",
        headers: {
          ...buildSupabaseAuthHeaders(key),
          "Content-Type": mimeType,
          "x-upsert": "true",
        },
        body: buffer,
      }
    );
    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      throw new Error(`Supabase Storage upload failed: ${errText}`);
    }
    return `${baseUrl}/storage/v1/object/public/cover-images/${filename}`;
  }

  try {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, filename), buffer);
    return `/uploads/covers/${filename}`;
  } catch {
    // Fallback to inline data URL if local disk is read-only
    return imageDataUrl;
  }
}

export async function createCover(input: {
  title: string;
  style: CoverStyle;
  colorName: string;
  description: string;
  highlights: string[];
  modelIds: string[];
  isNewLaunch: boolean;
  imageDataUrl: string;
}): Promise<CoverItem> {
  const db = await getDatabase();
  const id = `cov-${crypto.randomBytes(5).toString("hex")}`;
  const imageUrl = await saveImageAsset(input.imageDataUrl, id);

  // Compute next sequential design code like TZ-113
  const prefix = (db.settings.codePrefix || "TZ").toUpperCase();
  let maxNum = 100;
  for (const cov of db.covers) {
    const m = /-(\d+)$/.exec(cov.designCode);
    if (m) {
      const n = Number(m[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  const designCode = `${prefix}-${maxNum + 1}`;

  const newCover: CoverItem = {
    id,
    designCode,
    title: input.title.trim() || `Cover ${designCode}`,
    style: input.style,
    colorName: input.colorName.trim(),
    description: input.description.trim(),
    highlights: input.highlights.slice(0, 4),
    modelIds: input.modelIds,
    imageUrl,
    isNewLaunch: input.isNewLaunch,
    likesCount: 0,
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const res = await supabaseFetch("/rest/v1/covers", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        id: newCover.id,
        design_code: newCover.designCode,
        title: newCover.title,
        style: newCover.style,
        color_name: newCover.colorName,
        description: newCover.description,
        highlights: newCover.highlights,
        model_ids: newCover.modelIds,
        image_url: newCover.imageUrl,
        is_new_launch: newCover.isNewLaunch,
        likes_count: 0,
        created_at: newCover.createdAt,
      }),
    });
    if (!res.ok) {
      throw new Error(`Failed to insert cover in Supabase: ${await res.text()}`);
    }
    return newCover;
  }

  db.covers.unshift(newCover);
  await writeLocalDb(db);
  return newCover;
}

export async function updateCover(
  id: string,
  patch: Partial<Pick<CoverItem, "title" | "style" | "colorName" | "description" | "highlights" | "modelIds" | "isNewLaunch">>
): Promise<CoverItem | null> {
  if (isSupabaseConfigured()) {
    const body: Record<string, unknown> = {};
    if (patch.title !== undefined) body.title = patch.title;
    if (patch.style !== undefined) body.style = patch.style;
    if (patch.colorName !== undefined) body.color_name = patch.colorName;
    if (patch.description !== undefined) body.description = patch.description;
    if (patch.highlights !== undefined) body.highlights = patch.highlights;
    if (patch.modelIds !== undefined) body.model_ids = patch.modelIds;
    if (patch.isNewLaunch !== undefined) body.is_new_launch = patch.isNewLaunch;

    if (Object.keys(body).length === 0) {
      const existingRes = await supabaseFetch(
        `/rest/v1/covers?id=eq.${encodeURIComponent(id)}&select=*`
      );
      if (!existingRes.ok) {
        throw new Error(`Failed to read cover in Supabase: ${await existingRes.text()}`);
      }
      const existingRows = (await existingRes.json()) as SupabaseCoverRow[];
      return existingRows[0] ? mapSupabaseCover(existingRows[0]) : null;
    }

    const res = await supabaseFetch(`/rest/v1/covers?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`Failed to update cover in Supabase: ${await res.text()}`);
    }
    const updatedRows = (await res.json()) as SupabaseCoverRow[];
    return updatedRows[0] ? mapSupabaseCover(updatedRows[0]) : null;
  }

  const db = await readLocalDb();
  const idx = db.covers.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  db.covers[idx] = { ...db.covers[idx], ...patch };
  await writeLocalDb(db);
  return db.covers[idx];
}

export async function deleteCover(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const res = await supabaseFetch(`/rest/v1/covers?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Prefer: "return=representation" },
    });
    if (!res.ok) {
      throw new Error(`Failed to delete cover in Supabase: ${await res.text()}`);
    }
    const deleted = (await res.json()) as Array<{ image_url?: string }>;
    const imgUrl = deleted[0]?.image_url;
    const marker = "/storage/v1/object/public/cover-images/";
    if (imgUrl && imgUrl.includes(marker)) {
      const filename = imgUrl.split(marker)[1];
      if (filename) {
        supabaseFetch(`/storage/v1/object/cover-images/${encodeURIComponent(filename)}`, {
          method: "DELETE",
        }).catch(() => {});
      }
    }
    return deleted.length > 0;
  }

  const db = await readLocalDb();
  const target = db.covers.find((c) => c.id === id);
  if (!target) return false;
  db.covers = db.covers.filter((c) => c.id !== id);
  for (const phone of Object.keys(db.userLikes)) {
    db.userLikes[phone] = db.userLikes[phone].filter((cid) => cid !== id);
  }
  await writeLocalDb(db);

  // Best-effort cleanup of uploaded file if local
  if (target.imageUrl.startsWith("/uploads/covers/")) {
    const filePath = path.join(process.cwd(), "public", target.imageUrl);
    fs.unlink(filePath).catch(() => {});
  }
  return true;
}

export async function toggleCoverLike(
  phone: string,
  coverId: string
): Promise<{ liked: boolean; likesCount: number; likedCoverIds: string[] }> {
  if (isSupabaseConfigured()) {
    const db = await readSupabaseDb();
    const cover = db.covers.find((c) => c.id === coverId);
    if (!cover) throw new Error("Cover not found");
    const currentLikes = new Set(db.userLikes[phone] || []);
    const alreadyLiked = currentLikes.has(coverId);

    let delta = 0;
    if (alreadyLiked) {
      currentLikes.delete(coverId);
      const delRes = await supabaseFetch(
        `/rest/v1/user_likes?phone=eq.${encodeURIComponent(phone)}&cover_id=eq.${encodeURIComponent(coverId)}`,
        {
          method: "DELETE",
          headers: { Prefer: "return=representation" },
        }
      );
      if (!delRes.ok) {
        throw new Error(`Failed to remove like in Supabase: ${await delRes.text()}`);
      }
      const deletedRows = (await delRes.json()) as Array<{ cover_id: string }>;
      if (deletedRows.length > 0) delta = -1;
    } else {
      currentLikes.add(coverId);
      const insRes = await supabaseFetch("/rest/v1/user_likes?on_conflict=phone,cover_id", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
        body: JSON.stringify({ phone, cover_id: coverId }),
      });
      if (!insRes.ok) {
        throw new Error(`Failed to save like in Supabase: ${await insRes.text()}`);
      }
      const insertedRows = (await insRes.json()) as Array<{ cover_id: string }>;
      if (insertedRows.length > 0) delta = 1;
    }

    const nextCount = Math.max(0, cover.likesCount + delta);
    if (delta !== 0) {
      const patchRes = await supabaseFetch(`/rest/v1/covers?id=eq.${encodeURIComponent(coverId)}`, {
        method: "PATCH",
        body: JSON.stringify({ likes_count: nextCount }),
      });
      if (!patchRes.ok) {
        throw new Error(`Failed to update cover likes_count in Supabase: ${await patchRes.text()}`);
      }
    }

    return {
      liked: !alreadyLiked,
      likesCount: nextCount,
      likedCoverIds: Array.from(currentLikes),
    };
  }

  const db = await readLocalDb();
  const cover = db.covers.find((c) => c.id === coverId);
  if (!cover) throw new Error("Cover not found");

  const current = db.userLikes[phone] || [];
  const exists = current.includes(coverId);

  if (exists) {
    db.userLikes[phone] = current.filter((id) => id !== coverId);
    cover.likesCount = Math.max(0, cover.likesCount - 1);
  } else {
    db.userLikes[phone] = [...current, coverId];
    cover.likesCount += 1;
  }

  await writeLocalDb(db);
  return {
    liked: !exists,
    likesCount: cover.likesCount,
    likedCoverIds: db.userLikes[phone],
  };
}

export async function addPhoneModel(input: {
  brand: string;
  name: string;
  series?: string;
  popular?: boolean;
}): Promise<PhoneModel> {
  const cleanBrand = input.brand.trim();
  const cleanName = input.name.trim();
  const id = `${cleanBrand}-${cleanName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const newModel: PhoneModel = {
    id,
    brand: cleanBrand,
    name: cleanName,
    series: input.series?.trim() || undefined,
    popular: Boolean(input.popular),
  };

  if (isSupabaseConfigured()) {
    const res = await supabaseFetch("/rest/v1/phone_models", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates" },
      body: JSON.stringify({
        id: newModel.id,
        brand: newModel.brand,
        name: newModel.name,
        series: newModel.series ?? null,
        popular: Boolean(newModel.popular),
      }),
    });
    if (!res.ok) {
      throw new Error(`Failed to add phone model in Supabase: ${await res.text()}`);
    }
    return newModel;
  }

  const db = await readLocalDb();
  if (!db.models.some((m) => m.id === id)) {
    db.models.push(newModel);
    await writeLocalDb(db);
  }
  return newModel;
}

export async function removePhoneModel(modelId: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const res = await supabaseFetch(`/rest/v1/phone_models?id=eq.${encodeURIComponent(modelId)}`, {
      method: "DELETE",
      headers: { Prefer: "return=representation" },
    });
    if (!res.ok) {
      throw new Error(`Failed to remove phone model in Supabase: ${await res.text()}`);
    }
    const deleted = (await res.json()) as Array<{ id: string }>;
    return deleted.length > 0;
  }

  const db = await readLocalDb();
  const before = db.models.length;
  db.models = db.models.filter((m) => m.id !== modelId);
  if (db.models.length === before) return false;
  await writeLocalDb(db);
  return true;
}

export async function updateStoreSettings(
  patch: Partial<StoreSettings>
): Promise<StoreSettings> {
  const db = await getDatabase();
  const next: StoreSettings = { ...db.settings, ...patch };

  if (isSupabaseConfigured()) {
    const res = await supabaseFetch("/rest/v1/store_settings?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({ id: "default", data: next }),
    });
    if (!res.ok) {
      throw new Error(`Failed to save store settings in Supabase: ${await res.text()}`);
    }
    const rows = (await res.json()) as Array<{ data?: StoreSettings }>;
    return rows[0]?.data ? { ...DEFAULT_STORE_SETTINGS, ...rows[0].data } : next;
  }

  db.settings = next;
  await writeLocalDb(db);
  return next;
}

export async function computeAdminInsights(): Promise<AdminInsights> {
  const db = await getDatabase();
  const sortedByLikes = [...db.covers].sort((a, b) => b.likesCount - a.likesCount);

  const modelMap = new Map<string, PhoneModel>();
  for (const m of db.models) {
    modelMap.set(m.id, m);
  }

  const brandMap = new Map<string, { coverSet: Set<string>; likesCount: number }>();
  const styleMap = new Map<CoverStyle, { count: number; likesCount: number }>();
  const modelStatsMap = new Map<
    string,
    { modelId: string; modelName: string; brand: string; likesCount: number; coverCount: number }
  >();

  let totalLikes = 0;

  for (const cover of db.covers) {
    totalLikes += cover.likesCount;

    const styleEntry = styleMap.get(cover.style) || { count: 0, likesCount: 0 };
    styleEntry.count += 1;
    styleEntry.likesCount += cover.likesCount;
    styleMap.set(cover.style, styleEntry);

    const seenBrandsForCover = new Set<string>();
    for (const mId of cover.modelIds) {
      const m = modelMap.get(mId);
      if (!m) continue;

      if (!seenBrandsForCover.has(m.brand)) {
        seenBrandsForCover.add(m.brand);
        const bEntry = brandMap.get(m.brand) || { coverSet: new Set(), likesCount: 0 };
        bEntry.coverSet.add(cover.id);
        bEntry.likesCount += cover.likesCount;
        brandMap.set(m.brand, bEntry);
      }

      const mStat = modelStatsMap.get(m.id) || {
        modelId: m.id,
        modelName: m.name,
        brand: m.brand,
        likesCount: 0,
        coverCount: 0,
      };
      mStat.coverCount += 1;
      mStat.likesCount += cover.likesCount;
      modelStatsMap.set(m.id, mStat);
    }
  }

  return {
    totalCovers: db.covers.length,
    totalLikes,
    totalCustomers: Object.keys(db.userLikes).length,
    newLaunchesCount: db.covers.filter((c) => c.isNewLaunch).length,
    activeModelsCount: db.models.length,
    topLikedCovers: sortedByLikes.slice(0, 8),
    brandBreakdown: Array.from(brandMap.entries())
      .map(([brand, v]) => ({
        brand,
        coverCount: v.coverSet.size,
        likesCount: v.likesCount,
      }))
      .sort((a, b) => b.likesCount - a.likesCount),
    styleBreakdown: Array.from(styleMap.entries())
      .map(([style, v]) => ({
        style,
        count: v.count,
        likesCount: v.likesCount,
      }))
      .sort((a, b) => b.likesCount - a.likesCount),
    topModelsByLikes: Array.from(modelStatsMap.values())
      .sort((a, b) => b.likesCount - a.likesCount)
      .slice(0, 8),
  };
}
