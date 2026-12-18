"use client";
import { VenueLinks } from "./VenueLinks";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { errorText, useLang } from "@/lib/i18n";
import type { Restaurant } from "@/lib/types";
import { BrandMark, VenueMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { forgetMe, loadPhone } from "@/lib/memory";
import { PHONE_COUNTRY, normalizePhone, showsPrefix } from "@/lib/phone";

export function Welcome({
  restaurant,
  tableNumber,
  pinRequired,
  ended,
  busy,
  error,
  onJoin,
}: {
  restaurant: Restaurant;
  tableNumber: number;
  pinRequired: boolean;
  ended: boolean;
  busy: boolean;
  error: string;
  onJoin: (name: string, pin: string, phone: string | null) => void;
}) {
  const { lang, t } = useLang();
  // Mounted only after the client boot phase, so localStorage is safe here.
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem("cb-name") ?? "";
    } catch {
      return "";
    }
  });
  const [known, setKnown] = useState(name);
  const [pin, setPin] = useState("");
  // Saved on this phone at the last visit, so a regular just taps Start.
  const [phone, setPhone] = useState(loadPhone);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const cleanPhone = phone.trim() ? normalizePhone(phone) : null;
  // Empty phone is fine. A typed one must be valid, or cleared.
  const phoneProblem = phone.trim() && !cleanPhone ? t("phoneInvalid") : "";
  const pinError = pinRequired && (error === errorText(lang, { message: "BAD_PIN" }) || error === errorText(lang, { message: "PIN_LOCKED" }));
  const venue = restaurant.name;

  const tagline = restaurant.tagline;
  const note = restaurant.welcome_note;

  return (
    // One venue card in the owner's colour (a printed menu cover), then the form. Phone: form in the thumb zone; wider: two columns.
    // Lays out by container width (not viewport), so the owner's phone preview gets the phone layout.
    <div className="@container">
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 pt-3 short:pt-2 pb-[max(20px,env(safe-area-inset-bottom))] @[40rem]:justify-center short:grid short:max-w-[880px] short:grid-cols-2 short:items-start short:gap-x-6 @[48rem]:grid @[48rem]:max-w-[920px] @[48rem]:grid-cols-2 @[48rem]:content-center @[48rem]:items-start @[48rem]:gap-x-12">
      {restaurant.cover_url && (
        // The owner's photo sits behind the card's top edge, like a menu cover over a table.
        <div className="relative mt-3 aspect-[16/9] w-full overflow-hidden rounded-2xl compact:hidden @[48rem]:col-start-1">
          <Image src={restaurant.cover_url} alt="" fill priority sizes="(min-width: 440px) 400px, 100vw" className="object-cover" />
        </div>
      )}
      <section className={`${restaurant.cover_url ? "relative mx-3 -mt-12 compact:mx-0 compact:mt-3" : "mt-3"} rounded-2xl bg-brand @[48rem]:col-start-1 px-6 pt-6 pb-5 compact:px-5 compact:pt-4 compact:pb-4 text-on-brand shadow-float`}>
        <div className="flex items-center gap-4">
          <VenueMark name={venue} logo={restaurant.logo_url} className="size-[72px] [@media(max-height:600px)]:size-12 rounded-xl bg-brand-field text-title-2 text-on-brand ring-1 ring-brand-rule" />
          <div className="min-w-0">
            <h1 className="font-display text-title-2 leading-[1.1] heading [overflow-wrap:anywhere] max-[360px]:text-title-3">{venue}</h1>
            {tagline && <p className="mt-1 text-body opacity-85">{tagline}</p>}
          </div>
        </div>
        {note && <p className="mt-4 compact:mt-2 compact:line-clamp-2 text-body leading-normal opacity-85">{note}</p>}
        <p className="mt-6 compact:mt-3 flex items-baseline-last gap-2 border-t border-brand-rule pt-3 [--border:var(--brand-rule)]">
          <span className="text-body opacity-85">{t("welcomeKicker")}</span>
          <span aria-hidden className="leader" />
          <span className="font-display text-title-3 leading-none font-semibold whitespace-nowrap tabular-nums">
            {t("table")} {tableNumber}
          </span>
        </p>
      </section>

      <form
        noValidate
        className="grid gap-3 compact:gap-2 pt-8 compact:pt-3 @max-[40rem]:mt-auto @[40rem]:mt-2 short:mt-3 short:pt-0 @[48rem]:col-start-2 @[48rem]:row-start-1 @[48rem]:row-span-4 @[48rem]:mt-3 @[48rem]:pt-0"
        onSubmit={(e) => {
          e.preventDefault();
          setPhoneTouched(true);
          if (phoneProblem) return;
          onJoin(name, pin, cleanPhone);
        }}
      >
        {known && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="text-title-3 heading">{t("welcomeBack").replace("{name}", known)}</p>
            <Button
              type="button"
              variant="link"
              size="xs"
              className="h-auto min-h-12 p-0 text-muted-foreground underline"
              onClick={() => {
                forgetMe(restaurant.slug);
                setKnown("");
                setName("");
                setPhone("");
              }}
            >
              {t("forgetMe")}
            </Button>
          </div>
        )}
        {ended && <p className="rounded-md bg-muted px-4 py-3 text-sm">{t("visitEnded")}</p>}
        {restaurant.ordering_paused && <p className="rounded-md bg-muted px-4 py-3 text-sm">{t("paused")}</p>}

        <label className="grid gap-1.5">
          <span className="text-sm font-medium">{t("yourName")}</span>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            autoComplete="given-name"
            enterKeyHint="go"
            placeholder={t("nameOptional")}
          />
        </label>

        <div className="grid gap-1.5">
          <label htmlFor="guest-phone" className="text-sm font-medium">{t("phoneLabel")}</label>
          <div className="relative">
            {showsPrefix(phone) && (
              <span id="phone-code" className="pointer-events-none absolute inset-y-0 start-4 grid place-items-center text-muted-foreground">+{PHONE_COUNTRY.code}</span>
            )}
            <Input
              id="guest-phone"
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onBlur={() => setPhoneTouched(true)}
              maxLength={24}
              inputMode="tel"
              autoComplete="tel"
              placeholder={PHONE_COUNTRY.example}
              aria-invalid={(phoneTouched && !!phoneProblem) || undefined}
              aria-describedby={phoneTouched && phoneProblem ? "phone-code phone-hint phone-error" : "phone-code phone-hint"}
              className={showsPrefix(phone) ? "ps-14 tabular-nums" : "tabular-nums"}
            />
          </div>
          <p id="phone-hint" className="text-sm text-muted-foreground">
            {t("phoneNotice")} <Link href="/privacy" target="_blank" className="underline underline-offset-2">{t("privacy")}</Link>
          </p>
          {phoneTouched && phoneProblem && (
            <small id="phone-error" role="alert" className="text-sm font-medium text-destructive">
              {phoneProblem}
            </small>
          )}
        </div>

        {pinRequired && (
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">{t("tablePin")}</span>
            <Input
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={4}
              aria-invalid={pinError || undefined}
              aria-describedby="pin-hint"
              className="tabular-nums"
            />
            <small id="pin-hint" role={pinError ? "alert" : undefined} className={`min-h-[1lh] text-sm ${pinError ? "font-medium text-destructive" : "text-muted-foreground"}`}>
              {pinError ? error : t("pinHelp")}
            </small>
          </label>
        )}

        {error && !pinError && (
          <p role="alert" className="rounded-md bg-danger-bg px-4 py-3 text-sm font-medium text-destructive">
            {error}
          </p>
        )}

        <Button
          type="submit"
          disabled={busy}
          className="mt-1 h-13 w-full rounded-full text-[17px] tracking-[-0.01em] shadow-[inset_0_1px_0_rgb(255_255_255/0.22),inset_0_-1px_0_rgb(0_0_0/0.12),0_1px_2px_rgb(0_0_0/0.12),0_10px_24px_-12px_var(--brand)] hover:opacity-100 hover:brightness-[1.06] active:scale-[0.985]"
        >
          {busy ? t("joining") : t("startOrdering")}
        </Button>
      </form>

      <VenueLinks restaurant={restaurant} className="mt-5 short:col-span-2 @[48rem]:col-start-1 @[48rem]:mt-6" />

      <p className="mt-5 compact:mt-3 flex items-center justify-center gap-2 text-sm text-muted-foreground short:col-span-2 @[48rem]:col-span-2">
        <BrandMark className="size-4" />
        {t("servedBy")}
      </p>
    </main>
    </div>
  );
}

