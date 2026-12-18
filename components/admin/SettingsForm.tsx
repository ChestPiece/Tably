"use client";
import { Check, Eye, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ResponsiveSheet } from "@/components/app/responsive-sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useLang, type Key } from "@/lib/i18n";
import type { Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { isCurrency, timeZones } from "@/lib/venue";
import { AccountActions } from "./AccountActions";
import type { AdminProps } from "./AdminApp";
import { LogoField, logoProblem, uploadLogo } from "./LogoField";
import { BrandPreview, CoverField, ColorField, ThemeField, HANDLE, HEX, cleanHandle, logoColors } from "./BrandFields";
import { PANEL } from "./OwnerHome";
import { WifiForm } from "./WifiForm";
import type { Member } from "./TeamAdmin";

// Two panels side by side; one column when narrow (phone, or the preview rail is open).
const TWO = "grid gap-4 max-sm:gap-3 @4xl:grid-cols-2";

function Panel({ id, title, desc, className, children }: { id: string; title: string; desc?: string; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn(PANEL, "min-w-0")}>
      <h2 id={id} className="text-body font-semibold">{title}</h2>
      {desc && <p className="mt-0.5 text-sm text-muted-foreground [overflow-wrap:anywhere]">{desc}</p>}
      <div className={cn("mt-5", className)}>{children}</div>
    </section>
  );
}

