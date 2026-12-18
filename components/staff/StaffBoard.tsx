"use client";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { staffClient } from "@/lib/supabase/browser";
import { tableLabel } from "@/lib/format";
import { errorText, tr, useLang } from "@/lib/i18n";
import { MENU_SELECT, ORDER_SELECT, type Category, type MenuItem, type Order, type Restaurant, type Reward, type ServiceRequest, type StaffRole, type Visit } from "@/lib/types";
import { Board } from "@/components/staff/Board";
import { CancelOrderDialog } from "@/components/staff/CancelOrderDialog";
import { RemoveItemDialog } from "@/components/staff/RemoveItemDialog";
import { MenuToggles } from "@/components/staff/MenuToggles";
import { STAFF_TABS, StaffBottomNav, StaffSidebar, StaffTopBar, type StaffTab } from "@/components/staff/StaffHeader";
import { StaffToday } from "@/components/staff/StaffToday";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { dayRange } from "@/lib/stats";
import { TablesView } from "@/components/staff/TablesView";
import { RewardList, type ApplyReward } from "@/components/staff/RewardList";
import { useVenue } from "@/lib/venue";
import { applyChange, worsened, type Change } from "@/lib/live";
import { useLiveChannel } from "@/lib/use-live-channel";

function useChime() {
  const ctx = useRef<AudioContext | null>(null);
  const play = useCallback((kind: "order" | "call" | "nudge") => {
    const a = ctx.current;
    if (!a) return;
    // A nudge (guest waited 15 s with no answer) is the call chime, longer and higher.
    const notes = kind === "order" ? [880, 1175] : kind === "call" ? [660, 660] : [784, 784, 988];
    notes.forEach((f, i) => {
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = "sine";
      o.frequency.value = f;
      o.connect(g);
      g.connect(a.destination);
      const t0 = a.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
      o.start(t0);
      o.stop(t0 + 0.4);
    });
  }, []);
  const unlock = useCallback(() => {
    ctx.current ??= new AudioContext();
    return ctx.current.resume();
  }, []);
  useEffect(() => () => void ctx.current?.close().catch(() => {}), []);
  return { play, unlock };
}

