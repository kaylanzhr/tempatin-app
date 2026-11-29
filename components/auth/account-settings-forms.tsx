"use client";

import { useActionState, type ComponentProps } from "react";
import {
  signOut,
  updatePassword,
  updateProfile,
  type PasswordState,
  type ProfileState,
} from "@/app/pengaturan-akun/actions";
import { Icon } from "@/components/icon";
import { accountSettingsPath } from "@/lib/auth/roles";

const initialProfileState: ProfileState = {};
const initialPasswordState: PasswordState = {};

function Field({
  label,
  name,
  error,
  hint,
  ...inputProps
}: Omit<ComponentProps<"input">, "id" | "name"> & {
  label: string;
  name: string;
  error?: string;
  hint?: string;
}) {
  const errorId = error ? `${name}-error` : undefined;
  const hintId = hint ? `${name}-hint` : undefined;
  return (
    <div className="account-field">
      <label htmlFor={name}>{label}</label>
      <input
        {...inputProps}
        id={name}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={[errorId, hintId].filter(Boolean).join(" ") || undefined}
      />
      {error && <p id={errorId} className="account-inline-error" role="alert">{error}</p>}
      {hint && <p id={hintId} className="account-hint">{hint}</p>}
    </div>
  );
}

function Feedback({ feedback }: { feedback: ProfileState["feedback"] }) {
  if (!feedback) return null;
  const failed = feedback.type === "error";
  return <p className={failed ? "account-error" : "account-success"} role={failed ? "alert" : "status"}>{feedback.text}</p>;
}

export function ProfileForm({ fullName, email, pendingEmail, role }: {
  fullName: string;
  email: string;
  pendingEmail?: string;
  role: string;
}) {
  const [state, action, pending] = useActionState(updateProfile, initialProfileState, accountSettingsPath);

  return (
    <form action={action} noValidate aria-busy={pending}>
      <div className="account-fields">
        <Field
          label="Nama lengkap"
          name="fullName"
          autoComplete="name"
          defaultValue={state.values?.fullName ?? fullName}
          required
          readOnly={pending}
          error={state.errors?.fullName}
        />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state.values?.email ?? email}
          required={Boolean(email)}
          readOnly={pending}
          error={state.errors?.email}
          hint={pendingEmail ? `Menunggu verifikasi untuk ${pendingEmail}.` : undefined}
        />
      </div>

      <Feedback feedback={state.feedback} />
      <div className="account-form-footer">
        <p className="account-muted">Peran akun: {role}</p>
        <button type="submit" className="button button-primary account-primary-button" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan Perubahan"}
        </button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, initialPasswordState, accountSettingsPath);

  return (
    <details className="account-security-details" open={state.errors || state.feedback ? true : undefined}>
      <summary className="account-security-row">
        <Icon name="lock" />
        <span className="account-password-label">
          <strong>Kata sandi</strong>
          <span className="account-password-dots" aria-hidden="true">••••••••••••</span>
        </span>
        <span className="button button-outline account-secondary-button account-password-toggle">
          <span className="account-open-label">Ubah Kata Sandi</span>
          <span className="account-close-label">Tutup Formulir</span>
        </span>
      </summary>

      <form className="account-password-form" action={action} noValidate aria-busy={pending}>
        <div className="account-fields">
          <Field label="Kata sandi saat ini" name="currentPassword" type="password"
            autoComplete="current-password" required readOnly={pending} error={state.errors?.currentPassword} />
        </div>
        <div className="account-fields">
          <Field label="Kata sandi baru" name="password" type="password" autoComplete="new-password"
            required readOnly={pending} error={state.errors?.password} hint="Minimal 8 karakter." />
          <Field label="Konfirmasi kata sandi baru" name="confirmation" type="password" autoComplete="new-password"
            required readOnly={pending} error={state.errors?.confirmation} />
        </div>

        <Feedback feedback={state.feedback} />
        <div className="account-form-footer">
          <button type="submit" className="button button-primary account-primary-button" disabled={pending}>
            {pending ? "Menyimpan…" : "Simpan Kata Sandi"}
          </button>
        </div>
      </form>
    </details>
  );
}

export function SignOutForm() {
  const [state, action, pending] = useActionState(signOut, {});

  return (
    <form action={action} aria-busy={pending}>
      <button type="submit" className="account-sign-out" disabled={pending}>
        <Icon name="logout" /> {pending ? "Sedang keluar…" : "Keluar dari Akun"}
      </button>
      {state.error && <p className="account-inline-error" role="alert">{state.error}</p>}
    </form>
  );
}
