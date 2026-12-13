import { ThemeProvider } from "@/components/theme-provider";
import { MotionProvider } from "@/components/app/motion";

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} storageKey="sufra-staff-theme">
      <MotionProvider>{children}</MotionProvider>
    </ThemeProvider>
  );
}
