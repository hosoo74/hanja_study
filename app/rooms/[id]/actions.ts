"use server";

import { createClient } from "@/lib/supabase/server";

/** 훈음을 뒤집어 본 한자의 횟수를 +1 한다(RPC, 본인 방만). */
export async function markSeen(roomId: string, hanja: string): Promise<{ ok: boolean }> {
  if (!/^[0-9a-f-]{36}$/i.test(roomId) || [...hanja].length !== 1) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.rpc("increment_hanja_count", {
    p_room_id: roomId,
    p_hanja: hanja,
  });
  if (error) {
    console.error("increment_hanja_count 실패", error);
    return { ok: false };
  }
  return { ok: true };
}
