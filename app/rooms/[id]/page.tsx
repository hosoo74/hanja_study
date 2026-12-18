import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AddHanjaForm from "./add-hanja-form";

async function RoomContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // uuid 형식이 아니면 DB 오류가 나므로 먼저 걸러낸다.
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  // 남의 학습방이면 RLS 때문에 조회되지 않아 "없는 방"과 똑같이 처리된다.
  const { data: room } = await supabase
    .from("rooms")
    .select("id, name, hanja_list")
    .eq("id", id)
    .maybeSingle();

  if (!room) notFound();

  const count = Object.keys(room.hanja_list ?? {}).length;

  return (
    <>
      <header className="topbar">
        <div>
          <Link href="/rooms" className="back">
            ← 학습방 목록
          </Link>
          <h1 className="title">{room.name}</h1>
        </div>
      </header>

      <section className="empty">
        <p>
          {count === 0
            ? "아직 한자가 없어요. 아래에서 파일을 올리거나 직접 입력해 보세요."
            : `한자 ${count}개가 들어 있어요.`}
        </p>
        <p className="muted">카드 학습은 다음 단계(M3)에서 만듭니다.</p>
      </section>

      <AddHanjaForm roomId={room.id} />
    </>
  );
}

export default function RoomPage(props: PageProps<"/rooms/[id]">) {
  return (
    <main className="container">
      <Suspense fallback={<p className="muted">불러오는 중...</p>}>
        <RoomContent params={props.params} />
      </Suspense>
    </main>
  );
}
