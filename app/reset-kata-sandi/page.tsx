import type { Metadata } from "next";
import { AuthFooter } from "@/components/auth/auth-footer";
import { AuthHeader } from "@/components/auth/auth-header";
import { PromoCard } from "@/components/auth/promo-card";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import "../login/login.css";
import "./reset-password.css";

export const metadata: Metadata = {
  title: "Tautan Reset Lama | Tempat.In",
  description: "Minta tautan pemulihan kata sandi Tempat.In yang baru.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function LegacyResetPasswordPage() {
  return (
    <div className="login-page reset-password-page">
      <AuthHeader />
      <main className="login-main">
        <div className="login-content-grid">
          <PromoCard />
          <ResetPasswordForm
            action={null}
            invalidMessage="Tautan reset lama tidak dapat digunakan lagi. Minta tautan baru agar proses reset tetap aman."
          />
        </div>
      </main>
      <AuthFooter />
    </div>
  );
}
