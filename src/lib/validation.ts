import { z } from "zod";
import { kstLocalToDate } from "./time";

const kstDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, "일시 형식이 올바르지 않습니다")
  .transform((s) => kstLocalToDate(s));

const httpsUrlOrEmpty = z
  .string()
  .trim()
  .max(500)
  .refine((s) => s === "" || /^https:\/\/[^\s]+$/.test(s), "https:// 로 시작하는 URL 이어야 합니다")
  .transform((s) => (s === "" ? null : s));

export const webinarStatus = z.enum(["draft", "recruiting", "closed", "archived"]);
export const landingStatus = z.enum(["private", "published", "archived"]);

export const webinarInput = z
  .object({
    title: z.string().trim().min(1, "제목을 입력하세요").max(200),
    instructor: z.string().trim().max(100).default(""),
    startsAt: kstDate,
    recruitmentStart: kstDate,
    recruitmentEnd: kstDate,
    chatUrl: httpsUrlOrEmpty.default(""),
    completionText: z.string().max(2000).default(""),
    smsTemplate: z.string().max(2000).default(""),
    status: webinarStatus,
  })
  .refine((v) => v.recruitmentEnd > v.recruitmentStart, {
    message: "모집 종료는 모집 시작 이후여야 합니다",
    path: ["recruitmentEnd"],
  });

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "#RRGGBB 형식");

export const landingInput = z.object({
  webinarId: z.string().uuid(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "영문 소문자, 숫자, 하이픈(-)만 사용할 수 있습니다"),
  name: z.string().trim().min(1, "관리명을 입력하세요").max(100),
  status: landingStatus,
  headline: z
    .string()
    .trim()
    .max(200)
    .default("")
    .transform((s) => s || null),
  showTitle: z.boolean().default(true),
  showDatetime: z.boolean().default(true),
  buttonText: z.string().trim().min(1).max(40),
  buttonColor: hex,
  buttonTextColor: hex,
  stickyButton: z.boolean().default(true),
});

const utmValue = z
  .string()
  .trim()
  .max(100)
  .refine((s) => !/[\u0000-\u001f\u007f]/.test(s), "제어 문자는 사용할 수 없습니다");

export const utmInput = z.object({
  landingId: z.string().uuid(),
  label: z.string().trim().min(1, "관리명을 입력하세요").max(100),
  utm_source: utmValue.pipe(z.string().min(1, "utm_source 는 필수입니다")),
  utm_medium: utmValue.pipe(z.string().min(1, "utm_medium 은 필수입니다")),
  utm_campaign: utmValue.pipe(z.string().min(1, "utm_campaign 은 필수입니다")),
  utm_content: utmValue.default("").transform((s) => s || null),
  utm_term: utmValue.default("").transform((s) => s || null),
});

export const uuid = z.string().uuid();

export const passwordSchema = z
  .string()
  .min(10, "비밀번호는 10자 이상이어야 합니다")
  .max(200)
  .refine((s) => /[A-Za-z]/.test(s) && /\d/.test(s), "영문과 숫자를 모두 포함해야 합니다");
