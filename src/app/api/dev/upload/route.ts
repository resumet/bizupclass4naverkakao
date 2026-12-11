import { promises as fs } from "node:fs";
import path from "node:path";
import { env, isProd } from "@/lib/env";
import { json } from "@/lib/http";
import { ALLOWED_MIME, MAX_IMAGE_BYTES, isValidKey, localFilePath, verifyLocalUploadToken } from "@/lib/storage";

/** 로컬 개발 전용 업로드 엔드포인트 (Supabase signed upload URL 대체) */
export async function PUT(req: Request) {
  if (isProd || env.storageDriver !== "local") return json({ error: "not_found" }, 404);
  const url = new URL(req.url);
  const key = url.searchParams.get("key") ?? "";
  const token = url.searchParams.get("token") ?? "";
  if (!isValidKey(key) || !verifyLocalUploadToken(key, token)) return json({ error: "forbidden" }, 403);
  const contentType = req.headers.get("content-type") ?? "";
  if (!ALLOWED_MIME[contentType]) return json({ error: "invalid_mime" }, 400);
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES) return json({ error: "too_large" }, 400);
  const p = localFilePath(key);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, buf);
  await fs.writeFile(p + ".meta.json", JSON.stringify({ size: buf.length, contentType }));
  return json({ ok: true });
}
