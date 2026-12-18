import LoginForm from "./login-form";

export const metadata = { title: "로그인 · 한자 학습 카드" };

export default function LoginPage() {
  return (
    <main className="container narrow">
      <h1 className="title">한자 학습 카드</h1>
      <p className="subtitle">유인물을 올리면 한자 카드가 만들어져요.</p>
      <LoginForm />
    </main>
  );
}
