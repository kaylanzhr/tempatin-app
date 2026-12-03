import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { makePartnerReservationsDemo, partnerReservationsDemoEnabled } from "@/lib/mitra/reservations-demo";
import { wibDayBounds, type PartnerReservation, type ReservationFilters } from "@/lib/mitra/reservation-filters";

type OwnedCafe = { id: string; name: string; address: string };
type Context =
  | { status: "ready"; client: SupabaseClient; cafe: OwnedCafe; isDemo: boolean }
  | { status: "no-cafe" | "error"; cafe: null; isDemo: false };
type ReservationRow = {
  id: string; cafe_id: string; booking_code: string; customer_name_snapshot: string | null;
  start_at: string; end_at: string; party_size: number; status: string;
};
const columns = "id,cafe_id,booking_code,customer_name_snapshot,start_at,end_at,party_size,status";

// Routes call requireRole first. Ownership is independently derived from the server session.
export async function getPartnerReservationsContext(): Promise<Context> {
  try {
    const client = await createServerSupabaseClient();
    if (!client) return { status: "error", cafe: null, isDemo: false };
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) return { status: "error", cafe: null, isDemo: false };
    const cafeResult = await client.from("cafes").select("id,name,address").eq("partner_id", user.id).maybeSingle<OwnedCafe>();
    if (cafeResult.error) return { status: "error", cafe: null, isDemo: false };
    if (!cafeResult.data) return { status: "no-cafe", cafe: null, isDemo: false };
    return { status: "ready", client, cafe: cafeResult.data, isDemo: partnerReservationsDemoEnabled(process.env) };
  } catch { return { status: "error", cafe: null, isDemo: false }; }
}

function mapReservation(row: ReservationRow): PartnerReservation {
  return { id: row.id, cafeId: row.cafe_id, code: row.booking_code, customerName: row.customer_name_snapshot?.trim() || "Pemesan",
    startAt: row.start_at, endAt: row.end_at, partySize: row.party_size, status: row.status, isDemo: false };
}

/** Read the entire selected day in batches: totals must not be capped by PostgREST. */
export async function getPartnerReservations(context: Extract<Context, { status: "ready" }>, filters: ReservationFilters): Promise<{ status: "ok"; rows: PartnerReservation[] } | { status: "error" }> {
  if (context.isDemo) return { status: "ok", rows: makePartnerReservationsDemo(context.cafe.id) };
  try {
    const { start, end } = wibDayBounds(filters.date);
    const rows: PartnerReservation[] = [];
    const batchSize = 500;
    for (let offset = 0; ; offset += batchSize) {
      const result = await context.client.from("reservations").select(columns)
        .eq("cafe_id", context.cafe.id).gte("start_at", start).lt("start_at", end)
        .order("start_at").order("id").range(offset, offset + batchSize - 1).returns<ReservationRow[]>();
      if (result.error) return { status: "error" };
      const batch = result.data ?? [];
      rows.push(...batch.filter((row) => row.cafe_id === context.cafe.id).map(mapReservation));
      if (batch.length < batchSize) break;
    }
    return { status: "ok", rows };
  } catch { return { status: "error" }; }
}

export async function getPartnerReservationDetail(context: Extract<Context, { status: "ready" }>, id: string): Promise<{ status: "ok"; reservation: PartnerReservation | null } | { status: "error" }> {
  if (context.isDemo) return { status: "ok", reservation: makePartnerReservationsDemo(context.cafe.id).find((row) => row.id === id && row.cafeId === context.cafe.id) ?? null };
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) return { status: "ok", reservation: null };
  try {
    const { data, error } = await context.client.from("reservations").select(columns)
      .eq("id", id).eq("cafe_id", context.cafe.id).maybeSingle<ReservationRow>();
    if (error) return { status: "error" };
    return { status: "ok", reservation: data?.cafe_id === context.cafe.id ? mapReservation(data) : null };
  } catch { return { status: "error" }; }
}