/** `embedded`: board columns only (owner Live board page), no staff header/tabs. */
export function StaffBoard({ restaurant: initial, role, embedded, sidebarOpen = true, clockedIn = false, me = "" }: { restaurant: Restaurant; role: StaffRole; embedded?: boolean; sidebarOpen?: boolean; clockedIn?: boolean; me?: string }) {
  const sb = useMemo(() => staffClient(), []);
  const rid = initial.id;
  const [restaurant, setRestaurant] = useState(initial);
  const { lang } = useLang();
  const { tz, money } = useVenue();
  // Tab lives in the URL (?tab=), so reloads and shared links land on the same screen.
  const params = useSearchParams();
  const path = usePathname();
  const tab = STAFF_TABS.find((x) => x === params.get("tab")) ?? "board";
  const setTab = (next: StaffTab) => {
    const q = new URLSearchParams(params);
    if (next === "board") q.delete("tab");
    else q.set("tab", next);
    // View state only: no server round trip (Next syncs useSearchParams).
    history.replaceState(null, "", q.size ? `${path}?${q}` : path);
  };
  const [loaded, setLoaded] = useState(false);
  // First load failed and nothing is on screen: say so instead of a false "All clear".
  const [failed, setFailed] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  // Rewards of guests at open visits. A failed fetch keeps the last list: it never blocks the bill.
  const loadRewards = useCallback(async () => {
    const { data } = await sb.rpc("open_rewards");
    if (data) setRewards(data as Reward[]);
  }, [sb]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [online, setOnline] = useState(false);
  // Shift mode = clocked in (wages for the owner's profit report). Survives reloads through the open shift row.
  const [shift, setShift] = useState(clockedIn);
  // Several taps can be in flight at once (two cards advanced back to back), so busy is a set.
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const queue = useRef(new Map<string, PromiseLike<{ error: unknown }>>());
  const [cancelling, setCancelling] = useState<Order | null>(null);
  const [removing, setRemoving] = useState<Order | null>(null);
  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  // Latest requests for the realtime handler (it compares an unhappy rating with the one on screen).
  const requestsRef = useRef(requests);
  useEffect(() => {
    requestsRef.current = requests;
  }, [requests]);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(() => Date.now());
  const { play, unlock } = useChime();
  const shiftRef = useRef(clockedIn);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);
  const nudged = useRef(new Set<string>());

  // Full loads only on connect, tab return and errors; every other change patches from the payload.
  const loadSeq = useRef(0);
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    const startedAt = new Date().toISOString();
    // Whole venue day: the board shows live tickets, the Today page counts the rest.
    const since = dayRange(new Date(), tz).start;
    // Open visits first: a table seated before midnight still owes its earlier orders.
    const v = await sb.from("visits").select("*").eq("restaurant_id", rid).is("closed_at", null).order("table_number");
    const open = (v.data ?? []).map((x) => x.id).join(",");
    loadRewards();
    const [o, r, m, c] = await Promise.all([
      sb.from("orders").select(ORDER_SELECT).eq("restaurant_id", rid).or(`status.in.(received,preparing,ready),created_at.gte.${since}${open ? `,visit_id.in.(${open})` : ""}`).order("created_at").order("position", { referencedTable: "order_lines" }),
      sb.from("service_requests").select("*").eq("restaurant_id", rid).is("resolved_at", null).order("created_at"),
      sb.from("menu_items").select(MENU_SELECT).eq("restaurant_id", rid).order("position"),
      sb.from("categories").select("*").eq("restaurant_id", rid).order("position"),
    ]);
    if (seq !== loadSeq.current) return; // a newer load is in flight; its answer wins
    setLoaded(true);
    const bad = !!(o.error || r.error || v.error);
    setFailed(bad);
    setOnline(!bad);
    if (bad) return;
    // Keep tickets that arrived live while this load was in flight.
    const got = o.data as Order[];
    const ids = new Set(got.map((x) => x.id));
    setOrders((prev) => [...got, ...prev.filter((x) => !ids.has(x.id) && x.created_at >= startedAt)]);
    setRequests(r.data as ServiceRequest[]);
    setVisits(v.data as Visit[]);
    setMenu((m.data ?? []) as MenuItem[]);
    setCategories((c.data ?? []) as Category[]);
  }, [sb, rid, tz, loadRewards]);

  const timers = useRef(new Set<number>());
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  };
  const markFresh = (id: string) => {
    setFresh((s) => new Set(s).add(id));
    later(() => setFresh((s) => { const n = new Set(s); n.delete(id); return n; }), 4000);
  };

  // One load per (re)join, made after the subscription is live so nothing falls in between.
  // The hook rebuilds a dead channel, reloads on tab return / network back, polls every 10 s
  // while realtime is down, and loads after 3 s if the socket never answers.
  const liveOk = useLiveChannel(
    sb,
    `board-${rid}`,
    (ch) => {
      const filter = `restaurant_id=eq.${rid}`;
      const refetchOrder = async (id: string) => {
        const { data } = await sb.from("orders").select(ORDER_SELECT).eq("id", id).order("position", { referencedTable: "order_lines" }).maybeSingle();
        if (data) setOrders((l) => applyChange(l, { eventType: "UPDATE", new: data as Order, old: {} }));
      };
      return ch
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders", filter }, async (p) => {
          const id = p.new.id as string;
          if (shiftRef.current) play("order");
          markFresh(id);
          setAnnounce(tr(langRef.current, "announceOrder").replace("{n}", String(p.new.table_number)));
          if (document.hidden) document.title = "● New order · Tably";
          // The payload has no lines; they commit with the order, so one row fetch gets them all.
          const { data } = await sb.from("orders").select(ORDER_SELECT).eq("id", id).order("position", { referencedTable: "order_lines" }).maybeSingle();
          if (data) setOrders((l) => applyChange(l, { eventType: "INSERT", new: data as Order, old: {} }));
          loadRewards(); // a guest who linked a phone at this table may hold a reward
        })
        // Only rows already on the board: an old order's update has no lines to show.
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter }, (p) =>
          setOrders((l) => {
            const prev = l.find((o) => o.id === p.new.id);
            if (!prev) return l;
            // A removed item lowers the total; lines are not in the payload, so fetch this one order.
            if (prev.total_fils !== p.new.total_fils) refetchOrder(p.new.id as string);
            return applyChange(l, p as unknown as Change<Order>);
          }),
        )
        .on("postgres_changes", { event: "*", schema: "public", table: "service_requests", filter }, (p) => {
          const r = p.new as ServiceRequest;
          if (p.eventType === "INSERT" || (p.eventType === "UPDATE" && worsened(requestsRef.current.find((x) => x.id === r.id), r))) {
            if (shiftRef.current) play("call");
            markFresh(r.id);
            setAnnounce(tr(langRef.current, "announceCall").replace("{n}", String(r.table_number)));
          } else if (r.nudged_at && !r.acknowledged_at && !r.resolved_at && !nudged.current.has(r.id)) {
            nudged.current.add(r.id);
            if (shiftRef.current) play("nudge");
            markFresh(r.id);
            setAnnounce(tr(langRef.current, "announceCall").replace("{n}", String(r.table_number)));
          }
          setRequests((l) => applyChange(l, p as unknown as Change<ServiceRequest>, (x) => !x.resolved_at));
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "visits", filter }, (p) =>
          setVisits((l) => applyChange(l, p as unknown as Change<Visit>, (x) => !x.closed_at).sort((a, b) => a.table_number - b.table_number)),
        )
        .on("postgres_changes", { event: "*", schema: "public", table: "menu_items", filter }, (p) =>
          // A new dish needs its options: refetch. Toggles and edits patch in place.
          p.eventType === "INSERT" ? load() : setMenu((l) => applyChange(l, p as unknown as Change<MenuItem>)),
        )
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "restaurants", filter: `id=eq.${rid}` }, (p) =>
          setRestaurant((r) => ({ ...r, ...(p.new as Partial<Restaurant>) })),
        );
    },
    load,
    true,
  );
  const connected = online && liveOk;

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 20000);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      document.title = "Tably · Kitchen";
      if (shiftRef.current) navigator.wakeLock?.request("screen").then((w) => (wake.current = w)).catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    const pending = timers.current;
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
      pending.forEach(window.clearTimeout);
      pending.clear();
      wake.current?.release().catch(() => {});
      wake.current = null;
    };
  }, []);

  // Already clocked in on load: audio needs a user gesture, so unlock on the first tap anywhere.
  useEffect(() => {
    if (!clockedIn) return;
    const once = () => unlock();
    window.addEventListener("pointerdown", once, { once: true });
    return () => window.removeEventListener("pointerdown", once);
  }, [clockedIn, unlock]);

  async function toggleShift() {
    const { error: e } = await sb.rpc(shift ? "clock_out" : "clock_in");
    if (e) return void toast.error(errorText(lang, e));
    if (shift) {
      shiftRef.current = false;
      setShift(false);
      await wake.current?.release().catch(() => {});
      return;
    }
    await unlock();
    shiftRef.current = true;
    setShift(true);
    play("order");
    wake.current = (await navigator.wakeLock?.request("screen").catch(() => null)) ?? null;
  }

  /** `optimistic` paints the expected result at once; a refusal reloads, which rolls it back. */
  // An optimistic card frees after 400 ms (a double-tap guard), not after the server answers: on a slow
  // network the next tap goes in a per-card queue, so it sends the status the first tap left.
  async function run(id: string, fn: () => PromiseLike<{ error: unknown }>, optimistic?: () => void) {
    setBusy((s) => new Set(s).add(id));
    const free = () => setBusy((s) => {
      const n = new Set(s);
      n.delete(id);
      return n;
    });
    // With nothing painted ahead (payment, calls), the button stays busy until the server answers.
    if (optimistic) later(free, 400);
    optimistic?.();
    const p = (queue.current.get(id) ?? Promise.resolve()).then(fn, fn);
    queue.current.set(id, p);
    const { error: e } = await p;
    if (queue.current.get(id) === p) queue.current.delete(id);
    if (!optimistic) free();
    // Success shows up through realtime; a refusal means our copy was stale, and with the
    // socket down nothing would echo the change, so both resync.
    if (e) toast.error(errorText(lang, e));
    if (e || !connected) load();
    return !e;
  }

  const applyReward: ApplyReward = async (r, d) => {
    const { data, error: e } = await sb.rpc("redeem_offer", { p_offer: r.offer_id, p_visit: r.visit_id, p_discount_fils: d });
    if (e) {
      loadRewards();
      throw e;
    }
    toast.success(tr(lang, "rewardApplied").replace("{a}", money(data as number)));
    await loadRewards();
  };

  const live = orders.filter((o) => ["received", "preparing", "ready"].includes(o.status));
  const recent = orders.filter((o) => ["served", "cancelled"].includes(o.status)).reverse().slice(0, 12);
  const soldOut = menu.filter((i) => !i.available).length;
  const dayStart = Date.parse(dayRange(new Date(now), tz).start);
  const today = orders.filter((o) => Date.parse(o.created_at) >= dayStart);
  const titles: Record<StaffTab, string> = { board: tr(lang, "tabBoard"), today: tr(lang, "today"), tables: tr(lang, "tabTables"), menu: tr(lang, "tabMenu") };

  const body = (
    <div className={cn("flex flex-col bg-background text-foreground", embedded ? "h-full" : "h-dvh max-lg:pb-[calc(3.5rem+env(safe-area-inset-bottom))]")}>
      {!embedded && <StaffTopBar title={titles[tab]} online={connected} shift={shift} onToggleShift={toggleShift} />}
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>

      {restaurant.ordering_paused && !embedded && <p className="shrink-0 border-b bg-muted px-5 py-3 text-sm">{tr(lang, "boardPaused")}</p>}

      {(embedded || tab === "board") && (
        <div className="flex min-h-0 flex-1 flex-col">
          <Board
            lang={lang}
            now={now}
            loaded={loaded}
            failed={failed}
            onRetry={load}
            orders={live}
            recent={recent}
            requests={requests}
            fresh={fresh}
            busy={busy}
            onAdvance={async (o) => {
              const to = o.status === "received" ? "preparing" : o.status === "preparing" ? "ready" : "served";
              const moved = () => setOrders((l) => applyChange(l, { eventType: "UPDATE", new: { id: o.id, status: to }, old: {} }));
              if (!(await run(o.id, () => sb.rpc("advance_order", { p_order: o.id, p_from: o.status }), moved))) return;
              // A mis-tap on a busy line is easy; offer one-step undo (server allows it for 2 minutes).
              toast(`${tableLabel(lang, o.table_number)} #${o.number} · ${tr(lang, to === "preparing" ? "colCooking" : to === "ready" ? "colReady" : "actServed")}`, {
                duration: 6000,
                action: { label: tr(lang, "undo"), onClick: () =>
                    run(o.id, () => sb.rpc("revert_order", { p_order: o.id, p_from: to }), () =>
                      setOrders((l) => applyChange(l, { eventType: "UPDATE", new: { id: o.id, status: o.status }, old: {} })),
                    ),
                },
              });
            }}
            onCancel={setCancelling}
            onRemove={setRemoving}
            onConfirm={(guest, ok) =>
              run(guest, () => sb.rpc(ok ? "confirm_guest" : "reject_guest", { p_guest: guest }), () => {
                const at = new Date().toISOString();
                setOrders((l) =>
                  l.map((o) =>
                    o.guest_id !== guest || o.confirmed_at || o.status === "cancelled"
                      ? o
                      : ok ? { ...o, confirmed_at: at } : { ...o, status: "cancelled", cancelled_at: at, cancel_reason: "Not at the table" },
                  ),
                );
              })
            }
            hasReward={(id) => rewards.some((x) => x.visit_id === id && !x.used)}
            rewardList={(id) => <RewardList rewards={rewards.filter((x) => x.visit_id === id)} onApply={applyReward} />}
            onCall={(r, act) =>
              run(r.id, () =>
                act === "ack"
                  ? sb.rpc("acknowledge_request", { p_request: r.id })
                  : act === "done"
                    ? sb.rpc("resolve_request", { p_request: r.id })
                    : sb.rpc("settle_bill", { p_visit: r.visit_id, p_method: act }),
              )
            }
          />
        </div>
      )}

      {!embedded && tab === "today" && (
        <div className="relative min-h-0 flex-1 overflow-y-auto">
          <StaffToday orders={today} />
        </div>
      )}

      {!embedded && tab === "tables" && (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <TablesView
            visits={visits}
            orders={orders}
            now={now}
            busy={busy}
            onPay={(v, m) => run(v.id, () => sb.rpc("record_payment", { p_visit: v.id, p_method: m }))}
            onClose={(v) => run(v.id, () => sb.rpc("close_visit", { p_visit: v.id }))}
            rewards={rewards}
            onApply={applyReward}
          />
        </div>
      )}

      {!embedded && tab === "menu" && (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <MenuToggles
            categories={categories}
            menu={menu}
            busy={busy}
            onToggle={(i) =>
              run(
                i.id,
                () => sb.rpc("set_item_available", { p_item: i.id, p_available: !i.available }),
                () => setMenu((l) => applyChange(l, { eventType: "UPDATE", new: { id: i.id, available: !i.available }, old: {} })),
              )
            }
          />
        </div>
      )}

      <RemoveItemDialog
        key={removing?.id}
        order={removing}
        menu={menu}
        lang={lang}
        onClose={() => setRemoving(null)}
        onConfirm={(lineId, qty, kind, reason) =>
          run(removing!.id, () => sb.rpc("void_line", { p_line: lineId, p_qty: qty, p_kind: kind, p_reason: reason })).then((ok) => {
            if (ok) setRemoving(null);
            return ok;
          })
        }
      />
      <CancelOrderDialog
        key={cancelling?.id}
        order={cancelling}
        lang={lang}
        onClose={() => setCancelling(null)}
        onConfirm={(o, reason) =>
          run(o.id, () => sb.rpc("cancel_order", { p_order: o.id, p_reason: reason })).then((ok) => {
            if (ok) setCancelling(null);
            return ok;
          })
        }
      />
    </div>
  );

  if (embedded) return body;
  return (
    <SidebarProvider defaultOpen={sidebarOpen} style={{ "--sidebar-width": "232px", "--sidebar": "var(--card)" } as React.CSSProperties}>
      <StaffSidebar
        venue={restaurant.name}
        tab={tab}
        onTab={setTab}
        counts={{ board: live.length, tables: visits.length, soldOut }}
        role={role}
        me={me}
      />
      <SidebarInset className="min-w-0">{body}</SidebarInset>
      <StaffBottomNav tab={tab} onTab={setTab} counts={{ board: live.length, tables: visits.length, soldOut }} role={role} />
    </SidebarProvider>
  );
}
