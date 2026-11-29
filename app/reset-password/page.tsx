import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFooter } from "@/components/auth/auth-footer";
import { AuthHeader } from "@/components/auth/auth-header";
import { PromoCard } from "@/components/auth/promo-card";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { hasPasswordRecoverySession } from "@/lib/auth/password-recovery";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resetPassword } from "../reset-kata-sandi/actions";
import "../login/login.css";
import "../reset-kata-sandi/reset-password.css";

export const metadata: Metadata = {
  title: "Reset Kata Sandi | Tempat.In",
  description: "Buat kata sandi baru untuk akun Tempat.In kamu.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const invalidMessages: Record<string, string> = {
  "tautan-kedaluwarsa":
    "Tautan reset kata sandi sudah kedaluwarsa. Minta tautan baru untuk melanjutkan.",
  "tautan-lama":
    "Tautan reset lama tidak dapat digunakan lagi. Minta tautan baru agar proses reset tetap aman.",
  "layanan-tidak-tersedia":
    "Layanan reset kata sandi belum tersedia. Hubungi pengelola Tempat.In untuk bantuan.",
};

async function ResetPasswordPanel({
  searchParams,
}: Pick<PageProps<"/reset-password">, "searchParams">) {
  const { status } = await searchParams;
  const statusValue = typeof status === "string" ? status : "";
  const supabase = await createServerSupabaseClient(false);
  let recoveryReady = false;

  if (supabase && !statusValue) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    recoveryReady = Boolean(
      user &&
        session &&
        user.id === session.user.id &&
        (await hasPasswordRecoverySession(session)),
    );
  }

  const invalidMessage =
    invalidMessages[statusValue] ??
    "Tautan reset kata sandi tidak valid, sudah digunakan, atau sesi pemulihannya tidak tersedia.";

  return (
    <ResetPasswordForm
      action={recoveryReady ? resetPassword : null}
      invalidMessage={invalidMessage}
    />
  );
}

export default function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  return (
    <div className="login-page reset-password-page">
      <AuthHeader />
      <main className="login-main">
        <div className="login-content-grid">
          <PromoCard />
          <Suspense
            fallback={
              <div className="login-form-panel" role="status">
                Memuat formulir reset kata sandi…
              </div>
            }
          >
            <ResetPasswordPanel searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <AuthFooter />
    </div>
  );
}
