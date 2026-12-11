"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/admin/client";

function useSave(key: string) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(value: unknown) {
    setBusy(true);
    setMsg(null);
    try {
      await api("PUT", "/api/admin/settings", { key, value });
      setMsg({ ok: true, text: "저장했습니다." });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "저장 실패" });
    } finally {
      setBusy(false);
    }
  }
  return { msg, busy, save };
}

function Msg({ msg }: { msg: { ok: boolean; text: string } | null }) {
  return msg ? <p className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p> : null;
}

type Footer = {
  companyName: string;
  ceoName: string;
  bizNo: string;
  mailOrderNo: string;
  address: string;
  phone: string;
  email: string;
  notice: string;
  termsUrl: string;
  privacyUrl: string;
};

export function FooterForm({ initial, writable }: { initial: Footer; writable: boolean }) {
  const [v, setV] = useState(initial);
  const { msg, busy, save } = useSave("footer");
  const field = (k: keyof Footer, label: string, ph = "") => (
    <label className="label">
      {label}
      <input className="input" value={v[k]} placeholder={ph} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
    </label>
  );
  return (
    <form
      className="card space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        save(v);
      }}
    >
      <h2 className="font-semibold">공통 푸터</h2>
      <p className="text-xs text-gray-500">모든 랜딩·신청·완료 화면 하단에 표시됩니다. 실제 사업자 정보와 동일하게 입력하세요.</p>
      <fieldset disabled={!writable || busy} className="grid gap-3 md:grid-cols-2">
        {field("companyName", "상호")}
        {field("ceoName", "대표자")}
        {field("bizNo", "사업자등록번호", "000-00-00000")}
        {field("mailOrderNo", "통신판매업 신고번호")}
        {field("address", "주소")}
        {field("phone", "연락처")}
        {field("email", "이메일")}
        <div />
        {field("termsUrl", "이용약관 URL", "https://")}
        {field("privacyUrl", "개인정보처리방침 URL", "https://")}
        <label className="label md:col-span-2">
          필수 고지 문구
          <textarea className="input min-h-20" value={v.notice} onChange={(e) => setV({ ...v, notice: e.target.value })} />
        </label>
      </fieldset>
      <Msg msg={msg} />
      {writable && (
        <button className="btn-primary" disabled={busy}>
          저장
        </button>
      )}
    </form>
  );
}

type Privacy = { policyVersion: string; retentionDays: number; collectionNotice: string };

export function PrivacyForm({ initial, writable }: { initial: Privacy; writable: boolean }) {
  const [v, setV] = useState(initial);
  const { msg, busy, save } = useSave("privacy");
  return (
    <form
      className="card space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        save({ ...v, retentionDays: Number(v.retentionDays) || 0 });
      }}
    >
      <h2 className="font-semibold">개인정보 보존 정책 · 동의 문구</h2>
      <fieldset disabled={!writable || busy} className="grid gap-3 md:grid-cols-2">
        <label className="label">
          동의 정책 버전 <span className="font-normal text-gray-500">(문구 변경 시 갱신 → 동의 기록에 저장)</span>
          <input className="input" value={v.policyVersion} onChange={(e) => setV({ ...v, policyVersion: e.target.value })} />
        </label>
        <label className="label">
          보존 기간(일) <span className="font-normal text-gray-500">웨비나 개최일 기준, 0 = 자동 파기 안 함</span>
          <input
            type="number"
            min={0}
            max={3650}
            className="input"
            value={v.retentionDays}
            onChange={(e) => setV({ ...v, retentionDays: Number(e.target.value) })}
          />
        </label>
        <label className="label md:col-span-2">
          개인정보 수집·이용 동의 안내 (신청 화면에 표시)
          <textarea
            className="input min-h-32"
            value={v.collectionNotice}
            onChange={(e) => setV({ ...v, collectionNotice: e.target.value })}
          />
        </label>
      </fieldset>
      <p className="text-xs text-gray-500">
        보존 기간이 지나면 크론 작업이 이름·전화번호·문자 본문을 파기합니다. 법적 근거와 목적에 맞게 운영자가 확정하세요.
      </p>
      <Msg msg={msg} />
      {writable && (
        <button className="btn-primary" disabled={busy}>
          저장
        </button>
      )}
    </form>
  );
}

