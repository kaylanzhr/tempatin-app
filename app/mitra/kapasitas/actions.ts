"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type CapacityFormState = {
  values?: { reservationQuota?: string; walkInQuota?: string; walkInOccupied?: string };
  feedback?: { type: "success" | "error"; text: string };
};

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function nonNegativeInteger(value: string) {
  return /^(0|[1-9]\d*)$/.test(value) && Number.isSafeInteger(Number(value));
}

async function ownedCapacity() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { error: "Data simulasi hanya untuk pratinjau. Hubungkan Supabase untuk menyimpan perubahan." } as const;
  await requireRole("mitra", "/mitra/kapasitas");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi mitra berakhir. Masuk kembali untuk menyimpan perubahan." } as const;
  const { data: cafe, error: cafeError } = await supabase.from("cafes").select("id").eq("partner_id", user.id).maybeSingle();
  if (cafeError || !cafe) return { error: cafeError ? "Kafe belum dapat diverifikasi. Coba lagi." : "Belum ada kafe yang terhubung ke akun ini." } as const;
  const { data: capacity, error: capacityError } = await supabase.from("cafe_capacity")
    .select("total_seats,reservation_quota,walk_in_quota,walk_in_occupied,updated_at")
    .eq("cafe_id", cafe.id).maybeSingle();
  if (capacityError || !capacity) return { error: "Data kapasitas belum tersedia. Minta admin melengkapi data kafe." } as const;
  return { supabase, user, cafe, capacity } as const;
}

function revalidateCapacity(cafeId: string) {
  revalidatePath("/mitra/kapasitas");
  revalidatePath("/mitra");
  revalidatePath("/jelajah-tempat");
  revalidatePath(`/kafe/${cafeId}`);
}

export async function saveCapacityAllocation(_previous: CapacityFormState, formData: FormData): Promise<CapacityFormState> {
  const values = { reservationQuota: text(formData, "reservationQuota"), walkInQuota: text(formData, "walkInQuota") };
  if (!nonNegativeInteger(values.reservationQuota) || !nonNegativeInteger(values.walkInQuota)) {
    return { values, feedback: { type: "error", text: "Kuota harus berupa bilangan bulat nol atau lebih." } };
  }
  const allocation = await ownedCapacity();
  if ("error" in allocation) return { values, feedback: { type: "error", text: allocation.error } };
  const { capacity, cafe, supabase, user } = allocation;
  if (text(formData, "expectedUpdatedAt") !== (capacity.updated_at ?? "")) {
    return { values, feedback: { type: "error", text: "Data kapasitas berubah sejak halaman dibuka. Muat ulang sebelum menyimpan." } };
  }
  const reservationQuota = Number(values.reservationQuota);
  const walkInQuota = Number(values.walkInQuota);
  if (reservationQuota + walkInQuota !== Number(capacity.total_seats)) {
    return { values, feedback: { type: "error", text: `Jumlah kuota harus sama dengan ${capacity.total_seats} kursi total.` } };
  }
  if (Number(capacity.walk_in_occupied) > walkInQuota) {
    return { values, feedback: { type: "error", text: `Area walk-in masih dipakai ${capacity.walk_in_occupied} orang. Kuota walk-in tidak boleh lebih kecil dari jumlah ini.` } };
  }
  const { data: reservations, error: reservationsError } = await supabase.from("reservations")
    .select("party_size").eq("cafe_id", cafe.id)
    .in("status", ["confirmed", "dikonfirmasi", "checked_in", "sedang_di_kafe"]);
  if (reservationsError) return { values, feedback: { type: "error", text: "Reservasi aktif belum dapat diperiksa. Kuota belum diubah; coba lagi." } };
  const acceptedSeats = (reservations ?? []).reduce((sum, row) => sum + (Number(row.party_size) || 0), 0);
  if (reservationQuota < acceptedSeats) {
    return { values, feedback: { type: "error", text: `Kuota reservasi minimal ${acceptedSeats} kursi untuk menampung reservasi yang sudah diterima.` } };
  }

  let update = supabase.from("cafe_capacity").update({ reservation_quota: reservationQuota, walk_in_quota: walkInQuota, updated_by: user.id, updated_at: new Date().toISOString() }).eq("cafe_id", cafe.id)
    .eq("total_seats", capacity.total_seats).eq("reservation_quota", capacity.reservation_quota)
    .eq("walk_in_quota", capacity.walk_in_quota).eq("walk_in_occupied", capacity.walk_in_occupied);
  update = capacity.updated_at ? update.eq("updated_at", capacity.updated_at) : update.is("updated_at", null);
  const { data, error } = await update.select("cafe_id").maybeSingle();
  if (error || !data) return { values, feedback: { type: "error", text: "Kapasitas berubah sejak halaman dibuka atau gagal disimpan. Muat ulang untuk melihat data terbaru." } };
  revalidateCapacity(cafe.id);
  return { values, feedback: { type: "success", text: "Alokasi kapasitas berhasil disimpan." } };
}

export async function saveWalkInCount(_previous: CapacityFormState, formData: FormData): Promise<CapacityFormState> {
  const values = { walkInOccupied: text(formData, "walkInOccupied") };
  if (!nonNegativeInteger(values.walkInOccupied)) return { values, feedback: { type: "error", text: "Jumlah walk-in harus berupa bilangan bulat nol atau lebih." } };
  const allocation = await ownedCapacity();
  if ("error" in allocation) return { values, feedback: { type: "error", text: allocation.error } };
  const { capacity, cafe, supabase, user } = allocation;
  if (text(formData, "expectedUpdatedAt") !== (capacity.updated_at ?? "")) {
    return { values, feedback: { type: "error", text: "Data kapasitas berubah sejak halaman dibuka. Muat ulang sebelum menyimpan." } };
  }
  const occupied = Number(values.walkInOccupied);
  if (occupied > Number(capacity.walk_in_quota)) {
    return { values, feedback: { type: "error", text: `Jumlah walk-in tidak boleh melebihi kuota ${capacity.walk_in_quota} kursi.` } };
  }
  let update = supabase.from("cafe_capacity").update({ walk_in_occupied: occupied, updated_by: user.id, updated_at: new Date().toISOString() }).eq("cafe_id", cafe.id)
    .eq("total_seats", capacity.total_seats).eq("reservation_quota", capacity.reservation_quota)
    .eq("walk_in_quota", capacity.walk_in_quota).eq("walk_in_occupied", capacity.walk_in_occupied);
  update = capacity.updated_at ? update.eq("updated_at", capacity.updated_at) : update.is("updated_at", null);
  const { data, error } = await update.select("cafe_id").maybeSingle();
  if (error || !data) return { values, feedback: { type: "error", text: "Kapasitas berubah sejak halaman dibuka atau gagal disimpan. Muat ulang untuk melihat data terbaru." } };
  revalidateCapacity(cafe.id);
  return { values, feedback: { type: "success", text: "Jumlah pengunjung walk-in berhasil diperbarui." } };
}
