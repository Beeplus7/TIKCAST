import type { NextRequest } from "next/server";

/** Base URL browsers must use (nginx → music engine), never localhost. */
export function publicMusicEngineBase(req?: NextRequest): string {
  const fromEnv = process.env.NEXT_PUBLIC_MUSIC_ENGINE_URL?.replace(/\/$/, "");
  if (fromEnv && !fromEnv.includes("localhost")) return fromEnv;
  if (process.env.PUBLIC_BASE_URL) {
    return `${process.env.PUBLIC_BASE_URL.replace(/\/$/, "")}/engines/music`;
  }
  if (req) {
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const proto = req.headers.get("x-forwarded-proto") || "https";
    if (host && !host.includes("localhost")) {
      return `${proto}://${host}/engines/music`;
    }
  }
  return "https://tikcast.cloud/engines/music";
}