import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

export const guestDb = () => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });

// One table_info call per request, shared by the layout (404 check) and the page.
export const tableInfo = cache(async (slug: string) => (await guestDb().rpc("table_info", { p_slug: slug })).data);
