"use client";
import { VenueLinks } from "./VenueLinks";
import { Gift, X } from "lucide-react";
import { ViewTransition, startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ensureGuestSession, guestClient } from "@/lib/supabase/guest";
import { errorText, useLang } from "@/lib/i18n";
import { themeOf, themeTokens } from "@/lib/themes";
import { MENU_SELECT, ORDER_SELECT, type Category, type MenuItem, type Order, type Restaurant, type ServiceRequest, type Visit } from "@/lib/types";
import { Welcome, ClosedVisit } from "./Welcome";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { autoSendOk, loadSnapshot, loadUsual, savePhone, saveSnapshot, saveUsual, toUsual, usualCart } from "@/lib/memory";
import Loading from "@/app/t/[slug]/loading";
import { MenuView } from "./MenuView";
import { TableView } from "./TableView";
import { WifiCard } from "./WifiCard";
import { ItemSheet } from "./ItemSheet";
import { CartSheet } from "./CartSheet";
import { GuestHeader, CartBar } from "./Chrome";
import { useVenue } from "@/lib/venue";
import { applyChange, type Change } from "@/lib/live";
import { useLiveChannel } from "@/lib/use-live-channel";
import { toast } from "sonner";
import { NO_SIGNALS, isSimple, lineKey, pickNudge, reconcileCart, unitPrice, type CartLine, type Signals, type Via } from "@/lib/menu";
import { Button } from "@/components/ui/button";

export type { CartLine };
export type Me = { guest_id: string; seq: number; display_name: string | null };
type Phase = "boot" | "welcome" | "in" | "closed";
type Closed = { paid_method: "cash" | "card" | null; last_visit: string | null; rating: number | null };
const NOT_CLOSED: Closed = { paid_method: null, last_visit: null, rating: null };
type Pending = { requestId: string; lines: CartLine[]; note: string; visit: string | null; at: number };

const store = {
  get<T>(k: string, fallback: T): T {
    try {
      const v = localStorage.getItem(k);
      return v ? (JSON.parse(v) as T) : fallback;
    } catch {
      return fallback;
    }
  },
  set(k: string, v: unknown) {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  },
};

