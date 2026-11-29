/** Browser calls nginx /engines/obs — never localhost on end users' machines. */
export function obsApiBase(): string {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/engines/obs`;
  }
  const fromEnv = process.env.NEXT_PUBLIC_OBS_CONTROLLER_URL?.replace(/\/$/, "");
  if (fromEnv && !fromEnv.includes("localhost")) return fromEnv;
  return "https://tikcast.cloud/engines/obs";
}