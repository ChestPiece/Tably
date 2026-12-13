import { ViewTransition } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import { MotionProvider } from "@/components/app/motion";

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} storageKey="sufra-staff-theme">
      {/* Fades in after sign-in. Only on mount: saves (router.refresh) must not crossfade the page. */}
      <ViewTransition enter="auto" exit="none" update="none" default="none">
        <MotionProvider>{children}</MotionProvider>
      </ViewTransition>
    </ThemeProvider>
  );
}
