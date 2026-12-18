# hanja_study

# 1. 배포 URL

**https://hanja-study-ijkv.onrender.com**

> 무료 플랜이라 한동안 접속이 없으면 서버가 잠듭니다. 잠든 뒤 첫 접속은 로딩에 30초~1분쯤 걸릴 수 있으니 기다려 주세요.

# 2. APP 소개

문서나 유인물을 올리면 한자만 뽑아 카드로 만들고, 카드를 뒤집어 훈음을 외우는 한자 학습 카드 서비스입니다.

## 주요 기능
- **한자 추출**: TXT, DOCX, 텍스트 PDF 파일을 올리거나 글을 직접 붙여넣으면 한자만 골라 학습방에 저장한다.
- **학습방**: 이메일·비밀번호로 가입한 사용자마다 자기만의 학습방을 만든다. 같은 방에 파일을 더 올리면 새 한자만 추가되고 기존 횟수는 유지된다.
- **카드 학습**: 앞면에는 한자만 보이고, 뒤집으면 훈음이 보인다. **뒤집어 본 한자만** 횟수가 1 늘고, 횟수가 적은 한자가 먼저 나온다(같은 횟수끼리는 랜덤).

## 지원 범위
- 지원: TXT, DOCX, 텍스트 PDF, 직접 입력
- 원본 파일은 저장하지 않는다. 메모리에서 텍스트만 뽑고 버린다.
- 버전 2 예정: 사진·이미지 OCR. (현재는 이미지, PPTX, 스캔 PDF를 지원하지 않는다.)

## 기술 스택
Next.js 16(TypeScript, 화면 + Route Handler) · Supabase(Postgres + Auth) · `mammoth`(DOCX) · `pdf-parse`(PDF) · Render 웹서비스 1개

# 3. APP 사용 방법

## 3-1. 가입·로그인
이메일과 비밀번호로 가입한다. 확인 메일 없이 바로 로그인된다.

![가입·로그인 화면](docs/images/01-login.jpg)

## 3-2. 학습방 만들기
`/rooms`에서 학습방을 만들고 들어간다.

![학습방 목록](docs/images/02-rooms.jpg)

## 3-3. 한자 올리기
파일(TXT, DOCX, 텍스트 PDF)을 올리거나 글을 직접 붙여넣는다. 한자만 골라 학습방에 저장된다.

![파일 업로드·직접 입력](docs/images/03-upload.jpg)

## 3-4. 카드로 학습하기
카드 학습을 시작한다. 앞면에는 한자만 보인다.

![카드 앞면](docs/images/04-card-front.jpg)

카드를 뒤집으면 훈음이 보이고, 이때만 해당 한자의 횟수가 1 늘어난다.

![카드 뒷면](docs/images/05-card-back.jpg)

# 4. github 폴더 구조

```
.
├── app/                         화면과 API
│   ├── api/
│   │   └── rooms/
│   │       └── [id]/
│   │           └── hanja/       한자 추가 API
│   ├── login/                   로그인·회원가입 화면
│   └── rooms/                   학습방 목록, 학습방 상세, 카드 학습
│       └── [id]/
├── docs/                        계획 문서
│   └── images/                  README 캡처 이미지
├── lib/                         서버·공용 로직
│   ├── hanja/                   한자 추출, 파일 텍스트 읽기, 카드 순서
│   └── supabase/                Supabase 클라이언트(서버·관리자·proxy)
├── public/                      정적 파일(아이콘 등)
└── tests/                       Vitest 테스트
    └── stubs/
```

# 5. 로컬 실행

```powershell
npm install
copy .env.example .env.local   # 값을 채운다
npm run dev                    # http://localhost:3000
npm test
```
환경변수: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`(서버 전용).

# 6. 데이터 출처와 라이선스
- 훈·음·급 데이터는 [위키낱말사전](https://ko.wiktionary.org)의 한문 교육용 기초 한자 1800(CC BY-SA)을 바탕으로 한다.
- 급수 한자 데이터의 저작권은 한국어문회에 있다.
- 위 두 데이터 파일은 이 저장소에 포함하지 않는다.
