# ATOZ 무료 웨비나 랜딩 · 신청자 관리

ATOZ_PRD v1.0 구현. **Next.js 16 (App Router) + Supabase (Postgres, Storage) + Vercel**.
비즈업클래스와 독립된 DB/관리자/세션을 사용하며, 비즈업클래스 API·DB에는 접근하지 않습니다.

## 구조

| 경로 | 설명 |
|---|---|
| `/w/:slug` | 공개 랜딩 (`?preview=1` 은 관리자만 비공개 미리보기) |
| `/auth/kakao/start` → `/auth/kakao/callback` | 유입정보(UTM/tid) 서버 저장 → 카카오 인증 → 복원 |
| `/w/:slug/apply` → `/w/:slug/done` | 동의·정보 확인 → 신청 저장 → 완료(오픈채팅 안내) |
| `/admin/*` | 웨비나 · 랜딩페이지 · UTM 링크 · 신청자 · 환경설정 |
| `/api/cron/sms` | 문자 outbox 발송/재시도/결과확인 + 보존기간 경과 개인정보 파기 (Vercel Cron) |
| `/api/sms/webhook` | 문자 업체 결과 콜백 (서명 검증) |
| `supabase/migrations/` | 스키마 (RLS 활성 + 정책 없음 → PostgREST 차단) |
| `src/lib/sms/` | 문자 업체 어댑터 (현재 `mock`만, 업체 확정 후 추가) |

핵심 보장
- 중복 신청: `UNIQUE(webinar_id, user_id)` + 신청·동의·문자 outbox 를 한 트랜잭션으로 저장 → 동시 클릭에도 1건·문자 1회.
- 문자: 결과 불명확(타임아웃)은 자동 재발송하지 않고 업체 상태조회 후 "미수신" 확인 시에만 같은 멱등키로 재시도.
- UTM: 신청 시점 스냅샷 저장, 링크 수정/보관과 무관하게 보존. tid 는 해당 랜딩 소속일 때만 연결.
- 개인정보: 목록 마스킹, 상세 열람/내보내기/정정/삭제 감사로그, CSV 수식삽입 방지, 역할별 권한(최고관리자/운영자/조회자).
- 카카오: 서버에서만 code 교환, 일회성 state(해시 저장) + 브라우저 바인딩 쿠키, **앱 연결 해제(unlink) 호출 없음**.

## 로컬 개발 (Docker 불필요)

```bash
npm install
cp .env.example .env.local    # 아래 값으로 수정
#   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/postgres
#   DB_POOL_MAX=1
#   SESSION_SECRET=<32자 이상>
#   KAKAO_MOCK=1  STORAGE_DRIVER=local  SMS_PROVIDER=mock  CRON_SECRET=<임의>
npm run db:dev                # 터미널 1: PGlite 로컬 Postgres (.data/pglite)
npm run db:migrate:local      # storage 마이그레이션 제외하고 적용
ADMIN_PASSWORD='Pass12345678' npm run admin:create -- admin 관리자 owner
npm run dev                   # http://localhost:3000/admin
```

가상 문자(mock) 테스트 규칙: 수신번호 끝 `0000` 영구실패, `1111` 일시실패(재시도), `9999` 타임아웃(확인불가 → 재확인).

## 배포 (GitHub → Vercel, Supabase)

1. **Supabase** 프로젝트 생성(리전: Seoul) → `supabase/migrations/*.sql` 적용
   (`DATABASE_URL=<direct 또는 pooler URL> npm run db:migrate` 또는 SQL Editor 에 순서대로 실행).
2. 최초 관리자: `DATABASE_URL=... ADMIN_PASSWORD=... npm run admin:create -- <id> <이름> owner`
3. **Vercel** 에 GitHub 저장소 연결, 환경변수 설정 (`.env.example` 참고)
   - `DATABASE_URL` = Supabase **Transaction pooler (6543)** URL
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `CRON_SECRET`, `SITE_URL`
   - 카카오/문자 키는 확정 후 입력. 그 전까지 `KAKAO_MOCK=1` 은 **스테이징에서만** 사용.
4. 카카오 개발자 콘솔(기존 앱)에 **도메인과 Redirect URI `https://<도메인>/auth/kakao/callback` 을 추가**만 하고 기존 설정은 삭제하지 않음.
5. Vercel Cron(`vercel.json`, 5분 간격)은 Pro 플랜 필요. Hobby 플랜이면 하루 1회만 실행되므로 외부 스케줄러로 `GET /api/cron/sms` (Bearer `CRON_SECRET`) 호출.
   신청 직후 발송은 크론과 무관하게 즉시 시도됩니다.

## 출시 전 확정 필요 (PRD §10)
- 카카오 앱 승인 동의항목(이름/전화번호) → `KAKAO_SCOPES`. 미승인 시 신청 화면에서 직접 입력으로 대체됨.
- 문자 업체 선정 → `src/lib/sms/<업체>.ts` 구현 후 `providers.ts` 등록 (멱등키/상태조회/콜백 서명).
- 실제 사업자 푸터·약관·개인정보처리방침 URL·보존기간 (관리자 > 환경설정).
- ATOZ 최초 인증 사용자의 bizupclass.com 가입/로그인/결제 경로 확인 (인수 테스트 8).
- 관리자 MFA는 미구현(권장 사항). 필요 시 TOTP 추가.
