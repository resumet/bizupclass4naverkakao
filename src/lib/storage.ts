import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { promises as fs } from "node:fs";
import path from "node:path";
import { env, isProd } from "./env";
import { hmacHex, safeEqual } from "./crypto";
import { ApiError } from "./http";

export const BUCKET = "landing-images";
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

let client: SupabaseClient | null = null;
function supabase(): SupabaseClient {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new ApiError(500, "storage_not_configured", "Supabase Storage 환경변수가 설정되지 않았습니다.");
  }
  client ??= createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

// ───────── 로컬 개발용 드라이버 (.data/uploads) ─────────
const LOCAL_DIR = path.join(process.cwd(), ".data", "uploads");
function assertLocalAllowed() {
  if (isProd) throw new ApiError(500, "storage_not_configured", "운영 환경에서는 Supabase Storage 가 필요합니다.");
}
function localToken(key: string) {
  return hmacHex(env.sessionSecret, `upload:${key}`);
}
export function verifyLocalUploadToken(key: string, token: string) {
  return safeEqual(localToken(key), token);
}
export function localFilePath(key: string) {
  const p = path.normalize(path.join(LOCAL_DIR, key));
  if (!p.startsWith(LOCAL_DIR)) throw new ApiError(400, "bad_key");
  return p;
}

/** 저장 키 형식 검증 (경로 조작 방지) */
export function isValidKey(key: string) {
  return /^(landings|webinars)\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(key);
}

export function validateUploadRequest(contentType: string, size: number): string {
  const ext = ALLOWED_MIME[contentType];
  if (!ext) throw new ApiError(400, "invalid_mime", "JPG, PNG, WebP 이미지만 업로드할 수 있습니다.");
  if (!Number.isFinite(size) || size <= 0 || size > MAX_IMAGE_BYTES) {
    throw new ApiError(400, "too_large", "이미지는 파일당 15MB 이하만 업로드할 수 있습니다.");
  }
  return ext;
}

/** 브라우저가 직접 업로드할 수 있는 1회용 URL 발급 (Vercel 함수 본문 크기 제한 회피) */
export async function createUploadTarget(key: string): Promise<{ uploadUrl: string; method: "PUT" }> {
  if (env.storageDriver === "local") {
    assertLocalAllowed();
    return {
      uploadUrl: `/api/dev/upload?key=${encodeURIComponent(key)}&token=${localToken(key)}`,
      method: "PUT",
    };
  }
  const { data, error } = await supabase().storage.from(BUCKET).createSignedUploadUrl(key);
  if (error || !data) throw new ApiError(500, "storage_error", "업로드 URL 발급에 실패했습니다.");
  return { uploadUrl: data.signedUrl, method: "PUT" };
}

/** 업로드 완료 후 실제 객체의 크기/MIME 재검증 */
export async function verifyUploadedObject(key: string): Promise<{ size: number; contentType: string }> {
  if (env.storageDriver === "local") {
    assertLocalAllowed();
    const meta = await fs.readFile(localFilePath(key) + ".meta.json", "utf8").catch(() => null);
    if (!meta) throw new ApiError(400, "not_uploaded", "업로드된 파일을 찾을 수 없습니다.");
    const m = JSON.parse(meta) as { size: number; contentType: string };
    return checkMeta(m.size, m.contentType, key);
  }
  const { data, error } = await supabase().storage.from(BUCKET).info(key);
  if (error || !data) throw new ApiError(400, "not_uploaded", "업로드된 파일을 찾을 수 없습니다.");
  return checkMeta(Number(data.size ?? 0), String(data.contentType ?? ""), key);
}

async function checkMeta(size: number, contentType: string, key: string) {
  if (!ALLOWED_MIME[contentType] || size <= 0 || size > MAX_IMAGE_BYTES) {
    await removeObjects([key]);
    throw new ApiError(400, "invalid_file", "허용되지 않은 파일이라 삭제했습니다.");
  }
  return { size, contentType };
}

export async function removeObjects(keys: string[]) {
  if (keys.length === 0) return;
  if (env.storageDriver === "local") {
    if (isProd) return;
    await Promise.all(
      keys.flatMap((k) => [fs.rm(localFilePath(k), { force: true }), fs.rm(localFilePath(k) + ".meta.json", { force: true })]),
    );
    return;
  }
  await supabase().storage.from(BUCKET).remove(keys);
}

/** 공개 이미지 URL */
export function publicImageUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  if (env.storageDriver === "local") return `/api/dev/files/${key}`;
  return `${env.supabaseUrl}/storage/v1/object/public/${BUCKET}/${key}`;
}

/** 복제 시 객체 복사 (원본 삭제와 독립적으로 유지) */
export async function copyObject(from: string, to: string) {
  if (env.storageDriver === "local") {
    assertLocalAllowed();
    await fs.mkdir(path.dirname(localFilePath(to)), { recursive: true });
    await fs.copyFile(localFilePath(from), localFilePath(to));
    await fs.copyFile(localFilePath(from) + ".meta.json", localFilePath(to) + ".meta.json");
    return;
  }
  const { error } = await supabase().storage.from(BUCKET).copy(from, to);
  if (error) throw new ApiError(500, "storage_error", "이미지 복사에 실패했습니다.");
}
