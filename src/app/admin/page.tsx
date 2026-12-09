import { isAdminAuthenticated } from "@/lib/auth";
import { getDatabase } from "@/lib/storage";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [authenticated, db] = await Promise.all([
    isAdminAuthenticated(),
    getDatabase(),
  ]);

  return (
    <AdminDashboard
      initialAuthenticated={authenticated}
      initialSettings={db.settings}
      initialModels={db.models}
      initialCovers={db.covers}
    />
  );
}
