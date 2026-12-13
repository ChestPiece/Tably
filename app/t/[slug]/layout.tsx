import { MotionProvider } from "@/components/app/motion";

export default function GuestLayout({ children }: { children: React.ReactNode }) {
  return <MotionProvider>{children}</MotionProvider>;
}
