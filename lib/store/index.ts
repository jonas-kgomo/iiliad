import { LocalStore } from "./local";
import { SupabaseStore } from "./supabase";
import type { TravelloStore } from "./types";

export * from "./types";

let instance: TravelloStore | null = null;

/** Supabase when credentials are present, otherwise localStorage (demo mode). */
export function getStore(): TravelloStore {
  if (instance) return instance;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  instance = url && key ? new SupabaseStore(url, key) : new LocalStore();
  return instance;
}

export function storeKind(): "local" | "supabase" {
  return process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? "supabase" : "local";
}
