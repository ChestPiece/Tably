import { ThemeProvider } from "@/components/theme-provider";
import { MotionProvider } from "@/components/app/motion";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="sufra-owner-theme">
      <MotionProvider>{children}</MotionProvider>
    </ThemeProvider>
  );
}
