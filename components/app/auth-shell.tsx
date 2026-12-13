import type { ReactNode } from "react";
import { AuthArt } from "@/components/app/auth-art";
import { cn } from "@/lib/utils";

// One frame for every sign-in style page (login, reset, join, invited, setup): the ink art panel on
// every screen size, the card centred on it. Pages pass their own <Card>; keep it max-w-sm unless the
// page shows something beside it (setup's live preview).
export function AuthShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main className={cn("relative grid min-h-dvh place-items-center isolate bg-background p-4 py-8 short:py-4", className)}>
      <AuthArt />
      {children}
    </main>
  );
}
