# TECH_SPEC — 기술 명세 (hanja_study)

작성일: 2026-12-18 · 상태: 확정 · 기준 문서: [1_PRD.md](1_PRD.md)

## 1. 기술 선택
| 영역 | 선택 | 비고 |
|------|------|------|
| 프론트 + 백엔드 | **Next.js (TypeScript) 1개 서비스** | 화면과 API(Route Handler)를 한 곳에. |
| 배포 | **Render 웹서비스 1개** | 무료 플랜: 유휴 시 잠들고 메모리 작음 → 큰 파일 제한 필요. |
| DB / 인증 | **Supabase** (Postgres + Auth) | 이메일+비밀번호 로그인, RLS로 본인 데이터만. |
| 텍스트 추출 | `mammoth`(DOCX), `pdf-parse`(텍스트 PDF), TXT는 UTF-8 디코딩(실패하면 윈도우 메모장의 CP949/EUC-KR로 다시 시도) | 스캔 PDF·이미지는 범위 밖(PRD W1, W2). |
| 원본 파일 | **저장하지 않음** | 서버 메모리에서 텍스트만 추출하고 폐기. Supabase Storage 사용 안 함. |

## 2. 구조
```
브라우저 (Next.js 화면)
   │  로그인 / 학습방 / 카드 학습
   ▼
Next.js 서버 (Render)
   ├─ POST /api/rooms/[id]/hanja  ← 파일 또는 직접 입력한 글을 받음 → (파일이면 텍스트 추출) → 한자 선별 → DB 저장
   └─ Supabase 클라이언트 (사용자 토큰으로 호출 → RLS 적용)
   ▼
Supabase (Auth + Postgres)
```
- 학습방 목록·카드 조회는 서버 컴포넌트가 로그인 사용자의 쿠키 세션으로 Supabase를 호출한다(RLS 적용). 브라우저가 Supabase를 직접 호출하지는 않는다. 한자 추가(파일 업로드·직접 입력)는 서버 API(`/api/rooms/[id]/hanja`)를 거친다(파일 파싱과 `hanja` INSERT가 서버에서 필요하므로). 횟수 +1은 서버 액션이다.
- 로그인하지 않은 사용자는 `proxy.ts`(Next.js 16의 미들웨어 대체)가 `/login`으로 보낸다.

## 3. DB 설계

### hanja (한자 사전, 모두 읽기 가능)
`data/hanja_merged.json`(5,982자)을 적재.
| 컬럼 | 타입 | 설명 |
|------|------|------|
| hanja | text PK | 한자 1글자 |
| meanings | text[] | 훈 전체(여러 개). 짝 구분 없는 참고용 |
| readings | text[] | 음 전체(여러 개). 짝 구분 없는 참고용 |
| pairs | jsonb | **훈-음 짝 배열.** `[{"meanings":["즐길"],"readings":["락"]},{"meanings":["노래"],"readings":["악"]}]`. 카드는 이 값을 사용 |
| info_missing | boolean | 사전에 없어 업로드 때 추가된 한자면 true → 카드에 "한자정보 없음" |
- 나머지 JSON 필드(급수, 부수, 획수 등)는 적재하지 않는다(결정). 단, 훈과 음의 짝을 보존하는 `pairs`는 적재한다(음이 여러 개인 한자 605자에서 어떤 훈이 어떤 음인지 구분해야 하므로).
- RLS: 로그인한 사용자 SELECT 허용. 업로드 때 신규 한자 INSERT는 서버(service role)에서만.

### rooms (학습방, 한 줄 = 한 방)
| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | uuid PK | |
| user_id | uuid | `auth.users` 참조, 기본값 `auth.uid()` |
| name | text | 학습방 이름(공백 제외 1~50자, DB 제약) |
| hanja_list | jsonb | 한자별 훈음 확인 횟수. `{"家": 0, "歌": 2}` 형태(키 = 한자, 값 = 횟수). 키가 곧 한자 목록(중복 불가). 기본값 `'{}'` |
| created_at | timestamptz | |
- RLS: `user_id = auth.uid()`인 행만 SELECT/INSERT/UPDATE/DELETE.
- 파일을 더 올리면 새 한자만 횟수 0으로 추가하고, 이미 있는 한자의 횟수는 유지한다.
- 횟수 증가는 DB 함수 `increment_hanja_count`(RPC, `jsonb_set`)로 처리해 읽고-쓰기 충돌 없이 +1 한다.
- 새 한자 추가는 DB 함수 `add_hanja_to_room`(RPC)으로 처리한다. 호출한 사용자 권한으로 실행되어(SECURITY INVOKER) RLS 때문에 본인 방에서만 동작하고, 새 한자만 0으로 넣은 뒤 실제로 새로 들어간 개수를 돌려준다. `increment_hanja_count`도 같은 방식이다.

## 4. 핵심 처리 흐름

