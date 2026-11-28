import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const music =
    process.env.MUSIC_ENGINE_URL ||
    process.env.NEXT_PUBLIC_MUSIC_ENGINE_URL ||
    "http://127.0.0.1:3003";
  const qs = req.nextUrl.searchParams.toString();
  return NextResponse.redirect(`${music}/api/auth/audiomack/callback?${qs}`);
}
