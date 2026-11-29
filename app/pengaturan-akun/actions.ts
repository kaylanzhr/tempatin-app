"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { REMEMBER_COOKIE } from "@/lib/supabase/session";
import { accountSettingsLoginPath, getSettingsAccount } from "./account";

type Feedback = { type: "success" | "error"; text: string };
type ProfileFields = { fullName: string; email: string };
type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

export type ProfileState = {
  values?: ProfileFields;
  errors?: FieldErrors<keyof ProfileFields>;
  feedback?: Feedback;
};

export type PasswordState = {
  errors?: FieldErrors<"currentPassword" | "password" | "confirmation">;
  feedback?: Feedback;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const loadError = "Profil akun belum bisa dimuat. Coba lagi sebentar lagi.";
const rateLimitError = "Terlalu banyak percobaan. Tunggu beberapa menit sebelum mencoba lagi.";

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function updateProfile(
  _previous: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const account = await getSettingsAccount();
  // Refresh the request-bound view so native form posts also render their feedback.
  refresh();
  if (!account) return { feedback: { type: "error", text: loadError } };

  const { supabase, user, fullName: savedName } = account;
  const savedEmail = user.email ?? "";
  const fullName = readText(formData, "fullName").trim();
  const email = readText(formData, "email").trim().toLowerCase();
  const nameChanged = fullName !== savedName;
  const emailChanged = email !== savedEmail.toLowerCase();
  const values = { fullName, email };
  const errors: FieldErrors<keyof ProfileFields> = {};

  if (!fullName) errors.fullName = "Nama lengkap wajib diisi.";
  else if (nameChanged && Array.from(fullName).length > 120) {
    errors.fullName = "Nama lengkap maksimal 120 karakter.";
  }
  if (emailChanged) {
    if (!email) errors.email = "Email wajib diisi.";
    else if (email.length > 254 || !emailPattern.test(email)) {
      errors.email = "Masukkan alamat email yang valid.";
    }
  }
  if (errors.fullName || errors.email) return { values, errors };

  if (!nameChanged && !emailChanged) {
    return { values, feedback: { type: "success", text: "Profilmu sudah terbaru." } };
  }

  if (nameChanged) {
    const { data, error } = await supabase
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", user.id)
      .eq("is_active", true)
      .select("id")
      .maybeSingle();

    if (error || !data) {
      return {
        values,
        feedback: { type: "error", text: "Nama lengkap belum bisa disimpan. Coba lagi." },
      };
    }
  }

  if (emailChanged) {
    const { data, error } = await supabase.auth.updateUser({ email });
    if (error || !data.user) {
      let emailError = "Perubahan email belum berhasil. Coba lagi.";
      if (error?.code === "email_exists" || error?.code === "user_already_exists") {
        emailError = "Email ini sudah digunakan. Gunakan alamat email lain.";
      } else if (error?.code === "email_address_invalid" || error?.code === "email_address_not_authorized") {
        emailError = "Alamat email ini tidak bisa digunakan. Masukkan alamat email lain.";
      } else if (error?.status === 429) {
        emailError = rateLimitError;
      }
      return {
        values,
        errors: { email: emailError },
        feedback: nameChanged
          ? { type: "success", text: "Nama lengkap tersimpan. Periksa pesan pada kolom email." }
          : undefined,
      };
    }

    if (data.user.email?.toLowerCase() !== email) {
      return {
        values: { fullName, email: savedEmail },
        feedback: {
          type: "success",
          text: nameChanged
            ? "Nama lengkap tersimpan. Ikuti tautan verifikasi yang dikirim untuk mengubah email."
            : "Ikuti tautan verifikasi yang dikirim untuk mengubah email.",
        },
      };
    }
  }

  return { values, feedback: { type: "success", text: "Perubahan profil berhasil disimpan." } };
}

export async function updatePassword(
  _previous: PasswordState,
  formData: FormData,
): Promise<PasswordState> {
  const account = await getSettingsAccount();
  refresh();
  if (!account) return { feedback: { type: "error", text: loadError } };

  const currentPassword = readText(formData, "currentPassword");
  const password = readText(formData, "password");
  const confirmation = readText(formData, "confirmation");
  const errors: NonNullable<PasswordState["errors"]> = {};

  if (!currentPassword) errors.currentPassword = "Kata sandi saat ini wajib diisi.";
  if (!password.trim()) errors.password = "Kata sandi baru wajib diisi.";
  else if (Array.from(password).length < 8) errors.password = "Gunakan minimal 8 karakter.";
  else if (password === currentPassword) errors.password = "Gunakan kata sandi yang berbeda.";

  if (!confirmation) errors.confirmation = "Konfirmasi kata sandi wajib diisi.";
  else if (confirmation !== password) errors.confirmation = "Konfirmasi kata sandi tidak cocok.";
  if (errors.currentPassword || errors.password || errors.confirmation) return { errors };

  const { error } = await account.supabase.auth.updateUser({
    current_password: currentPassword,
    password,
  });

  if (error) {
    switch (error.code) {
      case "invalid_credentials":
        return { errors: { currentPassword: "Kata sandi saat ini tidak cocok." } };
      case "weak_password":
        return { errors: { password: "Kata sandi ini kurang kuat. Pilih kata sandi lain." } };
      case "same_password":
        return { errors: { password: "Gunakan kata sandi yang berbeda." } };
      case "reauthentication_needed":
      case "reauth_nonce_missing":
        return { feedback: { type: "error", text: "Masuk kembali untuk memperbarui kata sandi." } };
      default:
        return {
          feedback: {
            type: "error",
            text: error.status === 429
              ? rateLimitError
              : "Kata sandi belum bisa diperbarui. Coba lagi.",
          },
        };
    }
  }

  return { feedback: { type: "success", text: "Kata sandi berhasil diperbarui." } };
}

export async function signOut(): Promise<{ error?: string }> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return { error: "Belum bisa keluar dari akun. Coba lagi." };
  }

  (await cookies()).delete(REMEMBER_COOKIE);
  redirect(accountSettingsLoginPath);
}
