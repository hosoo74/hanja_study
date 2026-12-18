import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatLines, orderHanja } from "@/lib/hanja/cards";
import AddHanjaForm from "./add-hanja-form";
import CardStudy, { type Card } from "./card-study";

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

  const counts = (room.hanja_list ?? {}) as Record<string, number>;
  const order = orderHanja(counts); // 입장할 때마다 새로 계산

  // hanja 행을 조각으로 나눠 조회(URL 길이 제한 회피)
  const rows = new Map<
    string,
    { meanings: string[]; readings: string[]; pairs: unknown; info_missing: boolean }
  >();
  for (let i = 0; i < order.length; i += 200) {
    const { data } = await supabase
      .from("hanja")
      .select("hanja, meanings, readings, pairs, info_missing")
      .in("hanja", order.slice(i, i + 200));
    for (const r of data ?? []) rows.set(r.hanja, r);
  }

  const cards: Card[] = order.map((h) => {
    const r = rows.get(h);
    return {
      hanja: h,
      missing: !r || r.info_missing,
      lines: r ? formatLines(r.pairs, r.meanings, r.readings) : [],
    };
  });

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

      {cards.length === 0 ? (
        <section className="empty">
          <p>한자가 없습니다. 파일을 올려 주세요.</p>
        </section>
      ) : (
        <CardStudy roomId={room.id} cards={cards} />
      )}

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
