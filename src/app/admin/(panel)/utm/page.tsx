import { Suspense } from "react";
import { db } from "@/lib/db";
import { can, requireAdminPage } from "@/lib/admin-auth";
import { getOrigin } from "@/lib/origin";
import { buildUtmUrl } from "@/lib/utm";
import { QuerySelect } from "@/components/admin/QuerySelect";
import { UtmManager } from "./UtmManager";

export const metadata = { title: "UTM 링크" };

export default async function UtmPage({ searchParams }: { searchParams: Promise<{ landing?: string; archived?: string }> }) {
  const admin = await requireAdminPage();
  const sp = await searchParams;
  const sql = db();
  const landings = await sql`
    select l.id, l.name, l.slug, w.title as webinar_title from landing_pages l join webinars w on w.id = l.webinar_id
     where l.status <> 'archived' or l.id::text = ${sp.landing ?? ""}
     order by w.starts_at desc, l.created_at`;
  const landingId = landings.some((l) => l.id === sp.landing) ? sp.landing! : "";
  const showArchived = sp.archived === "1";
  const origin = await getOrigin();

  const links = await sql`
    select u.*, l.slug, l.name as landing_name,
      (select count(*)::int from applications a where a.utm_link_id = u.id and a.status = 'applied') as applicant_count
      from utm_links u join landing_pages l on l.id = u.landing_id
     where ${landingId ? sql`u.landing_id = ${landingId}` : sql`true`}
       and ${showArchived ? sql`true` : sql`u.archived_at is null`}
     order by l.created_at, u.created_at desc
     limit 500`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">UTM 링크</h1>
        <Suspense>
          <QuerySelect
            name="landing"
            value={landingId}
            allLabel="전체 랜딩"
            options={landings.map((l) => ({ value: l.id, label: `${l.webinar_title} › ${l.name} (/w/${l.slug})` }))}
          />
          <QuerySelect
            name="archived"
            value={showArchived ? "1" : ""}
            options={[
              { value: "", label: "사용 중만" },
              { value: "1", label: "보관 포함" },
            ]}
          />
        </Suspense>
      </div>
      <UtmManager
        writable={can(admin, "content:write")}
        landingId={landingId}
        landings={landings.map((l) => ({ id: l.id, label: `${l.webinar_title} › ${l.name}` }))}
        links={links.map((u) => ({
          id: u.id,
          landingId: u.landing_id,
          landingName: u.landing_name,
          tid: u.tid,
          label: u.label,
          utm_source: u.utm_source,
          utm_medium: u.utm_medium,
          utm_campaign: u.utm_campaign,
          utm_content: u.utm_content ?? "",
          utm_term: u.utm_term ?? "",
          archived: !!u.archived_at,
          applicantCount: u.applicant_count,
          url: buildUtmUrl(origin, u.slug, u as never),
        }))}
      />
    </div>
  );
}
