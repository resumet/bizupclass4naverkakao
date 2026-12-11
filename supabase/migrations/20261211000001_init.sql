-- ATOZ 무료 웨비나 랜딩 / 신청자 관리 스키마
-- 모든 시각은 timestamptz(UTC 저장), UI 에서 KST 로 표시한다.
-- 서버는 postgres 역할(직접 연결)로 접근하며, Supabase PostgREST(anon/authenticated) 접근은
-- RLS 활성화 + 정책 없음으로 전면 차단한다.

-- ───────────────────────── 관리자 ─────────────────────────
create table admins (
  id               uuid primary key default gen_random_uuid(),
  login_id         text not null unique check (login_id ~ '^[a-zA-Z0-9._-]{3,40}$'),
  password_hash    text not null,
  name             text not null,
  role             text not null check (role in ('owner', 'manager', 'viewer')),
  active           boolean not null default true,
  failed_attempts  int not null default 0,
  locked_until     timestamptz,
  last_login_at    timestamptz,
  session_version  int not null default 1,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ───────────────────────── 신청 사용자(카카오) ─────────────────────────
create table users (
  id          uuid primary key default gen_random_uuid(),
  kakao_id    text not null unique,
  name        text,
  phone       text,
  email       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ───────────────────────── 웨비나 ─────────────────────────
create table webinars (
  id                 uuid primary key default gen_random_uuid(),
  title              text not null check (length(title) between 1 and 200),
  instructor         text not null default '' check (length(instructor) <= 100),
  image_key          text,
  starts_at          timestamptz not null,
  recruitment_start  timestamptz not null,
  recruitment_end    timestamptz not null,
  status             text not null default 'draft'
                     check (status in ('draft', 'recruiting', 'closed', 'archived')),
  chat_url           text check (chat_url is null or chat_url ~ '^https://'),
  completion_text    text not null default '',
  sms_template       text not null default '',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  archived_at        timestamptz,
  check (recruitment_end > recruitment_start)
);
create index webinars_starts_at_idx on webinars (starts_at desc);

-- ───────────────────────── 랜딩페이지 ─────────────────────────
create table landing_pages (
  id                 uuid primary key default gen_random_uuid(),
  webinar_id         uuid not null references webinars (id),
  slug               text not null unique
                     check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 2 and 60),
  name               text not null check (length(name) between 1 and 100),
  status             text not null default 'private'
                     check (status in ('private', 'published', 'archived')),
  headline           text check (headline is null or length(headline) <= 200),
  show_title         boolean not null default true,
  show_datetime      boolean not null default true,
  button_text        text not null default '무료로 신청하기' check (length(button_text) between 1 and 40),
  button_color       text not null default '#FEE500' check (button_color ~ '^#[0-9a-fA-F]{6}$'),
  button_text_color  text not null default '#191919' check (button_text_color ~ '^#[0-9a-fA-F]{6}$'),
  sticky_button      boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (id, webinar_id)
);
create index landing_pages_webinar_idx on landing_pages (webinar_id);

create table landing_images (
  id           uuid primary key default gen_random_uuid(),
  landing_id   uuid not null references landing_pages (id) on delete cascade,
  storage_key  text not null,
  sort_order   int not null default 0,
  alt_text     text not null default '' check (length(alt_text) <= 300),
  width        int,
  height       int,
  created_at   timestamptz not null default now()
);
create index landing_images_landing_idx on landing_images (landing_id, sort_order);

-- ───────────────────────── UTM 링크 ─────────────────────────
create table utm_links (
  id            uuid primary key default gen_random_uuid(),
  landing_id    uuid not null references landing_pages (id),
  tid           text not null unique check (tid ~ '^[a-z0-9]{6,16}$'),
  label         text not null check (length(label) between 1 and 100),
  utm_source    text not null check (length(utm_source) between 1 and 100),
  utm_medium    text not null check (length(utm_medium) between 1 and 100),
  utm_campaign  text not null check (length(utm_campaign) between 1 and 100),
  utm_content   text check (utm_content is null or length(utm_content) <= 100),
  utm_term      text check (utm_term is null or length(utm_term) <= 100),
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, landing_id)
);
create index utm_links_landing_idx on utm_links (landing_id);

-- ───────────────────────── OAuth state (일회성) ─────────────────────────
create table oauth_states (
  id                uuid primary key default gen_random_uuid(),
  state_hash        text not null unique,
  session_ref_hash  text not null,
  landing_id        uuid not null references landing_pages (id),
  utm_link_id       uuid references utm_links (id),
  utm               jsonb not null default '{}'::jsonb,
  user_id           uuid references users (id),
  created_at        timestamptz not null default now(),
  expires_at        timestamptz not null,
  consumed_at       timestamptz
);
create index oauth_states_expires_idx on oauth_states (expires_at);

