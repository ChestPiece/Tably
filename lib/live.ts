// Apply one Supabase realtime change to a local list instead of refetching everything.
// Payload rows carry the table's own columns only, so fields the list added (order_lines,
// item_options) survive an UPDATE by merging over the old row.
export type Change<T> = { eventType: "INSERT" | "UPDATE" | "DELETE"; new: Partial<T>; old: Partial<T> };

/** `keep` decides whether a row still belongs (e.g. unresolved requests, open visits). */
export function applyChange<T extends { id: string }>(list: T[], p: Change<T>, keep: (row: T) => boolean = () => true): T[] {
  const id = (p.eventType === "DELETE" ? p.old.id : p.new.id) as string | undefined;
  if (!id) return list;
  const i = list.findIndex((r) => r.id === id);
  if (p.eventType === "DELETE") return i < 0 ? list : list.filter((r) => r.id !== id);
  const row = { ...(i < 0 ? {} : list[i]), ...p.new } as T;
  if (!keep(row)) return i < 0 ? list : list.filter((r) => r.id !== id);
  if (i < 0) return [...list, row];
  const next = list.slice();
  next[i] = row;
  return next;
}

/** Call tray order: unhappy guests first (fix it before they leave), then oldest first. */
export function sortRequests<T extends { kind: string; created_at: string }>(r: T[]): T[] {
  return [...r].sort((a, b) => Number(b.kind === "unhappy") - Number(a.kind === "unhappy") || a.created_at.localeCompare(b.created_at));
}

/** True when an open unhappy alert got a lower rating: staff hear it again, even after "On my way". */
export function worsened(prev: { kind: string; rating: number | null } | undefined, next: { kind: string; rating: number | null }): boolean {
  return next.kind === "unhappy" && prev?.kind === "unhappy" && prev.rating != null && next.rating != null && next.rating < prev.rating;
}

/** What the guest sees: the newest waiter call and the newest bill request. Older ones never stack up, and an unhappy alert is for staff only. */
export function latestPerKind<T extends { kind: string; created_at: string }>(r: T[]): T[] {
  return ["waiter", "bill"].flatMap((k) => r.filter((x) => x.kind === k).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 1));
}
