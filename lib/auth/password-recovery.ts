import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import type { Session } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const recoveryCookieName = "tempatin-password-recovery";
const recoveryMaxAge = 15 * 60;

function sessionFingerprint(session: Session) {
  let sessionId = "";

  try {
    const payload = JSON.parse(
      Buffer.from(session.access_token.split(".")[1], "base64url").toString("utf8"),
    ) as { session_id?: unknown };
    if (typeof payload.session_id === "string") sessionId = payload.session_id;
  } catch {
    // The verified session is still tied to its access token as a safe fallback.
  }

  return createHash("sha256")
    .update(`${session.user.id}:${sessionId || session.access_token}`)
    .digest("base64url");
}

export async function markPasswordRecoverySession(session: Session) {
  (await cookies()).set(recoveryCookieName, sessionFingerprint(session), {
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: recoveryMaxAge,
  });
}

export async function hasPasswordRecoverySession(session: Session) {
  const storedFingerprint = (await cookies()).get(recoveryCookieName)?.value;
  if (!storedFingerprint) return false;

  const expected = Buffer.from(sessionFingerprint(session));
  const received = Buffer.from(storedFingerprint);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export async function clearPasswordRecoverySession() {
  (await cookies()).set(recoveryCookieName, "", {
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
  });
}
