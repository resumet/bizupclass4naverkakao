import "server-only";
import { headers } from "next/headers";
import { env } from "./env";

/** 서버 컴포넌트에서 공개 URL 기준 origin */
export async function getOrigin(): Promise<string> {
  if (env.siteUrl) return env.siteUrl;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
