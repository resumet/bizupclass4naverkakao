import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "./env";

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

/** IP 등 식별자를 로그/속도제한 키용으로 단방향 처리 */
export function hashIdentifier(input: string): string {
  return createHmac("sha256", env.sessionSecret).update(input).digest("hex").slice(0, 32);
}

export function hmacHex(secret: string, input: string): string {
  return createHmac("sha256", secret).update(input).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

const TID_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
export function randomTid(len = 8): string {
  const buf = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += TID_ALPHABET[buf[i] % TID_ALPHABET.length];
  return out;
}
