"use client";
import Link from "next/link";
import { AuthShell } from "@/components/app/auth-shell";
import { BrandLockup } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { useLang } from "@/lib/i18n";

/** Setup page for an email that already has a staff invite: join that team, don't start a restaurant. */
export function InvitedCard({ token, restaurant }: { token: string; restaurant: string }) {
  const { t } = useLang();
  return (
    <AuthShell>
      <Card className="w-full max-w-sm shadow-none">
        <CardHeader className="gap-4">
          <BrandLockup />
          <div className="flex flex-col gap-1.5">
            <h1 className="text-title-2 leading-[1.15] heading">{t("invitedTo").replace("{v}", restaurant)}</h1>
            <CardDescription>{t("invitedToDesc")}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <Button size="lg" className="w-full" asChild>
            <Link href={`/join/${token}`}>{t("joinNow").replace("{v}", restaurant)}</Link>
          </Button>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
