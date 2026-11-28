/** Browser calls nginx /engines/music — never localhost on end users' machines. */
export function musicApiBase(): string {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/engines/music`;
  }
  const fromEnv = process.env.NEXT_PUBLIC_MUSIC_ENGINE_URL?.replace(/\/$/, "");
  if (fromEnv && !fromEnv.includes("localhost")) return fromEnv;
  return "https://tikcast.cloud/engines/music";
}