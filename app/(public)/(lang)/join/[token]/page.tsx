"use client";
import { AuthShell } from "@/components/app/auth-shell";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BrandLockup, VenueMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { errorText, useLang, type Key } from "@/lib/i18n";
import { parseJoinLink, type JoinLink } from "@/lib/invites";
import { staffClient } from "@/lib/supabase/browser";

type Info = { email: string; restaurant: string; logo_url: string | null; expired: boolean };
type Result = { status: "joined" | "already_member" | "wrong_email" | "unconfirmed" | "invalid" | "expired"; restaurant?: string; email?: string };
// What the page shows: loading, the form, or a dead end with its message.
type View = "boot" | "form" | "sent" | "offline" | Result["status"];

// A staff invite link (/join/<token>). The email is fixed by the invite; the token is the secret.
// The emailed copy also carries a one-time sign-in token. It is spent only when the person presses
// the button, because mail scanners open every link.
export default function Join() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const { lang, t } = useLang();
  const [info, setInfo] = useState<Info | null>(null);
  const [view, setView] = useState<View>("boot");
  const [other, setOther] = useState(""); // the restaurant in an already_member result
  const [signIn, setSignIn] = useState(false);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<Key | "">("");
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<JoinLink | null>(null); // the one-time token from the email
  const [verified, setVerified] = useState(false); // spent already: a refused password can be retried
  const [notice, setNotice] = useState<Key | "">("");

  async function accept(sb: ReturnType<typeof staffClient>, venue: string, displayName?: string) {
    const { data, error: err } = await sb.rpc("accept_invite", { p_token: token, p_name: displayName || null });
    if (err) {
      // A network blip or a coded refusal is not a dead link: say what happened, keep the form.
      toast.error(errorText(lang, err));
      return setView("form");
    }
    const r = data as Result;
    if (r.status !== "joined") {
      setOther(r.restaurant ?? "");
      return setView(r.status);
    }
    toast.success(t("joinWelcome").replace("{v}", venue));
    router.replace("/staff");
    router.refresh();
  }

  // Load the invite; if already signed in (or back from the confirmation email), join straight away.
  useEffect(() => {
    const sb = staffClient();
    (async () => {
      const { data, error: err } = await sb.rpc("invite_info", { p_token: token });
      // No error code = the request never got an answer. That is not a dead link.
      if (err && !err.code) return setView("offline");
      if (!data) return setView("invalid");
      const i = data as Info;
      setInfo(i);
      if (i.expired) return setView("expired");
      const emailed = parseJoinLink(location.search, location.hash);
      if (emailed === "spent") {
        history.replaceState(null, "", location.pathname);
        setNotice("joinLinkSpent");
      } else if (emailed) {
        // Someone else may be signed in on this device: ask first, don't join them.
        setLink(emailed);
        return setView("form");
      }
      const { data: u } = await sb.auth.getUser();
      if (u.user && !u.user.is_anonymous) return accept(sb, i.restaurant, u.user.user_metadata?.display_name);
      setView("form");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per link
  }, [token]);

  // Spends the emailed token. False = it could not be used, and the person has been told why.
  async function verify(sb: ReturnType<typeof staffClient>, l: JoinLink) {
    if (verified) return true;
    const { error: err } = "tokenHash" in l ? await sb.auth.verifyOtp({ token_hash: l.tokenHash, type: l.type }) : await sb.auth.setSession(l.session);
    if (err && (!err.status || err.status >= 500 || err.status === 429)) {
      toast.error(errorText(lang, err)); // no answer is not a dead link: keep it
      return false;
    }
    history.replaceState(null, "", location.pathname);
    if (!err) {
      setVerified(true);
      return true;
    }
    setLink(null);
    setNotice("joinLinkSpent");
    setSignIn(l.type === "email");
    return false;
  }

  async function submit() {
    if (!info) return;
    setBusy(true);
    setError("");
    const sb = staffClient();
    const clean = name.trim();
    try {
      if (link) {
        if (!(await verify(sb, link))) return;
        if (link.type === "invite") {
          const { error: err } = await sb.auth.updateUser({ password, data: { display_name: clean } });
          // same_password: an earlier try saved it and only the join failed.
          if (err && err.code !== "same_password") return setError(err.code === "weak_password" ? "weakPassword" : "joinPasswordFailed");
        }
      } else if (signIn) {
        const { error: err } = await sb.auth.signInWithPassword({ email: info.email, password });
        if (err) return setError("wrongCreds");
      } else {
        const { data, error: err } = await sb.auth.signUp({
          email: info.email,
          password,
          options: { emailRedirectTo: `${location.origin}/join/${token}`, data: { display_name: clean } },
        });
        if (err) return setError(err.code === "weak_password" ? "weakPassword" : err.code === "user_already_exists" ? "accountExists" : "signupFailed");
        // No session and no identities = the account exists and no email was sent.
        if (!data.session && !data.user?.identities?.length) {
          setSignIn(true);
          return setError("accountExists");
        }
        if (!data.session) return setView("sent");
      }
      await accept(sb, info.restaurant, clean);
    } catch {
      setError("signupFailed");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await staffClient().auth.signOut();
    setLink(null);
    setView(info ? "form" : "invalid");
  }

  const venue = info?.restaurant ?? "";
  const oneTap = link?.type === "email"; // has an account and a sign-in token: no password needed
  const dead: Partial<Record<View, [Key, Key]>> = {
    invalid: ["joinInvalid", "joinInvalidDesc"],
    offline: ["joinOffline", "joinOfflineDesc"],
    expired: ["joinExpired", "joinExpiredDesc"],
    wrong_email: ["joinWrongEmail", "joinWrongEmailDesc"],
    already_member: ["joinAlready", "joinAlreadyDesc"],
    unconfirmed: ["joinUnconfirmed", "joinCheckEmail"],
  };
  const deadCopy = dead[view];

  return (
    <AuthShell>
      <Card className="w-full max-w-sm shadow-none">
        {view === "boot" ? (
          <CardContent className="grid min-h-60 place-items-center" role="status" aria-label={t("oneMoment")}>
            <Loader2 aria-hidden className="size-6 animate-spin text-muted-foreground" />
          </CardContent>
        ) : deadCopy ? (
          <>
            <CardHeader className="gap-4">
              <BrandLockup />
              <div className="flex flex-col gap-1.5">
                <h1 className="text-title-2 leading-[1.15] heading">
                  {t(deadCopy[0]).replace("{e}", info?.email ?? "").replace("{v}", other)}
                </h1>
                <CardDescription>{t(deadCopy[1]).replace("{e}", info?.email ?? "")}</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {view === "wrong_email" || view === "already_member" ? (
                <Button size="lg" onClick={signOut}>{t("signOut")}</Button>
              ) : view === "unconfirmed" || view === "offline" ? (
                <Button size="lg" onClick={() => location.reload()}>{t("tryAgain")}</Button>
              ) : (
                <Button size="lg" variant="secondary" asChild>
                  <Link href="/login">{t("backToLogin")}</Link>
                </Button>
              )}
            </CardContent>
          </>
        ) : (
          <>
            <CardHeader className="gap-4">
              <VenueMark name={venue} logo={info?.logo_url} />
              <div className="flex flex-col gap-1.5">
                <h1 className="text-title-2 leading-[1.15] heading">{t("joinTitle").replace("{v}", venue)}</h1>
                <CardDescription>
                  {t(view === "sent" ? "joinCheckEmail" : oneTap ? "joinReadyDesc" : signIn ? "joinSignInDesc" : "joinDesc").replace("{e}", info?.email ?? "")}
                </CardDescription>
              </div>
            </CardHeader>
            {view === "form" && (
              <CardContent>
                <form
                  className="flex flex-col gap-6"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submit();
                  }}
                >
                  {notice && <p role="status" className="text-sm text-muted-foreground animate-in fade-in duration-base">{t(notice)}</p>}
                  {!oneTap && <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="email">{t("usernameLabel")}</FieldLabel>
                      <Input id="email" type="email" dir="ltr" size="lg" value={info?.email ?? ""} readOnly aria-readonly className="bg-muted text-muted-foreground" />
                    </Field>
                    {!signIn && (
                      <Field>
                        <FieldLabel htmlFor="name">{t("staffName")}</FieldLabel>
                        <Input id="name" size="lg" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={60} required aria-describedby="name-hint" />
                        <FieldDescription id="name-hint">{t("yourNameHint")}</FieldDescription>
                      </Field>
                    )}
                    <Field>
                      <FieldLabel htmlFor="password">{t("passwordLabel")}</FieldLabel>
                      <div className="relative">
                        <Input
                          id="password"
                          size="lg"
                          type={show ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete={signIn ? "current-password" : "new-password"}
                          minLength={signIn ? undefined : 8}
                          required
                          className="pe-12"
                          aria-invalid={!!error}
                          aria-describedby={error ? "join-error" : undefined}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-lg"
                          onClick={() => setShow(!show)}
                          aria-label={show ? t("hidePassword") : t("showPassword")}
                          aria-pressed={show}
                          className="absolute end-0 top-0 text-muted-foreground"
                        >
                          {show ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                        </Button>
                      </div>
                    </Field>
                    {error && <FieldError id="join-error" className="animate-in fade-in slide-in-from-top-1 duration-base">{t(error)}</FieldError>}
                    {signIn && (
                      <Link href="/login" className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground">{t("forgotPassword")}</Link>
                    )}
                    {!signIn && (
                      <p className="text-sm text-muted-foreground">
                        {t("agreeTerms")}{" "}
                        <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">{t("terms")}</Link>
                        {` ${t("and")} `}
                        <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">{t("privacy")}</Link>.
                      </p>
                    )}
                  </FieldGroup>}
                  <Button type="submit" size="lg" disabled={busy}>
                    {busy && <Loader2 aria-hidden className="animate-spin" />}
                    {busy ? t("oneMoment") : t(oneTap ? "joinButton" : signIn ? "joinSignIn" : "joinCreate")}
                  </Button>
                  {!link && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="lg"
                      className="text-muted-foreground"
                      onClick={() => (setSignIn(!signIn), setError(""))}
                    >
                      {t(signIn ? "joinNewAccount" : "joinHaveAccount")}
                    </Button>
                  )}
                </form>
              </CardContent>
            )}
          </>
        )}
      </Card>
    </AuthShell>
  );
}
