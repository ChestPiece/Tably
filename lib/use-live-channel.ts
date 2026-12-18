"use client";
import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";

const BACKOFF = [1000, 2000, 5000, 10000];
const POLL_MS = 10000;

/**
 * One realtime channel that heals itself. Phones drop sockets in the background and on bad
 * WiFi; a dead channel used to stay dead until someone pulled to refresh.
 * - `bind` adds the `.on(...)` listeners to a fresh channel.
 * - The channel is rebuilt with backoff after CHANNEL_ERROR / TIMED_OUT / CLOSED.
 * - `resync` (the screen's full load) runs after every rejoin, when the tab comes back, when
 *   the network returns, and every 10 s while realtime is down (the poll stops once healthy).
 * - `syncOnJoin`: also resync on the first join (screens that load only once live), with a 3 s
 *   fallback so a refused socket still shows data.
 * Returns false only after the channel failed (for the online dot).
 */
export function useLiveChannel(
  sb: SupabaseClient,
  name: string | null, // null = off
  bind: (ch: RealtimeChannel) => RealtimeChannel,
  resync: () => void,
  syncOnJoin = false,
): boolean {
  // Starts true: the dot only turns offline after a real failure, not during the first connect.
  const [healthy, setHealthy] = useState(true);
  // Latest callbacks without re-running the effect (they close over fresh state).
  const bindRef = useRef(bind);
  const resyncRef = useRef(resync);
  useEffect(() => {
    bindRef.current = bind;
    resyncRef.current = resync;
  });

  useEffect(() => {
    if (!name) return;
    let ch: RealtimeChannel | null = null;
    let joined = false;
    let ok = false;
    let failed = false; // events were missed before the first join
    let tries = 0;
    let retry: number | undefined;
    let poll: number | undefined;
    let n = 0;
    const sync = () => resyncRef.current();
    const fallback = syncOnJoin ? window.setTimeout(sync, 3000) : undefined;

    const health = (next: boolean) => {
      ok = next;
      setHealthy(next);
      window.clearInterval(poll);
      if (!next) poll = window.setInterval(() => !document.hidden && sync(), POLL_MS);
    };

    const connect = () => {
      // A unique topic: supabase.channel() hands back an existing channel with the same name.
      const mine = bindRef.current(sb.channel(`${name}-${++n}`));
      ch = mine;
      mine.subscribe((s) => {
        if (ch !== mine) return; // an old channel closing after a rebuild
        if (s === "SUBSCRIBED") {
          tries = 0;
          health(true);
          window.clearTimeout(fallback);
          if (joined || syncOnJoin || failed) sync();
          joined = true;
          return;
        }
        failed = true;
        health(false);
        rebuild(BACKOFF[Math.min(tries++, BACKOFF.length - 1)]);
      });
    };

    const rebuild = (ms: number) => {
      if (retry !== undefined) return;
      retry = window.setTimeout(() => {
        retry = undefined;
        const old = ch;
        ch = null;
        if (old) void sb.removeChannel(old);
        connect();
      }, ms);
    };

    // Back from the background or the network returned: catch up now, and reconnect at once if dead.
    const wake = () => {
      if (document.hidden) return;
      sync();
      if (!ok) {
        window.clearTimeout(retry);
        retry = undefined;
        tries = 0;
        if (!sb.realtime.isConnected()) sb.realtime.connect();
        rebuild(0);
      }
    };

    poll = window.setInterval(() => !document.hidden && !ok && sync(), POLL_MS);
    connect();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      const old = ch;
      ch = null;
      if (old) void sb.removeChannel(old);
      window.clearTimeout(retry);
      window.clearTimeout(fallback);
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [sb, name, syncOnJoin]);

  return healthy;
}
