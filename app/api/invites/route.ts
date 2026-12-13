import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { getStaff, serverClient } from "@/lib/supabase/server";

const refuse = (error: string, status: number) => Response.json({ error }, { status });

/** Code from an Auth error. Never its message: that can hold the address. */
const codeOf = (e: { code?: string } | null) => (e ? (e.code ?? "send_failed") : null);

/** Emails the link. Returns null when the mail server accepted it, else an error code. */
async function send(email: string, redirectTo: string, restaurant: string): Promise<string | null> {
  const admin = adminClient();
  if (!admin) return "email_not_configured";
  try {
    const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo, data: { invited_to: restaurant } });
    if (error?.code !== "email_exists") return codeOf(error);
    // They already have an account: send a sign-in link that opens the same invite.
    const plain = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error: otp } = await plain.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: redirectTo } });
    return codeOf(otp);
  } catch {
    return "send_failed";
  }
}

// Owner: create or renew a staff invite and email it. A failed email is not a failed invite: the share link still works.
export async function POST(request: NextRequest) {
  const staff = await getStaff();
  if (staff?.role !== "owner") return refuse("FORBIDDEN", 403);
  const body = await request.json().catch(() => null);
  if (typeof body?.email !== "string") return refuse("INVALID_EMAIL", 400);

  const sb = await serverClient(); // as the owner, so the database checks the rights again
  const { data: invite, error } = await sb.rpc("create_invite", { p_email: body.email });
  if (error) {
    // Our own refusals are upper-case codes; anything else is a fault we don't pass on.
    const code = /^[A-Z_]+$/.test(error.message) ? error.message : "SERVER_ERROR";
    console.warn("invite", { event: "create", result: "refused", code });
    return refuse(code, code === "SERVER_ERROR" ? 500 : code === "FORBIDDEN" ? 403 : code === "INVITE_TOO_SOON" || code === "TOO_MANY_INVITES" ? 429 : 400);
  }

  const { data: r } = await sb.from("restaurants").select("name").eq("id", staff.restaurantId).single();
  // The browser's own Origin first: behind the phone tunnel nextUrl.origin is https://localhost:3000, which Supabase
  // refuses, so the link would open the landing page. A forged Origin gets nowhere: Supabase checks its redirect list.
  const site = (process.env.NEXT_PUBLIC_SITE_URL || request.headers.get("origin") || request.nextUrl.origin).replace(/\/+$/, "");
  const failed = await send(invite.email, `${site}/join/${invite.token}`, r?.name ?? "");
  const { error: saved } = await sb.rpc("finish_invite", { p_token: invite.token, p_error: failed });
  console.info("invite", { event: "send", result: failed ? "failed" : "sent", code: failed, recorded: !saved });
  return Response.json({
    invite: { ...invite, sent_at: failed ? null : new Date().toISOString(), send_error: failed },
    sent: !failed,
    error: failed,
  });
}
