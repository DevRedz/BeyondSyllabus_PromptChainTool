import "server-only";
import { redirect } from "next/navigation";
import { createAuthClient, createDb } from "./supabase";

export async function getViewer() {
  const auth = await createAuthClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return null;
  const db = createDb();
  const { data, error } = await db
    .from("profiles")
    .select("is_superadmin")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Could not check superadmin access: ${error.message}`);
  return { user, db, isSuperadmin: data?.is_superadmin === true };
}

/** Call at the top of every protected page and server action. */
export async function requireSuperadmin() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (!viewer.isSuperadmin) redirect("/login?error=not_superadmin");
  return viewer;
}