// A whole row is the tap target for its switch.
function SwitchRow({ title, desc, checked, onChange }: { title: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-5 border-b py-4">
      <span className="flex flex-col gap-0.5">
        <span className="font-medium">{title}</span>
        <span className="text-sm text-muted-foreground">{desc}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

// Owner changes their own password. Re-checks the current one first, so an unattended
// signed-in laptop can't be used to lock the owner out.
function PasswordForm({ sb, email }: { sb: AdminProps["sb"]; email: string }) {
  const { t } = useLang();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [err, setErr] = useState<Key | "">("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (next.length < 8) return setErr("weakPassword");
    if (next !== again) return setErr("passwordMismatch");
    setBusy(true);
    setErr("");
    const check = await sb.auth.signInWithPassword({ email, password: cur });
    const upd = check.error ? null : await sb.auth.updateUser({ password: next });
    setBusy(false);
    if (check.error) return setErr("wrongCurrent");
    if (upd?.error) return setErr(upd.error.code === "same_password" ? "samePassword" : upd.error.code === "weak_password" ? "weakPassword" : "signupFailed");
    setCur("");
    setNext("");
    setAgain("");
    toast.success(t("passwordSaved"));
  }

  const field = (id: string, label: Key, value: string, set: (v: string) => void, auto: string) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">{t(label)}</label>
      <Input id={id} type="password" size="sm" autoComplete={auto} value={value} onChange={(e) => (set(e.target.value), err && setErr(""))} aria-invalid={!!err} aria-describedby="pw-err" />
    </div>
  );

  return (
    <form
      noValidate
      className="grid gap-x-5 gap-y-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <div className="sm:col-span-2 sm:max-w-[calc(50%-10px)]">{field("pw-cur", "currentPassword", cur, setCur, "current-password")}</div>
      {field("pw-new", "newPassword", next, setNext, "new-password")}
      {field("pw-again", "confirmPassword", again, setAgain, "new-password")}
      <p id="pw-err" aria-live="polite" className="min-h-5 text-sm text-destructive sm:col-span-2">{err && t(err)}</p>
      <div className="sm:col-span-2">
        <Button type="submit" size="sm" disabled={busy || !cur || !next}>
          {busy && <Loader2 aria-hidden className="animate-spin" />}
          {t("savePassword")}
        </Button>
      </div>
    </form>
  );
}

type Section = "restaurant" | "branding" | "account";
const SECTIONS: [Section, Key][] = [
  ["restaurant", "settingsRestaurant"],
  ["branding", "secBranding"],
  ["account", "accountTitle"],
];

const LINKS = [
  ["website_url", "websiteLabel", "https://…"],
  ["facebook_url", "facebookLabel", "https://facebook.com/…"],
  ["tiktok_url", "tiktokLabel", "https://tiktok.com/@…"],
  ["maps_url", "mapsLabel", "https://maps.app.goo.gl/…"],
] as const;

export function SettingsForm({ sb, restaurant, mutate, run, email, team }: AdminProps & { restaurant: Restaurant; email: string; team: Member[] }) {
  const { lang, t } = useLang();
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoErr, setLogoErr] = useState("");
  const [d, setD] = useState(restaurant);
  const [sec, setSec] = useState<Section>("restaurant");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errs, setErrs] = useState<{ name?: string; currency?: string; accent?: string; instagram?: string; review?: string; links?: string }>({});
  const [swatches, setSwatches] = useState<string[]>([]);
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverErr, setCoverErr] = useState("");
  // Preview sits in the right rail from 1280px; below that the owner opens it on demand.
  const xl = useMediaQuery("(min-width: 1280px)");
  const [previewPick, setPreviewPick] = useState<boolean | null>(null);
  const previewOpen = sec === "branding" && (previewPick ?? xl);
  const [zones] = useState(timeZones);
  const set = <K extends keyof Restaurant>(k: K, v: Restaurant[K]) => setD((p) => ({ ...p, [k]: v }));

  // Swatches for a logo saved earlier (storage serves public files with CORS).
  useEffect(() => {
    if (!restaurant.logo_url) return;
    fetch(restaurant.logo_url).then((r) => r.blob()).then(logoColors).then(setSwatches, () => {});
  }, [restaurant.logo_url]);

  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(() => setSaved(false), 2500);
    return () => clearTimeout(id);
  }, [saved]);

  const text = (k: "name" | "tagline", label: Key, max: number) => {
    const err = k === "name" ? errs[k] : undefined;
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`st-${k}`} className="text-sm font-medium">{t(label)}</label>
        <Input
          id={`st-${k}`}
          size="sm"
          maxLength={max}
          value={d[k]}
          aria-invalid={!!err}
          aria-describedby={`st-${k}-err`}
          onChange={(e) => set(k, e.target.value)}
        />
        <p id={`st-${k}-err`} className="min-h-5 text-sm text-destructive">{err}</p>
      </div>
    );
  };

  async function pickLogo(file: File) {
    const bad = logoProblem(file);
    setLogoErr(bad ? t(bad) : "");
    if (bad) return;
    setLogoBusy(true);
    logoColors(file).then(setSwatches);
    const r = await uploadLogo(sb, d.id, file, lang);
    setLogoBusy(false);
    if (r.error) return setLogoErr(r.error);
    set("logo_url", r.url!);
    // Saved at once: an upload that waits for Save looked like "the logo won't change".
    await mutate(() => sb.from("restaurants").update({ logo_url: r.url! }).eq("id", d.id));
  }

  async function pickCover(file: File) {
    const bad = logoProblem(file);
    setCoverErr(bad ? t(bad) : "");
    if (bad) return;
    setCoverBusy(true);
    const r = await uploadLogo(sb, d.id, file, lang, "cover");
    setCoverBusy(false);
    if (r.error) return setCoverErr(r.error);
    set("cover_url", r.url!);
    await mutate(() => sb.from("restaurants").update({ cover_url: r.url! }).eq("id", d.id));
  }

  // Removing saves at once too, like uploading.
  async function removeImage(k: "logo_url" | "cover_url") {
    set(k, null);
    await mutate(() => sb.from("restaurants").update({ [k]: null }).eq("id", d.id));
  }

  async function submit() {
    const e = {
      name: d.name.trim() ? undefined : t("required"),
      currency: isCurrency(d.currency) ? undefined : t("badCurrency"),
      accent: HEX.test(d.accent) ? undefined : t("badHex"),
      instagram: HANDLE.test(d.instagram) ? undefined : t("badHandle"),
      review: !d.google_review_url?.trim() || /^https:\/\/\S+$/.test(d.google_review_url.trim()) ? undefined : t("badReviewUrl"),
      links: LINKS.every(([k]) => !d[k]?.trim() || /^https:\/\/\S+$/.test(d[k]!.trim())) ? undefined : t("badReviewUrl"),
    };
    setErrs(e);
    if (e.name || e.currency || e.accent || e.instagram || e.review || e.links) {
      setSec(e.name || e.currency ? "restaurant" : "branding");
      return void setTimeout(() => document.querySelector<HTMLElement>("#settings-form [aria-invalid=true]")?.focus());
    }
    setSaving(true);
    // Success shows on the button (Saved ✓), not as a toast. Errors still toast via mutate.
    const ok = await mutate(() =>
      sb
        .from("restaurants")
        .update({
          name: d.name.trim(),
          tagline: d.tagline,
          logo_url: d.logo_url,
          currency: d.currency,
          timezone: d.timezone,
          service_mode: d.service_mode,
          ordering_paused: d.ordering_paused,
          pin_required: d.pin_required,
          confirm_orders: d.confirm_orders,
          accent: d.accent.toUpperCase(),
          theme: d.theme,
          cover_url: d.cover_url,
          welcome_note: d.welcome_note.trim(),
          instagram: d.instagram,
          google_review_url: d.google_review_url?.trim() || null,
          ...Object.fromEntries(LINKS.map(([k]) => [k, d[k]?.trim() || null])),
        })
        .eq("id", d.id),
    );
    setSaving(false);
    setSaved(ok);
  }

  const show = (id: Section) => (sec === id ? undefined : true);
  return (
    // One tab at a time. Restaurant and Branding share one draft, so switching never loses edits; Save writes both.
    <div className="@container">
      <ToggleGroup
        type="single"
        variant="segmented"
        value={sec}
        onValueChange={(v) => v && setSec(v as Section)}
        aria-label={t("settingsSections")}
        className="mb-4 max-w-full overflow-x-auto scroll-cue"
      >
        {SECTIONS.map(([id, label]) => (
          <ToggleGroupItem key={id} value={id}>{t(label)}</ToggleGroupItem>
        ))}
      </ToggleGroup>
      <form
        id="settings-form"
        noValidate
        hidden={sec === "account"}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div hidden={show("restaurant")} className={TWO}>
          <Panel id="st-restaurant" title={t("settingsRestaurant")} desc={t("settingsRestaurantDesc")} className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
            {text("name", "nameEn", 60)}
            {text("tagline", "taglineEn", 150)}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="st-currency" className="text-sm font-medium">{t("currencyLabel")}</label>
              <Input
                id="st-currency"
                size="sm"
                dir="ltr"
                maxLength={3}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="w-28 uppercase"
                value={d.currency}
                aria-invalid={!!errs.currency}
                aria-describedby="st-currency-hint"
                onChange={(e) => set("currency", e.target.value.toUpperCase())}
              />
              <p id="st-currency-hint" className={errs.currency ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{errs.currency ?? t("currencyHint")}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="st-tz" className="text-sm font-medium">{t("timezoneLabel")}</label>
              <Select value={d.timezone} onValueChange={(v) => set("timezone", v)}>
                <SelectTrigger id="st-tz" size="sm" className="w-full" aria-describedby="st-tz-hint">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-80">
                  {zones.map((z) => <SelectItem key={z} value={z}>{z.replaceAll("_", " ")}</SelectItem>)}
                </SelectContent>
              </Select>
              <p id="st-tz-hint" className="text-sm text-muted-foreground">{t("timezoneHint")}</p>
            </div>
          </Panel>
          <Panel id="st-ordering" title={t("settingsOrdering")} desc={t("settingsOrderingDesc")}>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="st-service" className="text-sm font-medium">{t("serviceStyle")}</label>
              <Select value={d.service_mode} onValueChange={(v) => set("service_mode", v as Restaurant["service_mode"])}>
                <SelectTrigger id="st-service" size="sm" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="table">{t("serviceTable")}</SelectItem>
                  <SelectItem value="counter">{t("serviceCounter")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="mt-5 border-t [&>label:last-child]:border-b-0 [&>label:last-child]:pb-0">
              <SwitchRow title={t("pauseOrdering")} desc={t("pauseOrderingDesc")} checked={d.ordering_paused} onChange={(v) => set("ordering_paused", v)} />
              <SwitchRow title={t("requireCode")} desc={t("requireCodeDesc")} checked={d.pin_required} onChange={(v) => set("pin_required", v)} />
              <SwitchRow title={t("confirmOrders")} desc={t("confirmOrdersDesc")} checked={d.confirm_orders} onChange={(v) => set("confirm_orders", v)} />
            </div>
          </Panel>
        </div>
        <div hidden={show("branding")} className={TWO}>
          <Panel id="st-look" title={t("brandLook")} className="grid gap-6">
            <ThemeField value={d.theme} accent={d.accent} onChange={(v) => set("theme", v)} />
            <LogoField name={d.name} src={d.logo_url} busy={logoBusy} error={logoErr} onPick={pickLogo} onRemove={() => removeImage("logo_url")} />
            <ColorField value={d.accent} swatches={swatches} error={errs.accent} onChange={(v) => set("accent", v)} />
            <CoverField src={d.cover_url} busy={coverBusy} error={coverErr} onPick={pickCover} onRemove={() => removeImage("cover_url")} />
            {!previewOpen && (
              <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => setPreviewPick(true)}>
                <Eye aria-hidden />
                {t("showPreview")}
              </Button>
            )}
          </Panel>
          <Panel id="st-words" title={t("brandWords")} className="grid gap-6">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="st-note" className="text-sm font-medium">{t("welcomeNote")}</label>
              <Textarea id="st-note" maxLength={280} rows={2} value={d.welcome_note} aria-describedby="st-note-h" onChange={(e) => set("welcome_note", e.target.value)} />
              <p id="st-note-h" className="text-sm text-muted-foreground">{t("welcomeNoteHint")} {d.welcome_note.length}/280</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="st-ig" className="text-sm font-medium">{t("instagramLabel")}</label>
              <Input
                id="st-ig"
                size="sm"
                dir="ltr"
                spellCheck={false}
                autoCapitalize="none"
                className="max-w-64"
                placeholder="yourplace"
                value={d.instagram}
                aria-invalid={!!errs.instagram}
                aria-describedby="st-ig-h"
                onChange={(e) => set("instagram", cleanHandle(e.target.value))}
              />
              <p id="st-ig-h" className={errs.instagram ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{errs.instagram ?? t("instagramHint")}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="st-review" className="text-sm font-medium">{t("googleReviewLabel")}</label>
              <Input
                id="st-review"
                size="sm"
                type="url"
                dir="ltr"
                spellCheck={false}
                autoCapitalize="none"
                maxLength={500}
                placeholder="https://g.page/r/…"
                value={d.google_review_url ?? ""}
                aria-invalid={!!errs.review}
                aria-describedby="st-review-h"
                onChange={(e) => set("google_review_url", e.target.value)}
              />
              <p id="st-review-h" className={errs.review ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{errs.review ?? t("googleReviewHint")}</p>
            </div>
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium">{t("linksTitle")}</legend>
              {LINKS.map(([k, label, ph]) => (
                <div key={k} className="flex flex-col gap-1.5">
                  <label htmlFor={`st-${k}`} className="text-sm text-text-2">{t(label)}</label>
                  <Input
                    id={`st-${k}`}
                    size="sm"
                    type="url"
                    dir="ltr"
                    spellCheck={false}
                    autoCapitalize="none"
                    maxLength={500}
                    placeholder={ph}
                    value={d[k] ?? ""}
                    aria-invalid={!!errs.links && !!d[k]?.trim() && !/^https:\/\/\S+$/.test(d[k]!.trim())}
                    aria-describedby="st-links-h"
                    onChange={(e) => set(k, e.target.value)}
                  />
                </div>
              ))}
              <p id="st-links-h" className={errs.links ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{errs.links ?? t("linksHint")}</p>
            </fieldset>
          </Panel>
        </div>
        <div className="mt-4">
          <Button type="submit" size="sm" disabled={saving}>
              {saving ? <Loader2 aria-hidden className="animate-spin" /> : saved && <Check aria-hidden />}
              <span aria-live="polite">{t(saving ? "saving" : saved ? "saved" : "save")}</span>
            </Button>
          </div>
        </form>
      {sec === "restaurant" && (
        <div className={cn(TWO, "mt-4")}>
          <Panel id="st-wifi" title={t("wifiTitle")} desc={t("wifiDesc")}>
            <WifiForm sb={sb} rid={restaurant.id} />
          </Panel>
        </div>
      )}
      {sec === "account" && (
        <div className={TWO}>
          <Panel id="st-password" title={t("passwordLabel")} desc={t("accountDesc").replace("{n}", email)}>
            <PasswordForm sb={sb} email={email} />
          </Panel>
          <div className={PANEL}>
            <AccountActions sb={sb} run={run} mutate={mutate} restaurant={restaurant} email={email} team={team} />
          </div>
        </div>
      )}
        <ResponsiveSheet rail open={previewOpen} onOpenChange={setPreviewPick} title={t("guestPreview")}>
          <div className="py-4">
            <BrandPreview restaurant={d} />
          </div>
        </ResponsiveSheet>
    </div>
  );
}
