import "server-only";
import { z } from "zod";
import { db } from "./db";

const url = z.union([z.literal(""), z.string().url().max(500)]);

export const footerSchema = z.object({
  companyName: z.string().max(100).default(""),
  ceoName: z.string().max(50).default(""),
  bizNo: z.string().max(30).default(""),
  mailOrderNo: z.string().max(60).default(""),
  address: z.string().max(200).default(""),
  phone: z.string().max(30).default(""),
  email: z.string().max(100).default(""),
  notice: z.string().max(1000).default(""),
  termsUrl: url.default(""),
  privacyUrl: url.default(""),
});
export type Footer = z.infer<typeof footerSchema>;

export const privacySchema = z.object({
  policyVersion: z.string().min(1).max(40).default("v1"),
  /** 웨비나 개최일 기준 보존 일수. 0 이면 자동 파기하지 않음 */
  retentionDays: z.number().int().min(0).max(3650).default(0),
  collectionNotice: z.string().max(3000).default(""),
});
export type PrivacySettings = z.infer<typeof privacySchema>;

export const smsSettingsSchema = z.object({
  testAllowedNumbers: z.array(z.string().regex(/^01\d{8,9}$/)).max(20).default([]),
});
export type SmsSettings = z.infer<typeof smsSettingsSchema>;

const schemas = { footer: footerSchema, privacy: privacySchema, sms: smsSettingsSchema } as const;
type Key = keyof typeof schemas;
type Value<K extends Key> = z.infer<(typeof schemas)[K]>;

export async function getSetting<K extends Key>(key: K): Promise<Value<K>> {
  const rows = await db()`select value from settings where key = ${key}`;
  const parsed = schemas[key].safeParse(rows[0]?.value ?? {});
  return (parsed.success ? parsed.data : schemas[key].parse({})) as Value<K>;
}

export async function setSetting<K extends Key>(key: K, value: Value<K>, adminId: string) {
  const v = schemas[key].parse(value);
  const sql = db();
  await sql`
    insert into settings (key, value, updated_at, updated_by)
    values (${key}, ${sql.json(v as never)}, now(), ${adminId})
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by
  `;
}
