import { NextRequest, NextResponse } from "next/server";
import { publicMusicEngineBase } from "@/lib/music-engine-url";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const music = publicMusicEngineBase(req);
  const qs = req.nextUrl.searchParams.toString();
  return NextResponse.redirect(`${music}/api/auth/audiomack/callback?${qs}`);
}