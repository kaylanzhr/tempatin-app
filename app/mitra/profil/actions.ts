"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { CafeProfileValues } from "@/lib/mitra/cafe-profile-data";

type Feedback = { type: "success" | "error"; text: string };
type ProfileField = "name" | "address" | "description" | "mapsUrl" | "photoUrl" | "openTime" | "closeTime";
export type CafeProfileState = {
  values?: CafeProfileValues;
  errors?: Partial<Record<ProfileField, string>>;
  feedback?: Feedback;
};

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function currentValues(formData: FormData): CafeProfileValues {
  return {
    id: readText(formData, "cafeId"),
    name: readText(formData, "name"),
    address: readText(formData, "address"),
    description: readText(formData, "description"),
    mapsUrl: readText(formData, "mapsUrl"),
    photoUrl: readText(formData, "photoUrl"),
    openTime: readText(formData, "openTime"),
    closeTime: readText(formData, "closeTime"),
    selectedFacilityIds: [...new Set(formData.getAll("facilityIds").filter((value): value is string => typeof value === "string"))],
  };
}

function validPhotoUrl(value: string) {
  if (!value) return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export async function saveCafeProfile(_previous: CafeProfileState, formData: FormData): Promise<CafeProfileState> {
  await requireRole("mitra", "/mitra/profil");
  const values = currentValues(formData);
  const errors: CafeProfileState["errors"] = {};

  if (!values.name) errors.name = "Nama kafe wajib diisi.";
  else if (Array.from(values.name).length > 120) errors.name = "Nama kafe maksimal 120 karakter.";
  if (!values.address) errors.address = "Alamat wajib diisi.";
  else if (Array.from(values.address).length > 240) errors.address = "Alamat maksimal 240 karakter.";
  if (Array.from(values.description).length > 2000) errors.description = "Deskripsi maksimal 2.000 karakter.";
  if (values.mapsUrl) {
    try {
      const url = new URL(values.mapsUrl);
      if (!["http:", "https:"].includes(url.protocol)) errors.mapsUrl = "Tautan lokasi harus menggunakan HTTP atau HTTPS.";
    } catch {
      errors.mapsUrl = "Masukkan tautan lokasi yang valid.";
    }
  }
  if (!validPhotoUrl(values.photoUrl)) errors.photoUrl = "Masukkan URL foto yang valid.";

  const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!timePattern.test(values.openTime)) errors.openTime = "Masukkan jam buka yang valid.";
  if (!timePattern.test(values.closeTime)) errors.closeTime = "Masukkan jam tutup yang valid.";
  if (timePattern.test(values.openTime) && timePattern.test(values.closeTime) && values.closeTime <= values.openTime) {
    errors.closeTime = "Jam tutup harus setelah jam buka.";
  }
  if (Object.keys(errors).length) return { values, errors };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { values, feedback: { type: "error", text: "Data simulasi hanya untuk pratinjau. Hubungkan Supabase untuk menyimpan perubahan." } };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { values, feedback: { type: "error", text: "Sesi mitra berakhir. Masuk kembali untuk menyimpan perubahan." } };

  const { data: cafe, error: cafeError } = await supabase.from("cafes")
    .select("id")
    .eq("partner_id", user.id)
    .maybeSingle();
  if (cafeError || !cafe) {
    return { values, feedback: { type: "error", text: cafeError ? "Profil kafe tidak dapat diverifikasi. Coba lagi." : "Akun ini belum memiliki kafe yang terhubung." } };
  }

  if (values.selectedFacilityIds.length) {
    const { data: availableFacilities, error } = await supabase.from("facilities").select("id").eq("is_active", true).in("id", values.selectedFacilityIds);
    if (error || (availableFacilities?.length ?? 0) !== values.selectedFacilityIds.length) {
      return { values, feedback: { type: "error", text: "Pilihan fasilitas tidak dapat diverifikasi. Muat ulang halaman lalu coba lagi." } };
    }
  }

  const { data: updatedCafe, error: updateError } = await supabase.from("cafes").update({
    name: values.name,
    address: values.address,
    description: values.description,
    maps_url: values.mapsUrl || null,
    photo_url: values.photoUrl || null,
  }).eq("id", cafe.id).eq("partner_id", user.id).select("id").maybeSingle();
  if (updateError || !updatedCafe) {
    return { values, feedback: { type: "error", text: "Informasi kafe belum berhasil disimpan. Periksa isian dan coba lagi." } };
  }

  const { error: deleteFacilitiesError } = await supabase.from("cafe_facilities").delete().eq("cafe_id", cafe.id);
  if (deleteFacilitiesError) {
    return { values, feedback: { type: "error", text: "Informasi dasar tersimpan, tetapi fasilitas belum diperbarui. Simpan kembali untuk mencoba lagi." } };
  }
  if (values.selectedFacilityIds.length) {
    const { error } = await supabase.from("cafe_facilities").insert(values.selectedFacilityIds.map((facilityId) => ({ cafe_id: cafe.id, facility_id: facilityId })));
    if (error) {
      return { values, feedback: { type: "error", text: "Informasi dasar tersimpan, tetapi fasilitas belum diperbarui. Simpan kembali untuk mencoba lagi." } };
    }
  }

  const { error: deleteHoursError } = await supabase.from("cafe_operating_hours").delete().eq("cafe_id", cafe.id);
  if (deleteHoursError) {
    return { values, feedback: { type: "error", text: "Profil tersimpan, tetapi jam operasional belum diperbarui. Simpan kembali untuk mencoba lagi." } };
  }
  const { error: insertHoursError } = await supabase.from("cafe_operating_hours").insert(Array.from({ length: 7 }, (_, dayOfWeek) => ({
    cafe_id: cafe.id,
    day_of_week: dayOfWeek,
    is_closed: false,
    open_time: values.openTime,
    close_time: values.closeTime,
  })));
  if (insertHoursError) {
    return { values, feedback: { type: "error", text: "Profil tersimpan, tetapi jam operasional belum diperbarui. Simpan kembali untuk mencoba lagi." } };
  }

  revalidatePath(`/kafe/${cafe.id}`);
  revalidatePath("/jelajah-tempat");
  revalidatePath("/mitra/profil");
  return { values, feedback: { type: "success", text: "Profil kafe berhasil disimpan dan listing publik sudah diperbarui." } };
}
