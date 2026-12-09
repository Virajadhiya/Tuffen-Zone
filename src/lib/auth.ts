import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "tz_admin_session";
export const USER_PHONE_COOKIE_NAME = "tz_user_phone";

function getSecret(): string {
  return process.env.SESSION_SECRET || "tuffen-zone-dev-secret-key-2026";
}

export function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || "tuffenadmin";
}

function signPayload(payload: string): string {
  const hmac = crypto.createHmac("sha256", getSecret());
  hmac.update(payload);
  return hmac.digest("hex");
}

export function createSignedToken(subject: string): string {
  const issuedAt = Date.now().toString();
  const payload = `${subject}.${issuedAt}`;
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

export function verifySignedToken(token: string | undefined, expectedSubject: string): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [subject, issuedAt, sig] = parts;
  if (!subject.startsWith(expectedSubject)) return null;

  const payload = `${subject}.${issuedAt}`;
  const expectedSig = signPayload(payload);

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  // Expire after 14 days
  const ageMs = Date.now() - Number(issuedAt);
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > 14 * 24 * 60 * 60 * 1000) {
    return null;
  }
  return subject;
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySignedToken(token, "admin") === "admin";
}

export async function getAuthenticatedPhone(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(USER_PHONE_COOKIE_NAME)?.value;
  const subject = verifySignedToken(token, "phone:");
  if (!subject) return null;
  const phone = subject.slice("phone:".length);
  return /^\d{10}$/.test(phone) ? phone : null;
}
