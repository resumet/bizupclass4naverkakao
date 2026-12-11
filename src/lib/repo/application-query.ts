import "server-only";
import { db } from "../db";
import { kstDateStart } from "../time";

export const PAGE_SIZE = 50;

export type AppFilters = {
  webinarId: string; // "" = 전체
  landingId: string;
  utm: string; // utm_link_id | "direct" | ""
  from: string; // YYYY-MM-DD (KST)
  to: string;
  sms: string; // 상태 | "none" | ""
  status: string; // applied | cancelled | deleted | ""
  q: string;
  page: number;
};

const isUuid = (s: string | null | undefined) => !!s && /^[0-9a-f-]{36}$/.test(s);
const SMS = ["pending", "requested", "delivered", "failed", "unknown", "cancelled", "none"];

export function parseFilters(sp: URLSearchParams | Record<string, string | undefined>): AppFilters {
  const get = (k: string) => (sp instanceof URLSearchParams ? sp.get(k) : sp[k]) ?? "";
  const ymd = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "");
  return {
    webinarId: isUuid(get("webinar")) ? get("webinar") : "",
    landingId: isUuid(get("landing")) ? get("landing") : "",
    utm: get("utm") === "direct" || isUuid(get("utm")) ? get("utm") : "",
    from: ymd(get("from")),
    to: ymd(get("to")),
    sms: SMS.includes(get("sms")) ? get("sms") : "",
    status: ["applied", "cancelled", "deleted"].includes(get("status")) ? get("status") : "",
    q: get("q").trim().slice(0, 50),
    page: Math.max(1, Math.min(10000, Number(get("page")) || 1)),
  };
}

export function filtersToQuery(f: Partial<AppFilters>): string {
  const p = new URLSearchParams();
  const map: Record<string, string | number | undefined> = {
    webinar: f.webinarId,
    landing: f.landingId,
    utm: f.utm,
    from: f.from,
    to: f.to,
    sms: f.sms,
    status: f.status,
    q: f.q,
  };
  for (const [k, v] of Object.entries(map)) if (v) p.set(k, String(v));
  return p.toString();
}

/** 필터 조건 → SQL 조건 조각 (목록/내보내기 공통) */
function where(f: AppFilters) {
  const sql = db();
  const conds = [sql`true`];
  if (f.webinarId) conds.push(sql`a.webinar_id = ${f.webinarId}`);
  if (f.landingId) conds.push(sql`a.landing_id = ${f.landingId}`);
  if (f.utm === "direct") conds.push(sql`a.utm_link_id is null and a.utm_source is null`);
  else if (f.utm) conds.push(sql`a.utm_link_id = ${f.utm}`);
  const from = kstDateStart(f.from);
  if (from) conds.push(sql`a.applied_at >= ${from}`);
  const to = kstDateStart(f.to);
  if (to) conds.push(sql`a.applied_at < ${new Date(to.getTime() + 86400_000)}`);
  if (f.status) conds.push(sql`a.status = ${f.status}`);
  if (f.sms === "none") conds.push(sql`m.status is null`);
  else if (f.sms) conds.push(sql`m.status = ${f.sms}`);
  if (f.q) {
    const digits = f.q.replace(/\D/g, "");
    const like = `%${f.q.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
    conds.push(
      digits.length >= 4
        ? sql`(a.name ilike ${like} or a.phone like ${"%" + digits + "%"})`
        : sql`a.name ilike ${like}`,
    );
  }
  return conds.reduce((acc, c) => sql`${acc} and ${c}`);
}

export type AppRow = {
  id: string;
  applied_at: Date;
  name: string | null;
  phone: string | null;
  status: string;
  webinar_title: string;
  landing_name: string;
  landing_slug: string;
  tid: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  utm_label: string | null;
  sms_status: string | null;
  sms_error: string | null;
  privacy_agreed: boolean | null;
  marketing_agreed: boolean | null;
};

function baseQuery(f: AppFilters) {
  const sql = db();
  return sql`
    from applications a
    join webinars w on w.id = a.webinar_id
    join landing_pages l on l.id = a.landing_id
    left join utm_links u on u.id = a.utm_link_id
    left join lateral (
      select status, error_code from sms_messages sm where sm.application_id = a.id order by sm.created_at desc limit 1
    ) m on true
    where ${where(f)}
  `;
}

const COLUMNS = () => db()`
  a.id, a.applied_at, a.name, a.phone, a.status, w.title as webinar_title, l.name as landing_name, l.slug as landing_slug,
  a.tid, a.utm_source, a.utm_medium, a.utm_campaign, a.utm_content, a.utm_term, u.label as utm_label,
  m.status as sms_status, m.error_code as sms_error,
  (select bool_or(agreed) from consents c where c.application_id = a.id and c.purpose = 'privacy_collection') as privacy_agreed,
  (select bool_or(agreed) from consents c where c.application_id = a.id and c.purpose = 'marketing') as marketing_agreed
`;

export async function listApplications(f: AppFilters) {
  const sql = db();
  const [{ total }] = await sql`select count(*)::int as total ${baseQuery(f)}`;
  const rows = await sql<AppRow[]>`
    select ${COLUMNS()} ${baseQuery(f)}
    order by a.applied_at desc
    limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`;
  return { total: total as number, rows };
}

export async function exportApplications(f: AppFilters, max = 50000) {
  return db()<AppRow[]>`select ${COLUMNS()} ${baseQuery(f)} order by a.applied_at desc limit ${max}`;
}
