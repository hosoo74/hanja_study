import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";

// 서버 컴포넌트·서버 액션용 Supabase 클라이언트.
// 로그인한 사용자의 토큰으로 호출하므로 RLS가 적용된다. (service role 키 사용 금지)
export async function createClient() {
  // 토큰 만료 확인에 Date.now()를 쓰므로, 미리 렌더링(prerender)이 아니라 요청 시점에 실행되게 한다.
  await io();
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // 서버 컴포넌트에서는 쿠키를 쓸 수 없다. 세션 갱신은 proxy.ts가 맡으므로 무시해도 된다.
          }
        },
      },
    },
  );
}