/** End of the visit (peak-end): thanks, a 1-5 rating with an optional note, then Google and Instagram for everyone. */
export function ClosedVisit({
  restaurant,
  paidMethod,
  rating,
  onRate,
  onNew,
}: {
  restaurant: Restaurant;
  paidMethod: "cash" | "card" | null;
  /** null = nothing to rate; 0 = not rated yet. */
  rating: number | null;
  /** note null = leave the saved note as it is (a star tap). */
  onRate: (rating: number, note: string | null) => Promise<boolean>;
  onNew: () => void;
}) {
  const { t } = useLang();
  const venue = restaurant.name;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center gap-3 px-6 py-[max(24px,env(safe-area-inset-bottom))]">
      <div className="mb-1 flex items-center gap-4">
        <VenueMark name={venue} logo={restaurant.logo_url} className="size-[72px] rounded-xl bg-brand text-title-2 text-on-brand" />
        <div className="min-w-0">
          <p className="truncate text-sm text-text-2">{venue}</p>
          <h1 className="text-title-2 leading-[1.15] heading">{paidMethod ? t("paidBy").replace("{m}", t(paidMethod).toLowerCase()) : t("visitClosedTitle")}</h1>
        </div>
      </div>
      <p className="text-text-2">{t(paidMethod ? "paidThanks" : "visitClosedBody")}</p>

      {rating !== null && <RateVisit title={t("rateTitle")} initial={rating} onRate={onRate} />}

      {(restaurant.google_review_url || restaurant.instagram) && (
        <nav className="flex flex-wrap gap-x-4">
          {restaurant.google_review_url && (
            <a href={restaurant.google_review_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center text-sm font-medium underline underline-offset-4">
              {t("googleReview")}
            </a>
          )}
          {restaurant.instagram && (
            <a href={`https://instagram.com/${restaurant.instagram}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-1.5 text-sm text-text-2 underline-offset-4 hover:underline">
              {t("followUs")} <span dir="ltr">@{restaurant.instagram}</span>
            </a>
          )}
        </nav>
      )}

      <Button onClick={onNew} variant={paidMethod ? "secondary" : "default"} className="mt-4 w-full">
        {t("newVisit")}
      </Button>
    </main>
  );
}

/** 1-5 stars with an optional note. Used at the table once the bill is asked for, and on the closed screen. */
export function RateVisit({
  title,
  initial,
  onRate,
}: {
  title: string;
  /** 0 = not rated yet. */
  initial: number;
  /** note null = leave the saved note as it is (a star tap). */
  onRate: (rating: number, note: string | null) => Promise<boolean>;
}) {
  const { t } = useLang();
  const [stars, setStars] = useState(initial);
  const [note, setNote] = useState("");
  const [sentNote, setSentNote] = useState("");
  const [sending, setSending] = useState(false);

  // Each tap saves the stars only. A failed save keeps the stars on screen (the toast says why), so a second tap retries.
  function rate(n: number) {
    setStars(n);
    onRate(n, null);
  }
  async function send() {
    setSending(true);
    if (await onRate(stars, note)) setSentNote(note.trim());
    setSending(false);
  }

  return (
    <section className="mt-5 grid gap-3 border-t border-border pt-5" aria-labelledby="rate-title">
      <h2 id="rate-title" className="font-medium">{title}</h2>
      <div role="radiogroup" aria-labelledby="rate-title" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={stars === n}
            aria-label={t("rateStar").replace("{n}", String(n))}
            onClick={() => rate(n)}
            className="grid size-12 place-items-center rounded-md text-brand-text transition-transform duration-fast ease-sufra focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-90"
          >
            {/* Picked stars lift in a quick ripple from the first one. */}
            <Star
              aria-hidden
              className={cn("size-8 transition-transform duration-base ease-sufra motion-reduce:transition-none", n <= stars && "scale-110")}
              style={{ transitionDelay: n <= stars ? `${(n - 1) * 30}ms` : "0ms" }}
              strokeWidth={1.75}
              fill={n <= stars ? "currentColor" : "none"}
            />
          </button>
        ))}
      </div>
      {stars > 0 &&
        (sentNote ? (
          <p role="status" className="text-sm text-text-2">{t("rateThanks")}</p>
        ) : (
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <label className="grid gap-1.5">
              <span className="text-sm text-text-2">{t("rateNote")}</span>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} />
            </label>
            <Button type="submit" variant="secondary" disabled={sending || !note.trim()} className="w-full">
              {t("rateSend")}
            </Button>
          </form>
        ))}
    </section>
  );
}
