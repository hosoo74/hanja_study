import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_HANJA_PER_ROOM, MAX_TEXT_CHARS } from "@/lib/hanja/extract";

// ---- Supabase 가짜 객체 ------------------------------------------------
const ROOM_ID = "123e4567-e89b-12d3-a456-426614174000";

const state = {
  user: { id: "u1" } as { id: string } | null,
  room: { id: ROOM_ID, hanja_list: {} } as {
    id: string;
    hanja_list: Record<string, number>;
  } | null,
  upsertError: null as unknown,
  rpcResult: { data: 0 as number | null, error: null as unknown },
};
const upsert = vi.fn();
const rpc = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: state.room }) }),
      }),
    }),
    rpc: (...args: unknown[]) => {
      rpc(...args);
      return Promise.resolve(state.rpcResult);
    },
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      upsert: (...args: unknown[]) => {
        upsert(...args);
        return Promise.resolve({ error: state.upsertError });
      },
    }),
  }),
}));

import { POST } from "@/app/api/rooms/[id]/hanja/route";

vi.spyOn(console, "error").mockImplementation(() => {});

function call(body: Record<string, string | File>, id = ROOM_ID) {
  const form = new FormData();
  for (const [k, v] of Object.entries(body)) form.append(k, v);
  const req = new Request("http://localhost/api/rooms/x/hanja", {
    method: "POST",
    body: form,
  });
  return POST(req, { params: Promise.resolve({ id }) } as never);
}

beforeEach(() => {
  state.user = { id: "u1" };
  state.room = { id: ROOM_ID, hanja_list: {} };
  state.upsertError = null;
  state.rpcResult = { data: 0, error: null };
  upsert.mockClear();
  rpc.mockClear();
});

describe("POST /api/rooms/[id]/hanja — 접근 제어", () => {
  it("id가 UUID 형식이 아니면 404", async () => {
    expect((await call({ text: "學" }, "abc")).status).toBe(404);
  });

  it("로그인하지 않으면 401", async () => {
    state.user = null;
    expect((await call({ text: "學" })).status).toBe(401);
  });

  it("내 방이 아니면(RLS로 조회 안 됨) 404", async () => {
    state.room = null;
    expect((await call({ text: "學" })).status).toBe(404);
    expect(upsert).not.toHaveBeenCalled();
  });
});

describe("POST /api/rooms/[id]/hanja — 입력 검사", () => {
  it("파일과 글을 둘 다 보내면 400", async () => {
    const res = await call({ text: "學", file: new File(["學"], "a.txt") });
    expect(res.status).toBe(400);
  });

  it("아무것도 안 보내거나 공백뿐이면 400", async () => {
    expect((await call({})).status).toBe(400);
    expect((await call({ text: "   \n " })).status).toBe(400);
  });

  it("글자 수 제한을 넘으면 413", async () => {
    const res = await call({ text: "學".repeat(MAX_TEXT_CHARS + 1) });
    expect(res.status).toBe(413);
  });

  it("한자가 없는 글은 400 + 안내 메시지", async () => {
    const res = await call({ text: "한글과 abc 123" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("한자를 찾지 못했습니다");
    expect(upsert).not.toHaveBeenCalled();
  });

  it("지원하지 않는 파일 형식은 400 (서버 오류가 아님)", async () => {
    const res = await call({ file: new File(["x"], "a.png") });
    expect(res.status).toBe(400);
  });

  it("방 한자 수 제한을 넘기면 400", async () => {
    const list: Record<string, number> = {};
    // 사용 가능한 한자 코드(U+4E00~)로 가득 채운다
    for (let i = 0; i < MAX_HANJA_PER_ROOM; i++) {
      list[String.fromCodePoint(0x4e00 + i)] = 0;
    }
    state.room = { id: ROOM_ID, hanja_list: list };
    const res = await call({ text: "𠀀" }); // 방에 없는 새 한자
    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("방이 가득 차도 이미 있는 한자만 올리면 통과한다", async () => {
    const list: Record<string, number> = {};
    for (let i = 0; i < MAX_HANJA_PER_ROOM; i++) {
      list[String.fromCodePoint(0x4e00 + i)] = 3;
    }
    state.room = { id: ROOM_ID, hanja_list: list };
    state.rpcResult = { data: 0, error: null };
    expect((await call({ text: "一" })).status).toBe(200);
  });
});

describe("POST /api/rooms/[id]/hanja — 저장", () => {
  it("직접 입력: 한자만 뽑아 hanja upsert(info_missing)·RPC 호출 후 개수를 돌려준다", async () => {
    state.room = { id: ROOM_ID, hanja_list: { 學: 2 } };
    state.rpcResult = { data: 2, error: null };

    const res = await call({ text: "學問 樂 한글 abc 學" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ found: 3, added: 2, total: 3 });

    // 사전에 없을 때를 대비해 info_missing=true로 넣되, 기존 행은 건드리지 않는다
    const [rows, options] = upsert.mock.calls[0];
    expect(rows).toEqual([
      { hanja: "學", info_missing: true },
      { hanja: "問", info_missing: true },
      { hanja: "樂", info_missing: true },
    ]);
    expect(options).toEqual({ onConflict: "hanja", ignoreDuplicates: true });

    expect(rpc).toHaveBeenCalledWith("add_hanja_to_room", {
      p_room_id: ROOM_ID,
      p_hanja: ["學", "問", "樂"],
    });
  });

  it("파일 업로드(TXT)도 같은 흐름으로 저장한다", async () => {
    state.rpcResult = { data: 2, error: null };
    const res = await call({ file: new File(["天 地 hello"], "a.txt") });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ found: 2, added: 2, total: 2 });
  });

  it("같은 내용을 다시 올리면 added가 0이고 total은 그대로", async () => {
    state.room = { id: ROOM_ID, hanja_list: { 天: 4, 地: 1 } };
    state.rpcResult = { data: 0, error: null };
    const res = await call({ text: "天地" });
    expect(await res.json()).toEqual({ found: 2, added: 0, total: 2 });
  });

  it("RPC가 null을 돌려줘도 0으로 처리한다", async () => {
    state.rpcResult = { data: null, error: null };
    const res = await call({ text: "天" });
    expect(await res.json()).toEqual({ found: 1, added: 0, total: 0 });
  });

  it("hanja 저장 실패 시 500, 방 갱신은 하지 않는다", async () => {
    state.upsertError = { message: "boom" };
    const res = await call({ text: "天" });
    expect(res.status).toBe(500);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("RPC 실패 시 500", async () => {
    state.rpcResult = { data: null, error: { message: "boom" } };
    expect((await call({ text: "天" })).status).toBe(500);
  });
});
