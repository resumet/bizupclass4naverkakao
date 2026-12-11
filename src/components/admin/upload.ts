"use client";

import { api } from "./client";

export const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX = 15 * 1024 * 1024;

export function readImageSize(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

/**
 * 1) 서버에 업로드 URL 요청(형식/용량 검증) → 2) 저장소로 직접 PUT → 3) 서버에 등록(실제 객체 재검증)
 */
export async function uploadImage(endpoint: string, file: File, extra: Record<string, unknown> = {}) {
  if (!ACCEPT.split(",").includes(file.type)) throw new Error(`${file.name}: JPG, PNG, WebP 만 가능합니다.`);
  if (file.size > MAX) throw new Error(`${file.name}: 15MB 이하만 가능합니다.`);
  const size = await readImageSize(file);
  if (!size) throw new Error(`${file.name}: 이미지를 읽을 수 없습니다.`);
  const sign = await api<{ key: string; uploadUrl: string; method: string }>("POST", endpoint, {
    action: "sign",
    contentType: file.type,
    size: file.size,
  });
  const put = await fetch(sign.uploadUrl, {
    method: sign.method,
    headers: { "Content-Type": file.type, "x-upsert": "false" },
    body: file,
  });
  if (!put.ok) throw new Error(`${file.name}: 업로드 실패 (${put.status})`);
  await api("POST", endpoint, { action: "register", key: sign.key, ...size, ...extra });
}
