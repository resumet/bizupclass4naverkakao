"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/admin/client";
import { ACCEPT, uploadImage } from "@/components/admin/upload";

export function WebinarImage({ id, url, writable }: { id: string; url: string | null; writable: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const endpoint = `/api/admin/webinars/${id}/image`;

  return (
    <div className="card flex flex-wrap items-center gap-4">
      <div className="flex h-24 w-40 items-center justify-center overflow-hidden rounded bg-gray-100 text-xs text-gray-400">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt="대표 이미지" className="h-full w-full object-cover" /> : "대표 이미지 없음"}
      </div>
      {writable && (
        <div className="space-y-2">
          <label className="btn cursor-pointer">
            {busy ? "업로드 중…" : url ? "대표 이미지 변경" : "대표 이미지 업로드"}
            <input
              type="file"
              accept={ACCEPT}
              className="sr-only"
              disabled={busy}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setBusy(true);
                setErr(null);
                try {
                  await uploadImage(endpoint, f);
                  router.refresh();
                } catch (ex) {
                  setErr(ex instanceof Error ? ex.message : "업로드 실패");
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          {url && (
            <button
              type="button"
              className="btn ml-2"
              onClick={async () => {
                await api("POST", endpoint, { action: "remove" });
                router.refresh();
              }}
            >
              삭제
            </button>
          )}
          <p className="text-xs text-gray-500">JPG/PNG/WebP, 15MB 이하</p>
          {err && <p className="text-xs text-red-600">{err}</p>}
        </div>
      )}
    </div>
  );
}
