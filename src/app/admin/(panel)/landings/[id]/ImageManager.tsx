"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/admin/client";
import { ACCEPT, uploadImage } from "@/components/admin/upload";

type Img = { id: string; url: string; alt: string; width: number | null; height: number | null };

export function ImageManager({ landingId, images, writable }: { landingId: string; images: Img[]; writable: boolean }) {
  const router = useRouter();
  const [list, setList] = useState(images);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const endpoint = `/api/admin/landings/${landingId}/images`;

  function move(i: number, d: -1 | 1) {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    setList(next);
    setDirty(true);
  }

  async function upload(files: FileList) {
    const errs: string[] = [];
    const arr = Array.from(files);
    for (let i = 0; i < arr.length; i++) {
      setBusy(`업로드 중 ${i + 1}/${arr.length}`);
      try {
        await uploadImage(endpoint, arr[i], { alt: "" });
      } catch (e) {
        errs.push(e instanceof Error ? e.message : `${arr[i].name}: 실패`);
      }
    }
    setErrors(errs);
    setBusy(null);
    router.refresh();
  }

  async function saveOrder() {
    setBusy("저장 중");
    try {
      await api("PATCH", endpoint, {
        order: list.map((i) => i.id),
        alts: Object.fromEntries(list.map((i) => [i.id, i.alt])),
      });
      setDirty(false);
      router.refresh();
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "저장 실패"]);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">상세 이미지 ({list.length})</h2>
        <span className="text-xs text-gray-500">위에서부터 순서대로 표시 · JPG/PNG/WebP, 파일당 15MB</span>
        {writable && (
          <div className="ml-auto flex gap-2">
            {dirty && (
              <button type="button" className="btn-primary" onClick={saveOrder} disabled={!!busy}>
                순서·대체텍스트 저장
              </button>
            )}
            <label className={`btn cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
              {busy ?? "+ 이미지 추가 (여러 장)"}
              <input
                type="file"
                accept={ACCEPT}
                multiple
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.length) upload(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        )}
      </div>
      {errors.length > 0 && (
        <ul className="list-disc pl-5 text-sm text-red-600">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {list.length === 0 && <p className="py-6 text-center text-sm text-gray-500">이미지가 없습니다.</p>}
      <ol className="space-y-3">
        {list.map((img, i) => (
          <li key={img.id} className="flex gap-3 rounded border border-gray-100 p-2">
            <span className="w-6 pt-1 text-center text-sm text-gray-400">{i + 1}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt={img.alt} className="h-28 w-20 rounded bg-gray-100 object-cover object-top" loading="lazy" />
            <div className="flex flex-1 flex-col gap-2">
              <label className="label">
                대체 텍스트 (이미지 내용 요약, 접근성)
                <input
                  className="input"
                  value={img.alt}
                  disabled={!writable}
                  maxLength={300}
                  onChange={(e) => {
                    const next = [...list];
                    next[i] = { ...img, alt: e.target.value };
                    setList(next);
                    setDirty(true);
                  }}
                />
              </label>
              <span className="text-xs text-gray-400">{img.width && img.height ? `${img.width}×${img.height}` : ""}</span>
            </div>
            {writable && (
              <div className="flex flex-col gap-1">
                <button type="button" className="btn px-2" onClick={() => move(i, -1)} disabled={i === 0} aria-label="위로">
                  ↑
                </button>
                <button type="button" className="btn px-2" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="아래로">
                  ↓
                </button>
                <button
                  type="button"
                  className="btn-danger px-2"
                  aria-label="삭제"
                  onClick={async () => {
                    if (!window.confirm("이미지를 삭제할까요?")) return;
                    await api("DELETE", `${endpoint}/${img.id}`);
                    router.refresh();
                  }}
                >
                  ✕
                </button>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