-- ───────────────────────── 신청 ─────────────────────────
create table applications (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references users (id),
  webinar_id      uuid not null references webinars (id),
  landing_id      uuid not null,
  utm_link_id     uuid,
  -- 신청 당시 유입 정보 스냅샷 (링크 수정과 무관하게 보존)
  tid             text,
  utm_source      text,
  utm_medium      text,
  utm_campaign    text,
  utm_content     text,
  utm_term        text,
  -- 신청 당시 개인정보 스냅샷
  name            text,
  phone           text,
  status          text not null default 'applied'
                  check (status in ('applied', 'cancelled', 'deleted')),
  applied_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  cancelled_at    timestamptz,
  pii_deleted_at  timestamptz,
  unique (webinar_id, user_id),
  foreign key (landing_id, webinar_id) references landing_pages (id, webinar_id),
  foreign key (utm_link_id, landing_id) references utm_links (id, landing_id)
);
create index applications_webinar_applied_idx on applications (webinar_id, applied_at desc);
create index applications_landing_idx on applications (landing_id);
create index applications_utm_idx on applications (utm_link_id);
create index applications_user_idx on applications (user_id);

-- ───────────────────────── 동의 기록 ─────────────────────────
create table consents (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references users (id),
  application_id  uuid references applications (id),
  purpose         text not null check (purpose in ('privacy_collection', 'webinar_sms', 'marketing')),
  policy_version  text not null,
  agreed          boolean not null,
  recorded_at     timestamptz not null default now()
);
create index consents_user_idx on consents (user_id);
create index consents_application_idx on consents (application_id);

-- ───────────────────────── 문자 발송 outbox / 이력 ─────────────────────────
create table sms_messages (
  id                   uuid primary key default gen_random_uuid(),
  application_id       uuid references applications (id),
  kind                 text not null check (kind in ('initial', 'resend', 'test')),
  to_phone             text,
  body                 text,
  idempotency_key      text not null unique,
  status               text not null default 'pending'
                       check (status in ('pending', 'requested', 'delivered', 'failed', 'unknown', 'cancelled')),
  provider             text,
  provider_message_id  text,
  attempts             int not null default 0,
  error_code           text,
  error_message        text,
  next_attempt_at      timestamptz not null default now(),
  locked_until         timestamptz,
  requested_by         uuid references admins (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  sent_at              timestamptz,
  delivered_at         timestamptz
);
create index sms_messages_pending_idx on sms_messages (next_attempt_at) where status = 'pending';
create index sms_messages_application_idx on sms_messages (application_id, created_at desc);
create index sms_messages_provider_msg_idx on sms_messages (provider, provider_message_id);

-- ───────────────────────── 설정 / 감사로그 / 속도제한 ─────────────────────────
create table settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references admins (id)
);

create table audit_logs (
  id           bigint generated always as identity primary key,
  admin_id     uuid references admins (id),
  action       text not null,
  object_type  text,
  object_id    text,
  detail       jsonb,
  ip_hash      text,
  created_at   timestamptz not null default now()
);
create index audit_logs_created_idx on audit_logs (created_at desc);

create table rate_limits (
  key           text not null,
  window_start  timestamptz not null,
  count         int not null default 0,
  primary key (key, window_start)
);

-- 기본 설정값
insert into settings (key, value) values
  ('footer', '{"companyName":"","ceoName":"","bizNo":"","mailOrderNo":"","address":"","phone":"","email":"","notice":"","termsUrl":"","privacyUrl":""}'::jsonb),
  ('privacy', '{"policyVersion":"2026-12-11","retentionDays":0,"collectionNotice":"수집 항목: 이름, 휴대전화번호, 카카오 회원번호\n수집 목적: 무료 웨비나 신청 접수 및 일정·입장 안내 문자 발송\n보유 기간: 웨비나 종료 후 운영 정책에 따른 기간 경과 시 파기\n동의를 거부할 수 있으며, 거부 시 웨비나 신청이 제한됩니다."}'::jsonb),
  ('sms', '{"testAllowedNumbers":[]}'::jsonb);

-- PostgREST 노출 차단: RLS 활성화 + 정책 없음
alter table admins          enable row level security;
alter table users           enable row level security;
alter table webinars        enable row level security;
alter table landing_pages   enable row level security;
alter table landing_images  enable row level security;
alter table utm_links       enable row level security;
alter table oauth_states    enable row level security;
alter table applications    enable row level security;
alter table consents        enable row level security;
alter table sms_messages    enable row level security;
alter table settings        enable row level security;
alter table audit_logs      enable row level security;
alter table rate_limits     enable row level security;
