import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  MAX_HANJA_PER_ROOM,
  MAX_TEXT_CHARS,
  extractHanja,
} from "@/lib/hanja/extract";
import { UserInputError, readTextFromFile } from "@/lib/hanja/read-text";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

// 파일 또는 직접 입력한 글에서 한자를 뽑아 학습방에 추가한다.
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/rooms/[id]/hanja">,
) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail("학습방을 찾을 수 없습니다.", 404);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("로그인이 필요합니다.", 401);

  // 본인 학습방인지 확인 (RLS 때문에 남의 방은 조회되지 않는다)
  const { data: room } = await supabase
    .from("rooms")
    .select("id, hanja_list")
    .eq("id", id)
    .maybeSingle();
  if (!room) return fail("학습방을 찾을 수 없습니다.", 404);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("요청 형식이 올바르지 않습니다.");
  }

  const file = form.get("file");
  const rawText = form.get("text");
  const hasFile = file instanceof File && file.size > 0;
  const hasText = typeof rawText === "string" && rawText.trim() !== "";

  if (hasFile && hasText) {
    return fail("파일과 직접 입력 중 하나만 사용해 주세요.");
  }
  if (!hasFile && !hasText) {
    return fail("파일을 선택하거나 한자가 들어 있는 글을 입력해 주세요.");
  }

  let text: string;
  try {
    if (hasFile) {
      text = await readTextFromFile(file as File);
    } else {
      text = rawText as string;
      if (text.length > MAX_TEXT_CHARS) {
        return fail(
          `글이 너무 깁니다. ${MAX_TEXT_CHARS.toLocaleString("ko-KR")}자 이하로 입력해 주세요.`,
          413,
        );
      }
    }
  } catch (e) {
    if (e instanceof UserInputError) return fail(e.message, e.status);
    console.error("텍스트 추출 실패", e);
    return fail("파일을 처리하는 중 문제가 생겼습니다.", 500);
  }

  const hanja = extractHanja(text);
  if (hanja.length === 0) {
    return fail("한자를 찾지 못했습니다. 한자가 들어 있는 글인지 확인해 주세요.");
  }

  // 방에 담을 수 있는 한자 수 제한 (새로 늘어날 개수 기준)
  const existing = new Set(Object.keys(room.hanja_list ?? {}));
  const newOnes = hanja.filter((h) => !existing.has(h));
  if (existing.size + newOnes.length > MAX_HANJA_PER_ROOM) {
    return fail(
      `한 학습방에는 한자를 ${MAX_HANJA_PER_ROOM.toLocaleString("ko-KR")}개까지만 담을 수 있어요.`,
    );
  }

  // 사전(hanja 테이블)에 없는 한자는 "정보 없음"으로 추가. 이미 있는 한자는 건드리지 않는다.
  const admin = createAdminClient();
  const { error: upsertError } = await admin
    .from("hanja")
    .upsert(
      hanja.map((h) => ({ hanja: h, info_missing: true })),
      { onConflict: "hanja", ignoreDuplicates: true },
    );
  if (upsertError) {
    console.error("hanja upsert 실패", upsertError);
    return fail("한자를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.", 500);
  }

  // 학습방에 새 한자만 횟수 0으로 추가 (기존 횟수 유지)
  const { data: added, error: mergeError } = await supabase.rpc(
    "add_hanja_to_room",
    { p_room_id: id, p_hanja: hanja },
  );
  if (mergeError) {
    console.error("add_hanja_to_room 실패", mergeError);
    return fail("학습방에 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.", 500);
  }

  return NextResponse.json({
    found: hanja.length, // 입력에서 찾은 한자(중복 제거)
    added: added ?? 0, // 학습방에 새로 들어간 한자
    total: existing.size + (added ?? 0), // 학습방 전체 한자 수
  });
}
