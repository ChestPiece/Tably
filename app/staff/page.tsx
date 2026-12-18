import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getStaff, serverClient } from "@/lib/supabase/server";
import { StaffBoard } from "@/components/staff/StaffBoard";
import type { Restaurant } from "@/lib/types";
import { VenueTheme } from "@/components/ops/VenueTheme";
import { VenueProvider } from "@/lib/venue";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const staff = await getStaff();
  if (!staff) redirect("/login");
  const sb = await serverClient();
  const [{ data: restaurant, error }, { count: open }, { data: member }] = await Promise.all([
    sb.from("restaurants").select("*").eq("id", staff.restaurantId).single(),
    sb.from("shifts").select("id", { count: "exact", head: true }).eq("user_id", staff.userId).is("ended_at", null),
    sb.from("staff_members").select("display_name").eq("user_id", staff.userId).eq("restaurant_id", staff.restaurantId).maybeSingle(),
  ]);
  if (error) throw new Error(error.message);
  const me = member?.display_name || staff.email.split("@")[0];
  const sidebarOpen = (await cookies()).get("sidebar_state")?.value !== "false";
  return (
    <VenueProvider restaurant={restaurant as Restaurant}>
      <VenueTheme theme={(restaurant as Restaurant).theme} accent={(restaurant as Restaurant).accent} />
      <StaffBoard restaurant={restaurant as Restaurant} role={staff.role} clockedIn={!!open} sidebarOpen={sidebarOpen} me={me} />
    </VenueProvider>
  );
}
