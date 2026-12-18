# CLAUDE.md — hanja_study

한자 학습 카드 서비스. 문서·유인물(TXT/DOCX/텍스트 PDF)을 올리면 한자만 뽑아 카드로 만들고, 뒤집으며 훈음을 외운다.

## 먼저 읽을 문서
- [docs/1_PRD.md](docs/1_PRD.md): 무엇을 만들고 무엇을 안 만드는가 (Must 3 / Won't 5)
- [docs/2_TECH_SPEC.md](docs/2_TECH_SPEC.md): 기술 구조, DB 설계, 처리 흐름
- [docs/3_WORK_UNITS.md](docs/3_WORK_UNITS.md): 작업 단위 M0~M4와 완료 기준
- [docs/4_FINAL_CHECKLIST.md](docs/4_FINAL_CHECKLIST.md): 배포 후 점검 항목

작업은 WORK_UNITS 순서(M0 → M4)대로 하고, 한 단위가 끝나면 완료 기준을 직접 확인한다. 구현 중 문서와 달라지는 부분이 생기면 코드와 **같이 문서를 고친다**.

## 기술 스택
- Next.js (TypeScript) 1개 서비스: 화면 + API(Route Handler)
- Supabase: Postgres + Auth(이메일/비밀번호, 이메일 인증 끔)
- 텍스트 추출: `mammoth`(DOCX), `pdf-parse`(텍스트 PDF), TXT
- 배포: Render 웹서비스 1개

## 폴더
- `docs/` 계획 문서 · `DB/` Supabase CLI와 `init.sql` · `data/` 한자 원본 JSON
- Next.js 앱은 저장소 루트에 만든다(M0).

## 핵심 규칙 (어기지 말 것)
- **범위**: PRD의 Won't(OCR·이미지, PPTX·스캔 PDF, 예문, 진도·퀴즈·통계, 공유·알림, 결제)는 만들지 않는다. 새 기능이 필요해 보이면 먼저 사용자에게 묻는다.
- **비밀값**: `.env*`, `SUPABASE_SERVICE_ROLE_KEY`는 커밋·로그·브라우저 코드에 넣지 않는다. service role은 서버 코드(신규 한자 INSERT)에서만 쓴다.
- **RLS**: `rooms`는 `user_id = auth.uid()`만 접근. `hanja`는 로그인 사용자 조회 전용. 테이블을 만들면 RLS를 함께 켠다.
- **원본 파일 비저장**: 업로드 파일은 메모리에서 텍스트만 뽑고 버린다. Storage·디스크에 남기지 않는다.
- **카드 규칙**: 훈음을 **뒤집어 본 때만** 횟수 +1(RPC로 원자적 처리). 순서는 횟수 오름차순, 같은 횟수끼리 랜덤. 순서는 저장하지 않는다.
- **학습방 데이터**: `rooms.hanja_list`는 jsonb `{"한자": 횟수}`. 파일을 더 올리면 새 한자만 0으로 추가하고 기존 횟수는 유지한다. 한자 삭제 기능은 없다.
- **데이터 라이선스**: `data/hanja_merged.json`은 한국어문회 데이터 때문에 `.gitignore`에 있다. 공개 저장소에 올리기 전에 이용 조건을 확인한다.
- Supabase 프로젝트·Render 서비스를 만들거나 바꾸는 작업, DB에 SQL을 실행하는 작업은 하기 전에 사용자에게 확인한다.

## 작업 방식
- 한국어로 소통한다. 코드 식별자는 영어, 주석·문서는 한국어.
- 변경은 작게, 단위가 끝날 때마다 커밋 제안(사용자가 요청할 때만 커밋).
- 실행 환경은 Windows + PowerShell. 프로젝트가 Node/TypeScript이므로 보조 스크립트는 가급적 Node로 쓴다.

## 명령어
```powershell
npm install     # 의존성 설치
npm run dev     # 로컬 개발 서버 (http://localhost:3000)
npm run build   # 배포용 빌드
npm run lint    # 코드 검사
npm test        # 전체 테스트 (Vitest, tests/ 폴더)
npx vitest tests/extract.test.ts   # 파일 하나만
npx vitest      # 감시 모드(저장할 때마다 다시 실행)
```
- 테스트는 `tests/*.test.ts`. Supabase는 가짜 객체로 대체하므로 실제 DB·키 없이 돈다. DB·RLS·RPC·화면은 WORK_UNITS 완료 기준대로 직접 확인한다.
- 환경변수: `.env.example`을 복사해 `.env.local`을 만들고 값을 채운다.
- Next.js 16 / React 19 사용. 이전 버전과 다른 점이 있으니 코드를 쓰기 전에 `node_modules/next/dist/docs/`의 관련 가이드를 확인한다(`AGENTS.md` 참고).
- 이 프로젝트는 `cacheComponents`가 켜져 있다. 쿠키·`params`·DB를 읽는 서버 컴포넌트는 `<Suspense>` 안에 두고, Supabase 서버 클라이언트(`lib/supabase/server.ts`)는 `await io()`로 요청 시점에 실행되게 한다. 로그인 보호는 `middleware.ts`가 아니라 `proxy.ts`(`lib/supabase/proxy.ts`)가 맡는다.
- `pdf-parse`는 2.x 버전이라 예전 `pdf(buffer)` 함수형이 아닌 클래스(`PDFParse`) API를 쓴다(`lib/hanja/read-text.ts`). Next.js 번들에 넣으면 PDF를 못 읽으므로 `next.config.ts`의 `serverExternalPackages`에 `pdf-parse`, `pdfjs-dist`를 둔다.