export function GuestApp(props: {
  slug: string;
  tableNumber: number;
  pinRequired: boolean;
  restaurant: Restaurant;
  categories: Category[];
  initialMenu: MenuItem[];
}) {
  const { slug, tableNumber } = props;
  const { lang, t } = useLang();
  const { money } = useVenue();
  const sb = guestClient();

  const [phase, setPhase] = useState<Phase>("boot");
  const [ended, setEnded] = useState(false);
  const [reward, setReward] = useState(false); // link_guest says an unused reward waits; never which one
  const [closed, setClosed] = useState<Closed>(NOT_CLOSED);
  const [me, setMe] = useState<Me | null>(null);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [menu, setMenu] = useState(props.initialMenu);
  const [restaurant, setRestaurant] = useState(props.restaurant);
  const [view, setView] = useState<"menu" | "table">("menu");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [openItem, setOpenItem] = useState<{ item: MenuItem; via?: Via } | null>(null);
  const [signals, setSignals] = useState<Signals>(NO_SIGNALS);
  const [pairings, setPairings] = useState<Map<string, string[]>>(new Map());
  // One "goes well with" per dish per page load: a nudge, never a nag.
  const nudged = useRef(new Set<string>());
  const [cartOpen, setCartOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // Waiter / bill taps have their own busy flag: they must not freeze the cart, nor the cart them.
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(true);
  const [queued, setQueued] = useState(false); // a placed order is waiting for the network
  const visitId = useRef<string | null>(null);

  // Ranking from real orders plus the owner's pairings. Failure just means no nudges.
  useEffect(() => {
    sb.rpc("menu_signals", { p_restaurant: restaurant.id }).then(({ data }) => data && setSignals(data as Signals));
    sb.from("item_pairings").select("item_id, pairs_with_id").eq("restaurant_id", restaurant.id).then(({ data }) => {
      const m = new Map<string, string[]>();
      for (const p of data ?? []) m.set(p.item_id, [...(m.get(p.item_id) ?? []), p.pairs_with_id]);
      setPairings(m);
    });
  }, [sb, restaurant.id]);

  // Restore device-local cart + uncertain submission.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage (SSR has no storage)
    setCart(store.get<CartLine[]>(`cb-cart-${slug}`, []));
    const p = store.get<Pending | null>(`cb-pending-${slug}`, null);
    setPending(p);
    setQueued(!!p); // an order left unsent (closed tab, lost signal) sends itself; same request id, no duplicate
  }, [slug]);
  useEffect(() => {
    if (phase !== "boot") store.set(`cb-cart-${slug}`, cart);
  }, [cart, slug, phase]);

  // Full reloads overlap (wake, rejoin, poll); only the newest one may paint.
  const loadSeq = useRef(0);
  const loadVisit = useCallback(
    async (id: string) => {
      const seq = ++loadSeq.current;
      const [v, o, r] = await Promise.all([
        sb.from("visits").select("*").eq("id", id).maybeSingle(),
        sb.from("orders").select(ORDER_SELECT).eq("visit_id", id).order("created_at").order("position", { referencedTable: "order_lines" }),
        // Open requests, plus ones just resolved so the guest sees "Done" for a moment.
        sb.from("service_requests").select("*").eq("visit_id", id).or(`resolved_at.is.null,resolved_at.gt.${new Date(Date.now() - 10000).toISOString()}`),
      ]);
      if (seq !== loadSeq.current) return;
      if (v.error || o.error) {
        setOnline(false);
        return;
      }
      setOnline(true);
      if (!v.data) {
        // Without a session every visit looks gone. A failed token refresh is a network problem, not a closed tab.
        const { data: a, error: ae } = await sb.auth.getSession();
        if (!a.session) return isAuthRetryableFetchError(ae) ? setOnline(false) : setPhase("welcome");
        // RLS hides closed visits from guests; guest_session says whether (and how) it was paid.
        visitId.current = null;
        setPhase("closed");
        const { data: s } = await sb.rpc("guest_session", { p_slug: slug });
        setClosed({ ...NOT_CLOSED, ...s });
        return;
      }
      setVisit(v.data as Visit);
      setOrders((o.data ?? []) as Order[]);
      setRequests((r.data ?? []) as ServiceRequest[]);
    },
    [sb, slug],
  );

  const enter = useCallback(
    async (session: { visit_id: string; guest_id: string; seq: number; display_name: string | null }) => {
      visitId.current = session.visit_id;
      // An unsent order belongs to the visit it was made in. Never carry it into a later one.
      const unsent = store.get<Pending | null>(`cb-pending-${slug}`, null);
      if (unsent && unsent.visit !== session.visit_id) {
        store.set(`cb-pending-${slug}`, null);
        setPending(null);
        setQueued(false);
      }
      setMe({ guest_id: session.guest_id, seq: session.seq, display_name: session.display_name });
      await loadVisit(session.visit_id);
      setPhase((p) => (p === "closed" ? p : "in"));
    },
    [loadVisit, slug],
  );

  // Boot: reuse an existing anonymous session if this phone already joined.
  // A saved snapshot of this table paints the last screen at once; the server check runs behind it.
  useEffect(() => {
    const snap = loadSnapshot(slug);
    if (snap) {
      visitId.current = snap.visitId;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage (SSR has no storage)
      setMe(snap.me);
      setVisit(snap.visit);
      setOrders(snap.orders);
      setRequests(snap.requests);
      setView(snap.view);
      setPhase("in");
    }
    (async () => {
      const { data, error: se } = await sb.auth.getSession();
      if (!data.session) {
        // Expired token on a weak network: keep the saved screen, the live hook retries.
        if (snap && isAuthRetryableFetchError(se)) return setOnline(false);
        return setPhase("welcome");
      }
      const { data: s, error: e } = await sb.rpc("guest_session", { p_slug: slug });
      if (e) {
        // Slow or no network with a saved screen: keep it; the live hook retries every 10 s.
        if (snap) return setOnline(false);
        setError(errorText(lang, e));
        return setPhase("welcome");
      }
      if (s?.visit_id) await enter(s);
      else if (s?.paid_method) {
        setClosed({ ...NOT_CLOSED, ...s });
        setPhase("closed");
      } else {
        setEnded(!!s?.ended);
        setPhase("welcome");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the snapshot current (debounced). Leaving the visit clears it.
  useEffect(() => {
    if (phase === "boot") return;
    const timer = window.setTimeout(
      () => saveSnapshot(slug, phase === "in" && visitId.current ? { visitId: visitId.current, me, visit, orders, requests, view } : null),
      500,
    );
    return () => window.clearTimeout(timer);
  }, [phase, me, visit, orders, requests, view, slug]);

  // Live updates for this visit + menu availability + pause switch. The hook rebuilds a dead
  // channel and reloads the visit after a drop, on tab return and every 10 s while offline.
  const liveId = phase === "in" ? visit?.id ?? null : null;
  const liveOk = useLiveChannel(
    sb,
    liveId && `visit-${liveId}`,
    (ch) => {
      const id = liveId!;
      // Payload rows have no lines; they commit with the order, so one row fetch gets them.
      // Fetches can land out of order on a slow network: once the row is on screen, a `full=false`
      // fetch adds only its lines; status and totals stay with the (ordered) realtime payloads.
      // ponytail: a full fetch can still land after a newer payload; the reconnect/focus resync heals it.
      const fetchOrder = async (orderId: string, full: boolean) => {
        const { data } = await sb.from("orders").select(ORDER_SELECT).eq("id", orderId).order("position", { referencedTable: "order_lines" }).maybeSingle();
        if (data)
          setOrders((l) => {
            const o = data as Order;
            const prev = l.find((x) => x.id === o.id);
            return applyChange(l, { eventType: "UPDATE", new: prev && !full ? { id: o.id, order_lines: o.order_lines } : o, old: {} });
          });
      };
      return ch
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders", filter: `visit_id=eq.${id}` }, (p) => void fetchOrder(p.new.id as string, false))
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `visit_id=eq.${id}` }, (p) =>
          setOrders((l) => {
            const prev = l.find((o) => o.id === p.new.id);
            // Not on screen yet (its INSERT fetch is still in flight on a slow network): a payload row
            // has no order_lines and would crash the tracker, so fetch the whole order instead.
            // Staff removed an item: the total moved and lines are not in the payload, so fetch too.
            if (!prev || prev.total_fils !== p.new.total_fils) void fetchOrder(p.new.id as string, !prev);
            return prev ? applyChange(l, p as unknown as Change<Order>) : l;
          }),
        )
        .on("postgres_changes", { event: "*", schema: "public", table: "service_requests", filter: `visit_id=eq.${id}` }, (p) =>
          setRequests((l) => applyChange(l, p as unknown as Change<ServiceRequest>)),
        )
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "visits", filter: `id=eq.${id}` }, (p) =>
          setVisit((v) => (v ? { ...v, ...(p.new as Partial<Visit>) } : v)),
        )
        // New dishes need their options and show on the next visit; edits, sell-outs and removals apply now.
        .on("postgres_changes", { event: "*", schema: "public", table: "menu_items", filter: `restaurant_id=eq.${restaurant.id}` }, (p) =>
          p.eventType !== "INSERT" && setMenu((m) => (p.eventType === "DELETE" || m.some((i) => i.id === p.new.id) ? applyChange(m, p as unknown as Change<MenuItem>) : m)),
        )
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "restaurants", filter: `id=eq.${restaurant.id}` }, (p) =>
          setRestaurant((r) => ({ ...r, ...(p.new as Partial<Restaurant>) })),
        );
    },
    () => liveId && loadVisit(liveId),
  );

  // A closed visit stops matching RLS, so realtime can't tell us. Poll as a fallback,
  // faster while the bill is asked for so "Paid, thank you" shows soon after staff settle it.
  // One cheap RPC per tick, none while the phone is locked; the full reload runs only once the visit has ended.
  useEffect(() => {
    if (!liveId) return;
    const poll = window.setInterval(async () => {
      if (document.hidden) return;
      const { data: s } = await sb.rpc("guest_session", { p_slug: slug });
      if (s && s.visit_id !== liveId) loadVisit(liveId);
    }, visit?.bill_requested_at ? 5000 : 60000);
    return () => window.clearInterval(poll);
  }, [liveId, visit?.bill_requested_at, sb, loadVisit, slug]);

  async function join(name: string, pin: string, phone: string | null) {
    setBusy(true);
    setError("");
    try {
      await ensureGuestSession();
      const { data, error: e } = await sb.rpc("join_table", { p_slug: slug, p_name: name, p_pin: pin || null });
      if (e) throw e;
      if (data?.error) throw { message: data.error }; // BAD_PIN / PIN_LOCKED return, not raise, so the miss count sticks
      try {
        localStorage.setItem("cb-name", name);
      } catch {}
      // The phone is optional. A failed link never blocks ordering.
      if (phone) {
        const { data: ld, error: le } = await sb.rpc("link_guest", { p_visit: data.visit_id, p_phone: phone, p_name: name || null });
        if (le) toast.error(t("phoneFailed"));
        else {
          savePhone(phone);
          setReward(!!ld?.has_reward);
        }
      }
      setEnded(false);
      setPhase("boot");
      await enter(data);
    } catch (e) {
      setError(errorText(lang, e));
    } finally {
      setBusy(false);
    }
  }

  function addToCart(item: MenuItem, optionId: string | null, addonIds: string[], quantity: number, via?: Via) {
    const unit = unitPrice(item, optionId, addonIds);
    const key = lineKey(item.id, optionId, addonIds);
    setCart((c) => {
      const hit = c.find((l) => l.key === key);
      if (hit) return c.map((l) => (l.key === key ? { ...l, quantity: Math.min(20, l.quantity + quantity) } : l));
      return [...c, { key, itemId: item.id, optionId, addonIds, quantity, unit, ...(via ? { via } : {}) }];
    });
    setOpenItem(null);
    if (via !== "pairing") offerPairing(item);
  }

  function offerPairing(item: MenuItem) {
    if (nudged.current.has(item.id)) return;
    const next = pickNudge([item.id], new Set([...cart.map((l) => l.itemId), item.id]), pairings, signals, menu);
    if (!next) return;
    nudged.current.add(item.id);
    addSuggested(next, true);
  }

  // Simple dishes go straight in; dishes with choices open their sheet, which carries the "via".
  function addSuggested(next: MenuItem, asToast = false) {
    const go = () => (isSimple(next) ? addToCart(next, null, [], 1, "pairing") : setOpenItem({ item: next, via: "pairing" }));
    if (!asToast) return go();
    toast(t("goesWell"), {
      id: "pairing",
      description: next.name,
      action: { label: `${t("add")} · ${money(next.price_fils)}`, onClick: go },
    });
  }

  // Simple items: the menu row stepper edits their single cart line.
  function setItemQty(item: MenuItem, quantity: number) {
    const key = lineKey(item.id, null, []);
    setCart((c) => (quantity <= 0 ? c.filter((l) => l.key !== key) : c.map((l) => (l.key === key ? { ...l, quantity: Math.min(20, quantity) } : l))));
  }

  async function placeOrder() {
    if (busy || !cart.length) return;
    setBusy(true);
    setError("");
    const attempt: Pending = pending ?? { requestId: crypto.randomUUID(), lines: cart, note, visit: visitId.current, at: Date.now() };
    setPending(attempt);
    store.set(`cb-pending-${slug}`, attempt);
    setQueued(false);
    try {
      const { error: e } = await sb.rpc("place_order", {
        p_request_id: attempt.requestId,
        p_lines: attempt.lines.map((l) => ({
          item_id: l.itemId, option_id: l.optionId, addon_ids: l.addonIds ?? [], via: l.via ?? null, quantity: l.quantity, expected_price: l.unit,
        })),
        p_note: attempt.note || null,
        p_visit: visitId.current,
      });
      if (e) throw e;
      setPending(null);
      store.set(`cb-pending-${slug}`, null);
      saveUsual(restaurant.slug, toUsual(attempt.lines));
      setCart([]);
      setNote("");
      setCartOpen(false);
      startTransition(() => setView("table"));
      if (visitId.current) await loadVisit(visitId.current);
    } catch (e) {
      const code = (e as { message?: string }).message ?? "";
      const serverRejected = /^[A-Z_]+$/.test(code);
      // Network failures keep the same request id so a retry can't duplicate the order.
      if (serverRejected) {
        setPending(null);
        store.set(`cb-pending-${slug}`, null);
      }
      if (code === "VISIT_CLOSED") setPhase("closed");
      if (code === "PRICE_CHANGED" || code === "UNAVAILABLE") await refreshCart();
      // No signal: the order waits on this phone and sends itself (same request id) once back online.
      const offline = !serverRejected && (!navigator.onLine || /fetch|network|Load failed/i.test(code));
      setQueued(offline);
      setError(offline ? t("orderQueued") : errorText(lang, e));
    } finally {
      setBusy(false);
    }
  }

  // Auto-send a queued order: when the network returns, and every 10 s while it waits.
  // Only a fresh order from this visit goes by itself; an older one waits for the guest to press send.
  function autoSend() {
    if (!pending) return;
    if (autoSendOk(pending, visitId.current)) placeOrder();
    else setQueued(false);
  }
  const sendRef = useRef(autoSend);
  useEffect(() => {
    sendRef.current = autoSend;
  });
  useEffect(() => {
    if (!queued || phase !== "in") return;
    const go = () => navigator.onLine && sendRef.current();
    const timer = window.setInterval(go, 10000);
    window.addEventListener("online", go);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", go);
    };
  }, [queued, phase]);

  // The server refused the cart's prices: reload the menu, re-price lines, drop what is gone.
  async function refreshCart() {
    const { data } = await sb
      .from("menu_items")
      .select(MENU_SELECT)
      .eq("restaurant_id", restaurant.id)
      .order("position")
      .order("position", { referencedTable: "item_options" })
      .order("position", { referencedTable: "item_addons" });
    if (!data) return;
    const fresh = data as MenuItem[];
    setMenu(fresh);
    setCart((c) => reconcileCart(c, fresh));
  }

  async function request(kind: "waiter" | "bill", method?: "cash" | "card") {
    if (asking) return;
    setAsking(true);
    setError("");
    const p_visit = visitId.current;
    const { error: e } = kind === "waiter" ? await sb.rpc("call_waiter", { p_visit }) : await sb.rpc("request_bill", { p_method: method ?? null, p_visit });
    setAsking(false);
    if (e) {
      if (e.message === "VISIT_CLOSED") setPhase("closed");
      return setError(errorText(lang, e));
    }
    if (visitId.current) loadVisit(visitId.current);
  }

  // The 15 s ring ran out with no answer: the board chimes again. Quiet on failure (the card already says "nudged").
  const nudge = useCallback(
    async (id: string) => {
      await sb.rpc("nudge_request", { p_request: id });
      if (visitId.current) loadVisit(visitId.current);
    },
    [sb, loadVisit],
  );

  const cartCount = cart.reduce((n, l) => n + l.quantity, 0);
  const cartTotal = cart.reduce((n, l) => n + l.unit * l.quantity, 0);
  const locked = !!pending;
  // Recognition over recall: last time's order, re-priced against today's menu. Only before anything is ordered.
  const usual = useMemo(() => (phase === "in" ? usualCart(loadUsual(restaurant.slug), menu) : []), [phase, menu, restaurant.slug]);
  const showUsual = usual.length > 0 && !cart.length && !orders.length && !restaurant.ordering_paused && !locked;

  const tokens = useMemo(() => themeTokens(restaurant.theme, restaurant.accent), [restaurant.theme, restaurant.accent]);
  const scheme = themeOf(restaurant.theme).dark ? "dark" : "light";
  // Portalled sheets, drawers and toasts render in <body>, outside the root below: put the theme on <html> too.
  useEffect(() => {
    const st = document.documentElement.style;
    for (const [k, v] of Object.entries(tokens)) st.setProperty(k, v);
    st.colorScheme = scheme;
    return () => {
      Object.keys(tokens).forEach((k) => st.removeProperty(k));
      st.colorScheme = "";
    };
  }, [tokens, scheme]);
  // Inline on the root as well, so the first server paint already wears the brand (no indigo flash).
  const branded = (node: React.ReactNode) => <div className="contents" style={tokens as React.CSSProperties}>{node}</div>;

  if (phase === "boot") {
    return branded(<Loading />);
  }
  if (phase === "welcome") {
    return branded(
      <Welcome
        restaurant={restaurant}
        tableNumber={tableNumber}
        pinRequired={props.pinRequired}
        ended={ended}
        busy={busy}
        error={error}
        onJoin={join}
      />
    );
  }
  if (phase === "closed") {
    return branded(
      <ClosedVisit
        restaurant={restaurant}
        paidMethod={closed.paid_method}
        rating={closed.last_visit ? closed.rating ?? 0 : null}
        onRate={async (rating, note) => {
          const { error: e } = await sb.rpc("leave_feedback", { p_visit: closed.last_visit, p_rating: rating, p_note: note });
          if (e) toast.error(t("rateFailed"));
          return !e;
        }}
        onNew={() => {
          setCart([]);
          setPending(null);
          setQueued(false);
          store.set(`cb-pending-${slug}`, null);
          setOrders([]);
          setVisit(null);
          setEnded(false);
          setPhase("welcome");
        }}
      />
    );
  }

  return branded(
    <main className="mx-auto flex min-h-dvh max-w-[560px] flex-col bg-background">
      <GuestHeader
        restaurant={restaurant}
        tableNumber={tableNumber}
        online={online && liveOk}
        view={view}
        hasOrders={orders.length > 0}
        onView={(v) => {
          startTransition(() => setView(v));
          window.scrollTo({ top: 0 });
        }}
      />
      {error && (
        <p role="alert" className="mx-5 mt-3 rounded-md bg-danger-bg px-4 py-3 text-sm text-destructive" onClick={() => setError("")}>
          {error}
        </p>
      )}
      {restaurant.ordering_paused && <p className="mx-5 mt-3 rounded-md bg-muted px-4 py-3 text-sm">{t("paused")}</p>}

      {/* Menu <-> table crossfade (view transitions run only inside startTransition; other browsers swap instantly). */}
      <ViewTransition key={view}>
      {view === "menu" ? (
        <div className="flex-1">
          {reward && (
            <p role="status" className="mx-5 mt-3 flex items-center gap-3 rounded-xl border bg-card px-4 py-3 text-body">
              <Gift aria-hidden className="size-5 shrink-0" />
              <span className="flex-1">{t("rewardWaiting")}</span>
              <button type="button" className="-me-2 grid size-12 place-items-center rounded-md" aria-label={t("close")} onClick={() => setReward(false)}>
                <X aria-hidden className="size-5" />
              </button>
            </p>
          )}
          <MenuView
            categories={props.categories}
            menu={menu}
            disabled={restaurant.ordering_paused || locked}
            inCart={(id) => cart.reduce((n, l) => (l.itemId === id ? n + l.quantity : n), 0)}
            signals={signals}
            onOpen={(item, via) => setOpenItem({ item, via })}
            onQuickAdd={(i, via) => addToCart(i, null, [], 1, via)}
            onSetQty={setItemQty}
            top={
              showUsual && (
                <section aria-labelledby="usual-h" className="mx-5 mt-6 rounded-xl border bg-card p-4">
                  <h2 id="usual-h" className="text-body font-medium">{t("yourUsual")}</h2>
                  <p className="mt-1 text-sm text-text-2">
                    {usual
                      .map((l) => {
                        const i = menu.find((m) => m.id === l.itemId)!; // usualCart keeps only dishes on the menu
                        return `${l.quantity > 1 ? `${l.quantity}× ` : ""}${i.name}`;
                      })
                      .join(" · ")}
                  </p>
                  <Button
                    className="mt-3 w-full"
                    onClick={() => {
                      setCart(usual);
                      setCartOpen(true);
                    }}
                  >
                    {t("orderUsual")} · <span>{money(usual.reduce((n, l) => n + l.unit * l.quantity, 0))}</span>
                  </Button>
                </section>
              )
            }
          />
        </div>
      ) : (
        <TableView
          me={me}
          visit={visit}
          orders={orders}
          menu={menu}
          requests={requests}
          serviceMode={restaurant.service_mode}
          busy={asking}
          onRequest={request}
          onNudge={nudge}
          onOrderMore={() => {
            startTransition(() => setView("menu"));
            window.scrollTo({ top: 0 });
          }}
          onRate={async (rating, note) => {
            const { error: e } = await sb.rpc("leave_feedback", { p_visit: visitId.current, p_rating: rating, p_note: note });
            if (e) toast.error(t("rateFailed"));
            return !e;
          }}
          onRemoveLine={async (lineId) => {
            setAsking(true);
            const { error: e } = await sb.rpc("remove_line", { p_line: lineId, p_qty: 1, p_visit: visitId.current });
            setAsking(false);
            if (e) toast.error(errorText(lang, e));
            if (visitId.current) loadVisit(visitId.current);
          }}
        />
      )}
      </ViewTransition>
      {view === "table" && <WifiCard sb={sb} visitId={visit?.id ?? null} />}
      {view === "table" && <VenueLinks restaurant={restaurant} className="mb-[max(20px,env(safe-area-inset-bottom))] px-4" />}

      {view === "menu" && <CartBar count={cartCount} total={cartTotal} onOpen={() => { toast.dismiss("pairing"); setCartOpen(true); }} />}

      {openItem && (
        <ItemSheet
          key={openItem.item.id}
          item={openItem.item}
          disabled={restaurant.ordering_paused || locked}
          onClose={() => setOpenItem(null)}
          onAdd={(item, optionId, addonIds, qty) => addToCart(item, optionId, addonIds, qty, openItem.via)}
        />
      )}
      {cartOpen && (
        <CartSheet
          cart={pending?.lines ?? cart}
          setCart={setCart}
          menu={menu}
          suggestion={pending || locked ? null : pickNudge(cart.map((l) => l.itemId), new Set(cart.map((l) => l.itemId)), pairings, signals, menu)}
          onSuggest={(i) => {
            if (!isSimple(i)) setCartOpen(false);
            addSuggested(i);
          }}
          note={pending?.note ?? note}
          setNote={setNote}
          total={(pending?.lines ?? cart).reduce((n, l) => n + l.unit * l.quantity, 0)}
          busy={busy}
          locked={locked}
          paused={restaurant.ordering_paused}
          error={error}
          onSend={placeOrder}
          onClose={() => setCartOpen(false)}
        />
      )}
    </main>
  );
}
