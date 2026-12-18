// NEXT_PUBLIC_ values must be referenced literally so Next.js can inline them.
export function supabaseUrl() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL.");
  return url;
}

export function supabaseKey() {
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!key) throw new Error("Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  return key;
}
