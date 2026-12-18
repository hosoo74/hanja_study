"use client";

import { useActionState, useState } from "react";
import { login, signup, type AuthState } from "./actions";

const initial: AuthState = {};

export default function LoginForm() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [loginState, loginAction, loginPending] = useActionState(login, initial);
  const [signupState, signupAction, signupPending] = useActionState(
    signup,
    initial,
  );

  const isLogin = mode === "login";
  const state = isLogin ? loginState : signupState;
  const pending = isLogin ? loginPending : signupPending;

  return (
    <div className="card">
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={isLogin}
          className={isLogin ? "tab active" : "tab"}
          onClick={() => setMode("login")}
        >
          로그인
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={!isLogin}
          className={!isLogin ? "tab active" : "tab"}
          onClick={() => setMode("signup")}
        >
          회원가입
        </button>
      </div>

      <form action={isLogin ? loginAction : signupAction} className="form">
        <label>
          이메일
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            autoFocus
          />
        </label>
        <label>
          비밀번호
          <input
            name="password"
            type="password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            minLength={isLogin ? undefined : 6}
            required
          />
          {!isLogin && <small>6자 이상</small>}
        </label>

        {state.error && (
          <p className="error" role="alert">
            {state.error}
          </p>
        )}

        <button type="submit" className="primary" disabled={pending}>
          {pending ? "처리 중..." : isLogin ? "로그인" : "가입하고 시작하기"}
        </button>
      </form>
    </div>
  );
}
