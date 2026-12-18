# WORK_UNITS — 작업 단위 (hanja_study)

작성일: 2026-12-18 · 상태: 확정 · 기준 문서: [1_PRD.md](1_PRD.md), [2_TECH_SPEC.md](2_TECH_SPEC.md)

원칙: 한 단위가 끝나면 **직접 동작을 확인**하고 커밋한다. 앞 단위가 끝나야 다음 단위를 시작한다.

| 단위 | 내용 | 의존 | PRD |
|------|------|------|-----|
| M0 | 프로젝트·환경 준비 | - | - |
| M1 | DB 구축 + 로그인 + 학습방 | M0 | Must 1 |
| M2 | 파일 업로드·직접 입력 → 한자 추출·저장 | M1 | Must 2 |
| M3 | 카드 학습 | M2 | Must 3 |
| M4 | 배포와 최종 점검 | M3 | - |

---

## M0. 프로젝트·환경 준비
**작업**
- `my-service` 루트에 Next.js(TypeScript) 프로젝트 생성.
- Supabase 연결 패키지 설치, `.env.local` 작성(`.env`류는 `.gitignore`에 포함 확인).
- 환경변수 3개 준비: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- Supabase Auth의 "Confirm email" 끄기.
- `CLAUDE.md` 작성(프로젝트 규칙·실행 방법).

**완료 기준**
- `npm run dev`로 빈 화면이 로컬에서 뜬다.
- 저장소에 비밀 키가 올라가지 않았다(`git status`로 확인).

---

## M1. DB 구축 + 로그인 + 학습방
**작업**
- [DB/init.sql](../DB/init.sql)을 Supabase에 실행 → `hanja` 5,982행 적재. (`DB/`와 `data/`는 `.gitignore`라서 GitHub 저장소에는 없고 로컬에만 있다.)
- `rooms` 테이블 추가: `id`, `user_id`(기본 `auth.uid()`), `name`, `hanja_list jsonb default '{}'`, `created_at`.
- `rooms` RLS: `user_id = auth.uid()` 행만 조회·생성·수정·삭제.
- 횟수 +1 DB 함수(RPC) 작성: 학습방·한자를 받아 `hanja_list`의 해당 키 값을 1 증가(본인 방만).
- 화면 `/login`(가입·로그인), `/rooms`(목록·만들기), `/rooms/[id]`(입장, 빈 화면이어도 됨).
- 로그인하지 않으면 `/rooms`에서 `/login`으로 이동.

**완료 기준**
- `select count(*) from hanja`가 5982.
- 계정 A로 만든 학습방이 계정 B에게 보이지 않는다(RLS).
- 가입 직후 확인 메일 없이 바로 로그인된다.

---

## M2. 파일 업로드·직접 입력 → 한자 추출·저장
**작업**
- `POST /api/rooms/[id]/hanja`: 세션·방 소유자 확인. `file`(파일) 또는 `text`(직접 입력) 중 하나만 받는다.
- 파일 형식별 텍스트 추출: TXT, DOCX(`mammoth`), 텍스트 PDF(`pdf-parse`). 그 외 형식과 용량 초과(예: 5MB)는 오류 응답.
- 직접 입력은 `text`를 그대로 사용하고 글자 수 제한(예: 5만 자)을 검사한다.
- 한자만 추출(`\p{Unified_Ideograph}`, NFC 정규화 후) → 중복 제거. 한글·영문·숫자·기호가 섞여 있어도 한자만 남긴다(파일과 직접 입력이 같은 함수 사용).
- `hanja`에 없는 한자는 `info_missing = true`로 일괄 INSERT(service role).
- `rooms.hanja_list`에 새 한자만 횟수 0으로 추가(기존 횟수 유지).
- `/rooms/[id]`에 파일 업로드 UI와 직접 입력창(textarea), 결과(추가된 한자 수) 표시.

**완료 기준**
- 한자가 들어 있는 TXT·DOCX·텍스트 PDF 각 1개로 `hanja_list`가 채워진다.
- 같은 파일을 다시 올려도 한자가 늘지 않고 기존 횟수가 유지된다.
- 사전에 없는 한자를 넣으면 `hanja`에 `info_missing = true`로 추가된다.
- 한자가 없는 파일, 지원하지 않는 형식, 큰 파일에서 오류 메시지가 나온다(서버가 죽지 않는다).
- 입력창에 한자·한글·영문·숫자가 섞인 글을 붙여넣으면 한자만 골라 저장된다. 빈 입력과 한자가 없는 입력은 오류 메시지가 나온다.

---

## M3. 카드 학습
**작업**
- `/rooms/[id]`에서 `hanja_list`와 해당 `hanja` 행을 조회.
- 순서 정하기: 횟수 오름차순으로 묶고 같은 횟수끼리 랜덤(Fisher-Yates). 입장할 때마다 새로 계산.
- 카드 UI: 앞면 한자 → 뒤집으면 훈음을 `pairs`의 짝 단위로 한 줄씩(예: 즐길 락 / 노래 악) → [다음 한자].
- 뒤집어서 훈음을 볼 때 RPC로 횟수 +1.
- `info_missing` 한자는 훈음 자리에 "한자정보 없음".
- 마지막 카드 다음에는 끝났다는 안내.

**완료 기준**
- 횟수가 낮은 한자가 먼저 나온다(DB에서 횟수를 바꿔 확인).
- 뒤집으면 해당 한자의 횟수가 1 늘고, 앞면만 보고 넘기면 늘지 않는다.
- 다시 입장하면 같은 횟수 안에서 순서가 달라진다.
- 한자가 0개인 방은 "한자가 없습니다. 파일을 올려 주세요" 안내가 나온다.

---

## M4. 배포와 최종 점검
**작업**
- Render 웹서비스 생성: GitHub 저장소 연결, 환경변수 3개 등록, 배포.
- Supabase Auth의 **Site URL**을 Render 배포 URL로 설정.
- `README.md`를 배포 URL·앱 소개·사용 방법·폴더 구조로 다시 작성.
- `4_FINAL_CHECKLIST.md` 작성 후 항목 점검.

**완료 기준**
- 배포 URL에서 가입 → 학습방 → 업로드 → 카드 학습이 끝까지 동작한다.
- 다른 계정으로 로그인하면 내 데이터가 보이지 않는다.
- 브라우저 개발자 도구에서 service role 키가 노출되지 않는다.
- Render 무료 플랜이 잠든 뒤 첫 접속이 느린 점을 확인하고 README에 안내한다.

---

## 범위 밖 (PRD Won't)
OCR·이미지, PPTX·스캔 PDF, 예문·진도·퀴즈·통계, 공유·알림, 결제·사전 검색은 만들지 않는다.
