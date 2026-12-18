"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type RoomState = { error?: string };

export async function createRoom(
  _prev: RoomState,
  formData: FormData,
): Promise<RoomState> {
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 1 || name.length > 50) {
    return { error: "학습방 이름은 1~50자로 입력해 주세요." };
  }

  const supabase = await createClient();
  // user_id는 DB 기본값(auth.uid())으로 채워지고, RLS가 본인 것만 허용한다.
  const { data, error } = await supabase
    .from("rooms")
    .insert({ name })
    .select("id")
    .single();

  if (error || !data) {
    return { error: "학습방을 만들지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }

  redirect(`/rooms/${data.id}`);
}
