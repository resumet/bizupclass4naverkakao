"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type Props = {
  slug: string;
  defaultName: string;
  defaultPhone: string;
  nameLocked: boolean;
  phoneLocked: boolean;
  collectionNotice: string;
  privacyUrl: string;
  buttonColor: string;
  buttonTextColor: string;
};

export function ApplyForm(p: Props) {
  const router = useRouter();
  const [name, setName] = useState(p.defaultName);
  const [phone, setPhone] = useState(p.defaultPhone);
  const [privacy, setPrivacy] = useState(false);
  const [sms, setSms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inflight = useRef(false);

  const allRequired = privacy && sms;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (inflight.current) return; // 연속 클릭 방지 (서버에서도 중복 차단)
    setError(null);
    if (!allRequired) {
      setError("필수 항목에 동의해 주세요.");
      return;
    }
    inflight.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: p.slug, name, phone, consents: { privacy, sms, marketing } }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (res.ok || data.error === "duplicate") {
        router.replace(`/w/${p.slug}/done${data.error === "duplicate" ? "?already=1" : ""}`);
        return;
      }
      if (data.error === "session_expired") {
        router.replace(`/w/${p.slug}?notice=auth_failed`);
        return;
      }
      setError(data.message ?? "신청 중 오류가 발생했습니다.");
    } catch {
      setError("네트워크 오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      inflight.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-5" noValidate>
      <div className="space-y-3">
        <label className="label">
          이름
          <input
            className="input text-base"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={p.nameLocked}
            required
            maxLength={30}
            autoComplete="name"
          />
        </label>
        <label className="label">
          휴대전화번호
          <input
            className="input text-base"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={p.phoneLocked}
            required
            inputMode="tel"
            autoComplete="tel"
            placeholder="010-0000-0000"
          />
        </label>
        {(p.nameLocked || p.phoneLocked) && (
          <p className="text-xs text-gray-500">카카오 계정에서 제공된 정보입니다.</p>
        )}
      </div>

      <fieldset className="space-y-3 rounded-lg border border-gray-200 p-4">
        <legend className="px-1 text-sm font-semibold">약관 동의</legend>
        <label className="flex items-start gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={privacy && sms && marketing}
            onChange={(e) => {
              setPrivacy(e.target.checked);
              setSms(e.target.checked);
              setMarketing(e.target.checked);
            }}
          />
          전체 동의
        </label>
        <hr className="border-gray-100" />
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 size-4" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} />
          <span>
            <b className="text-red-600">[필수]</b> 개인정보 수집·이용 동의
          </span>
        </label>
        {p.collectionNotice && (
          <details className="ml-6 text-xs text-gray-600">
            <summary className="cursor-pointer">내용 보기</summary>
            <p className="mt-2 whitespace-pre-line">{p.collectionNotice}</p>
            {p.privacyUrl && (
              <a href={p.privacyUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block underline">
                개인정보처리방침 전문
              </a>
            )}
          </details>
        )}
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 size-4" checked={sms} onChange={(e) => setSms(e.target.checked)} />
          <span>
            <b className="text-red-600">[필수]</b> 웨비나 신청 확인·일정·입장 안내 문자 수신
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
          />
          <span>
            <b className="text-gray-500">[선택]</b> 광고성 정보(신규 웨비나·이벤트) 문자 수신
          </span>
        </label>
      </fieldset>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="block w-full rounded-xl py-4 text-lg font-bold disabled:opacity-60"
        style={{ backgroundColor: p.buttonColor, color: p.buttonTextColor }}
      >
        {busy ? "신청 중…" : "무료 신청 완료하기"}
      </button>
    </form>
  );
}
