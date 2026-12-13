"use client";
import { Ellipsis, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Count, Indicator } from "@/components/app/motion";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type NavTab<T extends string> = { id: T; label: string; icon: LucideIcon; count?: number; countLabel?: string };
export type NavAction = { id: string; label: string; icon: ReactNode; href?: string; onClick?: () => void; lang?: string };

const tabCls = "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors duration-fast [&_svg]:size-5";
const row = "flex h-12 w-full items-center gap-3 rounded-lg px-3 text-start text-body hover:bg-muted [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

/** Phone and tablet nav for both ops apps (below lg, where the sidebar would be a sheet): tabs, then More (other pages + account actions). */
export function OpsBottomNav<T extends string>({ id, label, tabs, more = [], actions, active, onSelect, moreDot }: {
  id: string;
  label: string;
  tabs: NavTab<T>[];
  more?: NavTab<T>[];
  actions: NavAction[];
  active: T;
  onSelect: (t: T) => void;
  moreDot?: boolean;
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const inMore = more.some((p) => p.id === active);

  const pill = (on: boolean, Icon: LucideIcon | typeof Ellipsis) => (
    <span className={cn("relative grid h-7 w-12 place-items-center rounded-full transition-colors duration-fast", on && "text-primary-foreground")}>
      {on && <Indicator id={id} className="absolute inset-0 rounded-full bg-primary" />}
      <Icon aria-hidden className="relative" />
    </span>
  );

  return (
    <>
      <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto flex max-w-xl px-1">
          {tabs.map((p) => {
            const on = active === p.id;
            return (
              <li key={p.id} className="flex flex-1">
                <button type="button" aria-current={on ? "page" : undefined} onClick={() => onSelect(p.id)} className={cn(tabCls, on ? "text-primary" : "text-muted-foreground")}>
                  {pill(on, p.icon)}
                  {p.label}
                  {!!p.count && p.count > 0 && (
                    <span className="absolute top-1.5 start-[calc(50%+10px)] min-w-5 rounded-full bg-ochre px-1.5 text-micro leading-5 font-semibold text-brand tabular-nums">
                      {p.countLabel && <span className="sr-only">{p.countLabel}: </span>}
                      <Count value={p.count} />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
          <li className="flex flex-1">
            <button type="button" aria-expanded={open} aria-current={inMore ? "page" : undefined} onClick={() => setOpen(true)} className={cn(tabCls, inMore ? "text-primary" : "text-muted-foreground")}>
              {pill(inMore, Ellipsis)}
              {moreDot && !inMore && <span aria-hidden className="absolute top-2 start-[calc(50%+12px)] size-2 rounded-full bg-ochre" />}
              {t("navMore")}
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl bg-card px-3 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
          <SheetHeader className="px-3 pb-0">
            <SheetTitle>{t("navMore")}</SheetTitle>
            <SheetDescription className="sr-only">{label}</SheetDescription>
          </SheetHeader>
          {more.length > 0 && (
            <ul className="flex flex-col">
              {more.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-current={active === p.id ? "page" : undefined}
                    onClick={() => {
                      onSelect(p.id);
                      setOpen(false);
                    }}
                    className={cn(row, active === p.id && "bg-muted font-medium")}
                  >
                    <p.icon aria-hidden />
                    {p.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ul className={cn("flex flex-col", more.length > 0 && "border-t pt-2")}>
            {actions.map((a) => (
              <li key={a.id}>
                {a.href ? (
                  <Link href={a.href} className={row}>
                    {a.icon}
                    {a.label}
                  </Link>
                ) : (
                  <button type="button" lang={a.lang} onClick={a.onClick} className={row}>
                    {a.icon}
                    {a.label}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}
