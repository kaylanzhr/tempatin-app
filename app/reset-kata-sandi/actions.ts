"use server";

import { redirect } from "next/navigation";

import {
  isAuthRetryableFetchError,
  isAuthSessionMissingError,
} from "@supabase/supabase-js";
import {
  clearPasswordRecoverySession,
  hasPasswordRecoverySession,
} from "@/lib/auth/password-recovery";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { validatePasswords, type PasswordErrors } from "./validation";

export type ResetPasswordState = {
  errors?: PasswordErrors;
  message?: string;
  invalidLink?: boolean;
  success?: boolean;
};

const retryMessage = "Kata sandi belum bisa disimpan. Coba lagi sebentar.";

export async function resetPassword(
  _previousState: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const { password, errors } = validatePasswords(formData);
  if (Object.keys(errors).length) return { errors };

  const supabase = await createServerSupabaseClient(false);
  if (!supabase) {
    return {
      message:
        "Layanan reset kata sandi belum tersedia. Hubungi pengelola Tempat.In.",
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (
    !user ||
    !session ||
    user.id !== session.user.id ||
    !(await hasPasswordRecoverySession(session))
  ) {
    await clearPasswordRecoverySession();
    return { invalidLink: true };
  }

  const { data: updated, error: updateError } =
    await supabase.auth.updateUser({ password });

  if (isAuthSessionMissingError(updateError) || updateError?.status === 401) {
    await clearPasswordRecoverySession();
    return { invalidLink: true };
  }
  if (updateError?.code === "same_password") {
    return {
      errors: {
        password: "Pilih kata sandi yang berbeda dari kata sandi sebelumnya.",
      },
    };
  }
  if (updateError?.code === "weak_password") {
    return {
      errors: {
        password: "Kata sandi ini terlalu lemah. Coba kata sandi yang lebih kuat.",
      },
    };
  }
  if (isAuthRetryableFetchError(updateError) || updateError?.status === 429) {
    return { message: retryMessage };
  }
  if (updateError || !updated.user) return { message: retryMessage };

  await clearPasswordRecoverySession();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?status=password-diperbarui");
}
