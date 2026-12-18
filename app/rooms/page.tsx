import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/login/actions";
import CreateRoomForm from "./create-room-form";

export const metadata = { title: "학습방 · 한자 학습 카드" };

async function RoomsContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // RLS 덕분에 본인 학습방만 조회된다.
  const { data: rooms, error } = await supabase
    .from("rooms")
    .select("id, name, hanja_list, created_at")
    .order("created_at", { ascending: false });

  return (
    <>
      <header className="topbar">
        <h1 className="title">내 학습방</h1>
        <div className="topbar-right">
          <span className="muted">{user?.email}</span>
          <form action={logout}>
            <button type="submit" className="secondary">
              로그아웃
            </button>
          </form>
        </div>
      </header>

      {error && (
        <p className="error" role="alert">
          학습방 목록을 불러오지 못했습니다.
        </p>
      )}

      {rooms && rooms.length === 0 && (
        <section className="empty">
          <p>아직 학습방이 없어요. 첫 학습방을 만들어 보세요.</p>
          <CreateRoomForm primary />
        </section>
      )}

      {rooms && rooms.length > 0 && (
        <>
          <ul className="room-list">
            {rooms.map((room) => {
              const count = Object.keys(room.hanja_list ?? {}).length;
              return (
                <li key={room.id}>
                  <Link href={`/rooms/${room.id}`} className="room-item">
                    <span className="room-name">{room.name}</span>
                    <span className="muted">한자 {count}개</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <section className="new-room">
            <h2>새 학습방</h2>
            <CreateRoomForm />
          </section>
        </>
      )}
    </>
  );
}

export default function RoomsPage() {
  // 로그인 정보(쿠키)를 읽는 부분은 Suspense 안에서 요청마다 렌더링한다.
  return (
    <main className="container">
      <Suspense fallback={<p className="muted">불러오는 중...</p>}>
        <RoomsContent />
      </Suspense>
    </main>
  );
}
