import "server-only";
import { isSupabaseMode } from "../env";
import { demoStore } from "./demo";
import { supabaseStore } from "./supabase";
import type { Store } from "./types";

export function getStore(): Store {
  return isSupabaseMode() ? supabaseStore : demoStore;
}

export * from "./types";
