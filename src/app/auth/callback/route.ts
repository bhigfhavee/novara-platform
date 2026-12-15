import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(new URL("/login?error=configuration", request.url));
  }

  const code = request.nextUrl.searchParams.get("code");

  // Keep confirmation on one fixed internal destination; ignore user-controlled
  // next parameters to prevent open redirects.
  const nextPath = "/home";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(nextPath, request.url));
  }

  return NextResponse.redirect(new URL("/login?error=callback&next=%2Fhome", request.url));
}
