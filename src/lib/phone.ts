/** 한국 휴대전화번호 정규화: "+82 10-1234-5678", "010-1234-5678" → "01012345678" */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let s = input.replace(/[^0-9+]/g, "");
  if (s.startsWith("+82")) s = "0" + s.slice(3).replace(/^0/, "");
  s = s.replace(/\D/g, "");
  return /^01[016789]\d{7,8}$/.test(s) ? s : null;
}

export function formatPhone(p: string | null | undefined): string {
  if (!p) return "";
  if (p.length === 11) return `${p.slice(0, 3)}-${p.slice(3, 7)}-${p.slice(7)}`;
  if (p.length === 10) return `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`;
  return p;
}

export function maskPhone(p: string | null | undefined): string {
  if (!p) return "";
  const parts = formatPhone(p).split("-");
  if (parts.length === 3) return `${parts[0]}-${"*".repeat(parts[1].length)}-${parts[2]}`;
  return p.slice(0, 3) + "****";
}

export function maskName(n: string | null | undefined): string {
  if (!n) return "";
  if (n.length <= 1) return "*";
  if (n.length === 2) return n[0] + "*";
  return n[0] + "*".repeat(n.length - 2) + n[n.length - 1];
}
