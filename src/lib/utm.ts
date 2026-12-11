export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export type UtmKey = (typeof UTM_KEYS)[number];

export type UtmSnapshot = Partial<Record<UtmKey, string>> & { tid?: string };

const MAX_LEN = 100;

/** 임의 파라미터 정제: 길이 제한, 제어문자 제거 */
function clean(v: string | null | undefined): string | undefined {
  if (!v) return undefined;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, MAX_LEN);
  return s === "" ? undefined : s;
}

/** URLSearchParams 등에서 UTM/tid 만 추출 */
export function extractUtm(params: URLSearchParams | Record<string, string | string[] | undefined>): UtmSnapshot {
  const get = (k: string): string | undefined => {
    if (params instanceof URLSearchParams) return params.get(k) ?? undefined;
    const v = params[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const out: UtmSnapshot = {};
  for (const k of UTM_KEYS) {
    const v = clean(get(k));
    if (v) out[k] = v;
  }
  const tid = get("tid");
  if (tid && /^[a-z0-9]{6,16}$/.test(tid)) out.tid = tid;
  return out;
}

export function utmToQuery(u: UtmSnapshot): string {
  const p = new URLSearchParams();
  if (u.tid) p.set("tid", u.tid);
  for (const k of UTM_KEYS) if (u[k]) p.set(k, u[k]!);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** 랜딩으로 되돌아가는 URL (유입 파라미터 유지 + 안내 코드) */
export function landingUrl(origin: string, slug: string, utm: UtmSnapshot, notice?: string): string {
  const p = new URLSearchParams(utmToQuery(utm).slice(1));
  if (notice) p.set("notice", notice);
  const q = p.toString();
  return `${origin}/w/${encodeURIComponent(slug)}${q ? `?${q}` : ""}`;
}

export function buildUtmUrl(
  origin: string,
  slug: string,
  link: { tid: string; utm_source: string; utm_medium: string; utm_campaign: string; utm_content?: string | null; utm_term?: string | null },
): string {
  return `${origin}/w/${slug}${utmToQuery({
    tid: link.tid,
    utm_source: link.utm_source,
    utm_medium: link.utm_medium,
    utm_campaign: link.utm_campaign,
    utm_content: link.utm_content ?? undefined,
    utm_term: link.utm_term ?? undefined,
  })}`;
}
