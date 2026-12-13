export type InviteStatus = { opened_at: string | null; expires_at: string; sent_at: string | null; send_error: string | null };

/** What the Team page shows. "pending" means the send never reported back, so it counts as not sent. */
export function inviteState(i: InviteStatus, now: number): "expired" | "opened" | "sent" | "failed" {
  if (Date.parse(i.expires_at) <= now) return "expired";
  if (i.opened_at) return "opened";
  return i.sent_at && !i.send_error ? "sent" : "failed";
}

export type JoinLink =
  | { type: "invite" | "email"; tokenHash: string }
  | { type: "invite" | "email"; session: { access_token: string; refresh_token: string } };

/**
 * The sign-in part of an emailed invite link. Our templates send ?token_hash=…&type=…; Supabase's
 * default templates return with #access_token=…&refresh_token=…, or #error=… when the link is spent.
 */
export function parseJoinLink(search: string, hash: string): JoinLink | "spent" | null {
  const q = new URLSearchParams(search);
  const tokenHash = q.get("token_hash");
  const type = q.get("type");
  if (tokenHash && (type === "invite" || type === "email")) return { type, tokenHash };
  const h = new URLSearchParams(hash.replace(/^#/, ""));
  if (h.has("error")) return "spent";
  const access_token = h.get("access_token");
  const refresh_token = h.get("refresh_token");
  if (!access_token || !refresh_token) return null;
  return { type: h.get("type") === "invite" ? "invite" : "email", session: { access_token, refresh_token } };
}
