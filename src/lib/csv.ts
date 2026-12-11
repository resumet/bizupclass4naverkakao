/**
 * 엑셀 호환 CSV (UTF-8 BOM, CRLF).
 * CSV 수식 삽입(Formula Injection) 방지: = + - @ 탭/CR 로 시작하는 셀은 앞에 ' 를 붙인다.
 */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  const lines = [header, ...rows].map((r) => r.map(csvCell).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n";
}
