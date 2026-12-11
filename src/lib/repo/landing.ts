import "server-only";
import { db } from "../db";
import { publicImageUrl } from "../storage";

export type PublicLanding = {
  id: string;
  slug: string;
  name: string;
  status: string;
  headline: string | null;
  show_title: boolean;
  show_datetime: boolean;
  button_text: string;
  button_color: string;
  button_text_color: string;
  sticky_button: boolean;
  webinar: {
    id: string;
    title: string;
    instructor: string;
    starts_at: Date;
    recruitment_start: Date;
    recruitment_end: Date;
    status: string;
    chat_url: string | null;
    completion_text: string;
    image_url: string | null;
  };
  images: { id: string; url: string; alt: string; width: number | null; height: number | null }[];
};

export async function getLandingBySlug(slug: string): Promise<PublicLanding | null> {
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return null;
  const sql = db();
  const rows = await sql`
    select l.*, w.id as w_id, w.title, w.instructor, w.starts_at, w.recruitment_start, w.recruitment_end,
           w.status as w_status, w.chat_url, w.completion_text, w.image_key
      from landing_pages l join webinars w on w.id = l.webinar_id
     where l.slug = ${slug}
  `;
  const r = rows[0];
  if (!r) return null;
  const imgs = await sql`
    select id, storage_key, alt_text, width, height from landing_images
     where landing_id = ${r.id} order by sort_order, created_at
  `;
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    status: r.status,
    headline: r.headline,
    show_title: r.show_title,
    show_datetime: r.show_datetime,
    button_text: r.button_text,
    button_color: r.button_color,
    button_text_color: r.button_text_color,
    sticky_button: r.sticky_button,
    webinar: {
      id: r.w_id,
      title: r.title,
      instructor: r.instructor,
      starts_at: r.starts_at,
      recruitment_start: r.recruitment_start,
      recruitment_end: r.recruitment_end,
      status: r.w_status,
      chat_url: r.chat_url,
      completion_text: r.completion_text,
      image_url: publicImageUrl(r.image_key),
    },
    images: imgs.map((i) => ({
      id: i.id,
      url: publicImageUrl(i.storage_key)!,
      alt: i.alt_text,
      width: i.width,
      height: i.height,
    })),
  };
}
