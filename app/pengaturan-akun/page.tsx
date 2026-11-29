import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthFooter } from "@/components/auth/auth-footer";
import { AuthHeader } from "@/components/auth/auth-header";
import { Icon } from "@/components/icon";
import {
  PasswordForm,
  ProfileForm,
  SignOutForm,
} from "@/components/auth/account-settings-forms";
import { accountSettingsPath, type AccountRole } from "@/lib/auth/roles";
import { getSettingsAccount } from "./account";
import "../login/login.css";
import "./account-settings.css";

export const metadata: Metadata = {
  title: "Pengaturan Akun | Tempat.In",
  description: "Kelola profil dan keamanan akun Tempat.In.",
};

const roleLabels: Record<AccountRole, string> = {
  pengguna: "Pengguna",
  mitra: "Mitra",
  admin: "Admin",
};

const explorePath = "/#cari-kafe";

export default function AccountSettingsPage() {
  return (
    <div className="account-page">
      <Suspense fallback={<main className="account-main"><p role="status">Memuat pengaturan akun…</p></main>}>
        <AccountSettings />
      </Suspense>
      <AuthFooter />
    </div>
  );
}

async function AccountSettings() {
  await connection();
  const account = await getSettingsAccount();

  if (!account) {
    return (
      <>
        <AuthHeader />
        <main className="account-main">
          <h1 className="account-heading">Pengaturan Akun</h1>
          <p className="account-error" role="alert">Profil akun belum bisa dimuat.</p>
          <a className="button button-outline account-secondary-button" href={accountSettingsPath}>Coba Lagi</a>
        </main>
      </>
    );
  }

  const { fullName, role, user } = account;
  const email = user.email ?? "";
  const name = fullName || email || "Akun Tempat.In";
  const initials = fullName
    ? fullName.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("")
    : Array.from(email).slice(0, 2).join("") || "TI";
  const avatar = initials.toLocaleUpperCase("id-ID");
  const roleLabel = roleLabels[role];
  const dashboardLabel = role === "pengguna" ? "Pemesanan Saya" : `Dashboard ${roleLabel}`;
  const dashboardIcon = role === "pengguna" ? "bag" : "home";
  const unavailable = `${dashboardLabel} belum tersedia`;

  return (
    <>
      <a className="skip-link" href="#konten">Lewati ke konten utama</a>
      <AuthHeader>
        <nav className="account-header-nav" aria-label="Navigasi utama">
          <Link href={explorePath}>Jelajah Tempat</Link>
          <span role="link" aria-disabled="true" aria-label={unavailable} title={unavailable}>{dashboardLabel}</span>
          <Link
            href={accountSettingsPath}
            className="account-avatar account-header-avatar"
            aria-label="Pengaturan Akun"
            aria-current="page"
          >
            <span aria-hidden="true">{avatar}</span>
          </Link>
        </nav>
      </AuthHeader>

      <main id="konten" tabIndex={-1} className="account-main">
        <div className="account-intro">
          <p className="account-breadcrumb">Akun / Pengaturan</p>
          <h1 className="account-heading">Pengaturan Akun</h1>
          <p>Biar akunmu selalu siap buat rencana berikutnya.</p>
        </div>

        <div className="account-layout">
          <aside className="account-panel account-sidebar" aria-label="Menu akun">
            <div className="account-identity account-sidebar-identity">
              <span className="account-avatar" aria-hidden="true">{avatar}</span>
              <div>
                <p className="account-name">{name}</p>
                <p className="account-muted">{roleLabel}</p>
              </div>
            </div>

            <nav className="account-sidebar-nav" aria-label="Navigasi akun">
              <Link href={accountSettingsPath} className="account-active-link" aria-current="page">
                <Icon name="user" /> Profil &amp; Keamanan
              </Link>
              <Link href={explorePath}><Icon name="cup" /> Jelajah Tempat</Link>
              <span role="link" aria-disabled="true" aria-label={unavailable} title={unavailable}>
                <Icon name={dashboardIcon} /> {dashboardLabel}
              </span>
            </nav>

            <div className="account-sidebar-footer"><SignOutForm /></div>
          </aside>

          <div className="account-panels">
            <section className="account-panel account-content-panel" aria-labelledby="profil">
              <h2 id="profil">Profil kamu</h2>
              <p className="account-description">Perbarui informasi dasar akunmu.</p>

              <div className="account-identity account-profile-identity">
                <span className="account-avatar" aria-hidden="true">{avatar}</span>
                <div>
                  <p className="account-name">{name}</p>
                  <p className="account-muted">Akun {roleLabel.toLowerCase()}</p>
                </div>
              </div>

              <ProfileForm key={user.id} fullName={fullName} email={email} pendingEmail={user.new_email} role={roleLabel} />
            </section>

            <section className="account-panel account-content-panel" aria-labelledby="keamanan">
              <h2 id="keamanan">Keamanan akun</h2>
              <p className="account-description">Gunakan kata sandi yang aman dan berbeda dari akun lain.</p>
              <PasswordForm key={user.id} />
              <p className="account-security-note">Kamu bisa memperbarui kata sandi kapan saja.</p>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
