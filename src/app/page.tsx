import { getAuthenticatedPhone } from "@/lib/auth";
import { getDatabase } from "@/lib/storage";
import { StorefrontClient } from "@/components/StorefrontClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [db, userPhone] = await Promise.all([
    getDatabase(),
    getAuthenticatedPhone(),
  ]);

  const likedCoverIds = userPhone ? db.userLikes[userPhone] || [] : [];

  return (
    <StorefrontClient
      initialSettings={db.settings}
      initialModels={db.models}
      initialCovers={db.covers}
      initialUserPhone={userPhone}
      initialLikedCoverIds={likedCoverIds}
    />
  );
}