export function SmsForm({ initial, writable }: { initial: { testAllowedNumbers: string[] }; writable: boolean }) {
  const [numbers, setNumbers] = useState(initial.testAllowedNumbers.join("\n"));
  const [testPhone, setTestPhone] = useState(initial.testAllowedNumbers[0] ?? "");
  const [testText, setTestText] = useState("[ATOZ] 문자 발송 테스트입니다.");
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const { msg, busy, save } = useSave("sms");
  return (
    <div className="card space-y-3">
      <h2 className="font-semibold">문자 테스트 발송</h2>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          save({
            testAllowedNumbers: numbers
              .split(/[\s,]+/)
              .map((s) => s.replace(/\D/g, ""))
              .filter(Boolean),
          });
        }}
      >
        <label className="label">
          테스트 허용 번호 (줄바꿈 구분, 최대 20개)
          <textarea className="input min-h-20 font-mono" value={numbers} onChange={(e) => setNumbers(e.target.value)} disabled={!writable} />
        </label>
        <Msg msg={msg} />
        {writable && (
          <button className="btn" disabled={busy}>
            허용 번호 저장
          </button>
        )}
      </form>
      {writable && (
        <form
          className="flex flex-wrap items-end gap-2 border-t border-gray-100 pt-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setTestMsg(null);
            try {
              const r = await api<{ status: string; error_code?: string; error_message?: string }>("POST", "/api/admin/sms/test", {
                phone: testPhone,
                text: testText,
              });
              setTestMsg(`결과: ${r.status}${r.error_code ? ` (${r.error_code} ${r.error_message ?? ""})` : ""}`);
            } catch (ex) {
              setTestMsg(ex instanceof Error ? ex.message : "실패");
            }
          }}
        >
          <label className="label">
            수신번호
            <input className="input w-40" value={testPhone} onChange={(e) => setTestPhone(e.target.value)} />
          </label>
          <label className="label flex-1">
            내용
            <input className="input" value={testText} onChange={(e) => setTestText(e.target.value)} maxLength={1000} />
          </label>
          <button className="btn-primary">테스트 발송</button>
          {testMsg && <p className="w-full text-sm">{testMsg}</p>}
        </form>
      )}
    </div>
  );
}

type AdminRow = { id: string; loginId: string; name: string; role: string; roleLabel: string; active: boolean; lastLogin: string };

export function AdminsManager({ admins, me }: { admins: AdminRow[]; me: string }) {
  const router = useRouter();
  const [form, setForm] = useState({ loginId: "", name: "", role: "manager", password: "" });
  const [err, setErr] = useState<string | null>(null);

  async function act(id: string, body: unknown) {
    try {
      await api("PATCH", `/api/admin/admins/${id}`, body);
      router.refresh();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "실패");
    }
  }

  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">관리자 계정 및 권한</h2>
      <p className="text-xs text-gray-500">
        최고관리자: 전체 + 설정·계정·개인정보 삭제 / 운영자: 콘텐츠 관리, 개인정보 열람·내보내기·정정·재발송 / 조회자: 콘텐츠 조회(개인정보 마스킹)
      </p>
      <table className="table">
        <thead>
          <tr>
            <th>아이디</th>
            <th>이름</th>
            <th>권한</th>
            <th>상태</th>
            <th>최근 로그인</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {admins.map((a) => (
            <tr key={a.id}>
              <td className="font-mono">{a.loginId}</td>
              <td>
                {a.name}
                {a.id === me && <span className="ml-1 text-xs text-gray-400">(나)</span>}
              </td>
              <td>
                <select className="input w-32" value={a.role} onChange={(e) => act(a.id, { role: e.target.value })}>
                  <option value="owner">최고관리자</option>
                  <option value="manager">운영자</option>
                  <option value="viewer">조회자</option>
                </select>
              </td>
              <td>{a.active ? "활성" : <span className="text-gray-400">비활성</span>}</td>
              <td className="whitespace-nowrap">{a.lastLogin}</td>
              <td className="space-x-1 text-right whitespace-nowrap">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    const pw = window.prompt("새 비밀번호 (10자 이상, 영문+숫자)");
                    if (pw) act(a.id, { password: pw });
                  }}
                >
                  비밀번호 변경
                </button>
                {a.id !== me && (
                  <button type="button" className="btn" onClick={() => act(a.id, { active: !a.active })}>
                    {a.active ? "비활성화" : "활성화"}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form
        className="flex flex-wrap items-end gap-2 border-t border-gray-100 pt-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr(null);
          try {
            await api("POST", "/api/admin/admins", form);
            setForm({ loginId: "", name: "", role: "manager", password: "" });
            router.refresh();
          } catch (ex) {
            setErr(ex instanceof Error ? ex.message : "실패");
          }
        }}
      >
        <label className="label">
          아이디
          <input className="input w-36" value={form.loginId} onChange={(e) => setForm({ ...form, loginId: e.target.value })} required />
        </label>
        <label className="label">
          이름
          <input className="input w-32" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </label>
        <label className="label">
          권한
          <select className="input w-32" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="owner">최고관리자</option>
            <option value="manager">운영자</option>
            <option value="viewer">조회자</option>
          </select>
        </label>
        <label className="label">
          초기 비밀번호
          <input
            type="password"
            className="input w-44"
            value={form.password}
            autoComplete="new-password"
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
        </label>
        <button className="btn-primary">관리자 추가</button>
        {err && <p className="w-full text-sm text-red-600">{err}</p>}
      </form>
    </section>
  );
}
