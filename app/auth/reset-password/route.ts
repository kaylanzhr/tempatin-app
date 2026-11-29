import { NextResponse, type NextRequest } from "next/server";
import { markPasswordRecoverySession } from "@/lib/auth/password-recovery";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function resetPageUrl(request: NextRequest, status: string) {
  const url = new URL("/reset-password", request.url);
  url.searchParams.set("status", status);
  return url;
}

function callbackErrorStatus(request: NextRequest) {
  return request.nextUrl.searchParams.get("error_code") === "otp_expired"
    ? "tautan-kedaluwarsa"
    : "tautan-tidak-valid";
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const callbackError = searchParams.get("error");
  const code = searchParams.get("code");
  const flowId = searchParams.get("sb_flow_id");

  if (callbackError) {
    return NextResponse.redirect(resetPageUrl(request, callbackErrorStatus(request)));
  }

  if (!code || code.length > 2048) {
    return NextResponse.redirect(resetPageUrl(request, "tautan-tidak-valid"));
  }

  const supabase = await createServerSupabaseClient(false);
  if (!supabase) {
    return NextResponse.redirect(resetPageUrl(request, "layanan-tidak-tersedia"));
  }

  const { data, error } = await supabase.auth.exchangeCodeForSession(
    code,
    flowId ? { flowId } : undefined,
  );
  const exchangeData = data as typeof data & {
    redirectType?: string | null;
  };

  if (
    error ||
    exchangeData.redirectType !== "recovery" ||
    !data.session ||
    !data.user
  ) {
    if (data.session) await supabase.auth.signOut({ scope: "local" });
    return NextResponse.redirect(resetPageUrl(request, "tautan-tidak-valid"));
  }

  await markPasswordRecoverySession(data.session);
  return NextResponse.redirect(new URL("/reset-password", request.url));
}
