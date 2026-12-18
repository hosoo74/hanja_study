import "server-only";
import { createClient } from "@supabase/supabase-js";

// service role 클라이언트: RLS를 우회하므로 서버 코드에서만, 꼭 필요한 곳(신규 한자 INSERT)에서만 쓴다.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
