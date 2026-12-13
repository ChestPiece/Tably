"use client";
import { BrandMark } from "@/components/brand";
import { useLang } from "@/lib/i18n";

export default function BadTableLink() {
  const { t } = useLang();
  return (
    <main className="mx-auto flex min-h-dvh max-w-[560px] flex-col justify-center gap-3 px-6">
      <h1 className="text-title-2 leading-[1.15] heading">{t("badLinkTitle")}</h1>
      <p className="text-text-2">{t("badLinkBody")}</p>
      <p className="mt-8 flex items-center gap-2 text-sm text-text-2">
        <BrandMark className="size-4" />
        {t("servedBy")}
      </p>
    </main>
  );
}