### 4.1 업로드·직접 입력 → 카드 생성
1. 로그인 사용자가 학습방에서 **파일을 선택하거나, 입력창(textarea)에 글을 붙여넣고** 추가 → `POST /api/rooms/{id}/hanja` (`multipart/form-data`, `file` 또는 `text` 중 하나).
2. 서버가 로그인 세션과 방 소유자를 확인. `file`과 `text`가 둘 다 있거나 둘 다 없으면 오류.
3. 텍스트 얻기: 파일이면 확장자별 추출(TXT / DOCX / PDF, 지원하지 않는 형식은 오류), 직접 입력이면 `text`를 그대로 사용(길이 제한 있음, §6).
4. 한자 선별: 정규식 `\p{Unified_Ideograph}`(NFC 정규화 후)로 한자만 추출 → 중복 제거(등장 순서 유지). 한글·영문·숫자·기호·공백과 `々`·`〇` 같은 기호는 버린다. 직접 입력도 파일과 같은 코드로 처리한다.
5. 학습방 한자 수 제한 검사: 기존 한자와 합쳐 5,000개를 넘기면 오류.
6. `hanja` 테이블에 없는 한자는 `info_missing = true`로 한 번에 upsert(service role, 이미 있는 행은 건드리지 않음).
7. `add_hanja_to_room` RPC로 `rooms.hanja_list`에 아직 없는 한자만 횟수 0으로 추가(기존 횟수 유지). 파일을 다시 올려도 기존 한자는 빠지지 않으며, 한자 삭제 기능은 없다.
8. `{found, added, total}`(찾은 한자 수, 새로 담은 수, 학습방 전체 수)을 응답.
- 오류 응답: 로그인 안 함 401, 남의 방·없는 방 404, 형식·한자 없음 400, 용량·글자 수 초과 413.

### 4.2 카드 학습
1. 방 입장 시 `hanja_list`(한자 → 횟수) 조회 → 해당 한자들의 `hanja` 행 조회.
2. 카드 순서 정하기: 횟수가 **적은 한자가 먼저** 나오도록 횟수 오름차순으로 묶고, **같은 횟수끼리는 랜덤**으로 섞는다(Fisher-Yates). 순서 자체는 저장하지 않고 입장할 때마다 새로 정한다.
3. 순서대로 한 장씩 표시: 앞면 한자 → 뒤집어서 훈음을 보면 그 한자의 횟수를 +1(RPC) → [다음 한자].
   - 횟수는 "뒤집어서 훈음을 본 때"만 센다. 앞면만 보고 넘기면 세지 않는다.
   - 훈음은 `pairs`의 짝 단위로 한 줄씩 표시한다. 예: 樂 → "즐길 락 / 노래 악 / 좋아할 요". 한 짝에 훈이 여러 개면 "틈, 겨를 가"처럼 훈을 쉼표로 잇고 음을 뒤에 붙인다.
4. `info_missing`이면 훈음 자리에 "한자정보 없음".
   - 구현: 순서·훈음 정리는 `lib/hanja/cards.ts`, 횟수 +1은 서버 액션 `markSeen`(`increment_hanja_count` RPC), 카드 UI는 `app/rooms/[id]/card-study.tsx`. 앞면에는 [훈음 보기]와 [건너뛰기](횟수 안 셈)가 있고, 마지막 카드 뒤에는 끝 안내와 "처음부터 다시 보기"(같은 순서로 다시)가 나온다.
- 진도 저장 없음(PRD W3). 새로고침하면 처음부터.

## 5. 화면
| 경로 | 화면 |
|------|------|
| `/login` | 회원가입 / 로그인 |
| `/rooms` | 학습방 목록, 만들기 버튼 |
| `/rooms/[id]` | 한자 추가(파일 업로드 / 직접 입력창) + 카드 학습 |

## 6. 제한과 주의
- 업로드 크기 제한 5MB(확정) — Render 무료 메모리 보호. 직접 입력(textarea)도 5만 자 제한(확정)을 서버에서 검사한다. 학습방 하나에는 한자를 5,000개까지 담는다.
- 한자 판별 범위: 한자 문자만 사용. 한글·영문·숫자·기호는 버린다.
- 새 한자가 한 번에 많이 들어오면 `hanja`에 일괄 INSERT(건별 INSERT 금지).
- 데이터 라이선스(PRD §6): 과제 제출용이라 별도 이용 조건 확인 없이 README에 출처와 저작권만 표기한다. 서비스로 공개 운영한다면 이용 조건을 확인해야 한다.

## 7. 환경변수 (`.env`는 커밋 금지)
| 이름 | 용도 |
|------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 브라우저용 공개 키 |
| `SUPABASE_SERVICE_ROLE_KEY` | 서버 전용. 신규 한자 INSERT에 사용. 브라우저에 노출 금지 |

## 8. 배포
- Supabase: 프로젝트 생성 → 테이블·RLS 적용 → `hanja` 데이터 적재 → Auth의 **Site URL**을 Render 배포 URL로 설정.
- Render: GitHub 저장소 연결 → 웹서비스 생성 → 환경변수 3개 등록 → 배포.

## 9. 결정 사항
- `hanja` 테이블에 급수·부수·획수는 적재하지 않는다.
- 이메일 인증(확인 메일)은 끈다. 가입하면 바로 로그인된다. Supabase 대시보드 Authentication → Providers → Email에서 "Confirm email"을 끈다.

## 10. 열린 질문
- 없음.
