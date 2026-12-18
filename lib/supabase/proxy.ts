import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// 요청마다 로그인 세션을 갱신하고, 로그인 여부에 따라 페이지 접근을 나눈다.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isRoomsPage = pathname === "/rooms" || pathname.startsWith("/rooms/");

  // 로그인 안 했는데 학습방 화면 → 로그인 화면으로
  if (!user && isRoomsPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // 이미 로그인했는데 로그인 화면 → 학습방 목록으로
  if (user && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/rooms";
    return NextResponse.redirect(url);
  }

  return response;
}
