"use client";
import { Loader2 } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorText, useLang } from "@/lib/i18n";

type Props = {
  trigger?: ReactNode;
  // Controlled mode, for dialogs opened from a menu item.
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: "default" | "destructive";
  onConfirm: () => Promise<void> | void;
  /** Extra fields between the text and the buttons. */
  children?: ReactNode;
  /** The person must type this text (any letter case) before the button works. */
  typed?: string;
  /** False keeps the button off until the extra fields are filled. */
  ready?: boolean;
  onClose?: () => void;
};

export function ConfirmAction({ trigger, open: openProp, onOpenChange, title, description, confirmLabel, cancelLabel, tone = "default", onConfirm, children, typed, ready = true, onClose }: Props) {
  const { lang, t } = useLang();
  const id = useId();
  const [text, setText] = useState("");
  const blocked = !ready || (!!typed && text.trim().toLowerCase() !== typed.trim().toLowerCase());
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (o: boolean) => {
    if (!o) {
      setText("");
      onClose?.();
    }
    (onOpenChange ?? setOpenState)(o);
  };
  const [pending, setPending] = useState(false);
  const run = async () => {
    setPending(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch (e) {
      toast.error(errorText(lang, e));
    } finally {
      setPending(false);
    }
  };
  return (
    <AlertDialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        {typed && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-medium">{t("typeToConfirm").replace("{n}", typed.trim())}</label>
            <Input id={id} size="sm" autoComplete="off" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel size="lg" disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <Button size="lg" variant={tone === "destructive" ? "destructive" : "default"} disabled={pending || blocked} onClick={run}>
            {pending && <Loader2 aria-hidden className="animate-spin" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
