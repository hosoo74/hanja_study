import { redirect } from "next/navigation";

// 첫 화면은 학습방 목록. 로그인 안 했으면 proxy가 /login으로 보낸다.
export default function Home() {
  redirect("/rooms");
}
