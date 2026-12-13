import { notFound } from "next/navigation";
import { MotionProvider } from "@/components/app/motion";
import { tableInfo } from "./table";

// The slug check lives here, outside loading.tsx's Suspense: a notFound() inside the page fires after
// streaming starts, so an unknown or closed table answered 200 with a "not found" body.
export default async function GuestLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  if (!(await tableInfo((await params).slug))) notFound();
  return <MotionProvider>{children}</MotionProvider>;
}
