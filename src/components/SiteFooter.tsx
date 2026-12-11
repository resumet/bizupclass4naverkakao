import { getSetting } from "@/lib/settings";

/** 공통 푸터 (환경설정 > 공통 푸터에서 관리) */
export async function SiteFooter() {
  const f = await getSetting("footer");
  const items: [string, string][] = (
    [
      ["상호", f.companyName],
      ["대표자", f.ceoName],
      ["사업자등록번호", f.bizNo],
      ["통신판매업신고", f.mailOrderNo],
      ["주소", f.address],
      ["연락처", f.phone],
      ["이메일", f.email],
    ] as [string, string][]
  ).filter(([, v]) => v);

  return (
    <footer className="bg-gray-100 px-5 py-8 text-xs leading-relaxed text-gray-500">
      <div className="mx-auto max-w-[640px] space-y-3">
        {(f.termsUrl || f.privacyUrl) && (
          <nav className="flex gap-4 font-medium text-gray-700">
            {f.termsUrl && (
              <a href={f.termsUrl} target="_blank" rel="noopener noreferrer">
                이용약관
              </a>
            )}
            {f.privacyUrl && (
              <a href={f.privacyUrl} target="_blank" rel="noopener noreferrer" className="font-bold">
                개인정보처리방침
              </a>
            )}
          </nav>
        )}
        {items.length > 0 && (
          <p className="flex flex-wrap gap-x-3 gap-y-1">
            {items.map(([k, v]) => (
              <span key={k}>
                {k}: {v}
              </span>
            ))}
          </p>
        )}
        {f.notice && <p className="whitespace-pre-line">{f.notice}</p>}
        {f.companyName && <p>© {f.companyName}</p>}
      </div>
    </footer>
  );
}
