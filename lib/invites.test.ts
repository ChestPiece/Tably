import assert from "node:assert/strict";
import { test } from "node:test";
import { inviteState, parseJoinLink } from "./invites.ts";

const now = Date.parse("2026-12-12T12:00:00Z");
const base = { opened_at: null, expires_at: "2026-12-19T12:00:00Z", sent_at: null, send_error: null };

test("an invite is sent only when the mail server accepted it", () => {
  assert.equal(inviteState({ ...base, sent_at: "2026-12-12T11:00:00Z" }, now), "sent");
  assert.equal(inviteState({ ...base, sent_at: "2026-12-12T11:00:00Z", send_error: "pending" }, now), "failed");
  assert.equal(inviteState({ ...base, send_error: "over_email_send_rate_limit" }, now), "failed");
});

test("an invite made before emails existed is not called sent", () => {
  assert.equal(inviteState(base, now), "failed");
});

test("expired wins over opened, opened wins over the send result", () => {
  assert.equal(inviteState({ ...base, opened_at: "2026-12-12T11:00:00Z", expires_at: "2026-12-12T12:00:00Z" }, now), "expired");
  assert.equal(inviteState({ ...base, opened_at: "2026-12-12T11:00:00Z", send_error: "pending" }, now), "opened");
});

test("reads the token from our own email templates", () => {
  assert.deepEqual(parseJoinLink("?token_hash=abc&type=invite", ""), { type: "invite", tokenHash: "abc" });
  assert.deepEqual(parseJoinLink("?token_hash=abc&type=email", ""), { type: "email", tokenHash: "abc" });
});

test("reads the session from Supabase's default templates", () => {
  assert.deepEqual(parseJoinLink("", "#access_token=a&refresh_token=r&type=invite"), { type: "invite", session: { access_token: "a", refresh_token: "r" } });
  assert.deepEqual(parseJoinLink("", "#access_token=a&refresh_token=r&type=magiclink"), { type: "email", session: { access_token: "a", refresh_token: "r" } });
});

test("a spent link from the default template is reported, a plain link is not", () => {
  assert.equal(parseJoinLink("", "#error=access_denied&error_code=otp_expired"), "spent");
  assert.equal(parseJoinLink("", ""), null);
  assert.equal(parseJoinLink("?token_hash=abc&type=recovery", ""), null);
  assert.equal(parseJoinLink("", "#access_token=a"), null);
});
