import type { Metadata } from "next";
import "./globals.css";
import { DEFAULT_STORE_SETTINGS } from "@/config/store";
import { getDatabase } from "@/lib/storage";

export async function generateMetadata(): Promise<Metadata> {
  let storeName = DEFAULT_STORE_SETTINGS.storeName;
  try {
    const db = await getDatabase();
    storeName = db.settings.storeName || storeName;
  } catch {
    // Fallback to default store name if storage is unreachable during static fallback
  }

  return {
    title: `${storeName} — Curated Phone Covers Showcase`,
    description:
      "Explore studio-curated phone covers by phone model, discover new launches, like your favorites, and visit our store for pricing & fitting.",
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#FAFAFA] text-[#0B0D12]">
        {children}
      </body>
    </html>
  );
}
