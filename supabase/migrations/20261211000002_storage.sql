-- Supabase Storage 버킷 (랜딩 이미지). 저장소 레벨에서도 MIME/용량을 강제한다.
-- 업로드는 서버가 발급한 signed upload URL 로만 가능하며, 읽기는 공개.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('landing-images', 'landing-images', true, 15728640, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
