"use client";

import { useActionState } from "react";
import { createRoom, type RoomState } from "./actions";

const initial: RoomState = {};

export default function CreateRoomForm({ primary }: { primary?: boolean }) {
  const [state, action, pending] = useActionState(createRoom, initial);

  return (
    <form action={action} className="inline-form">
      <input
        name="name"
        type="text"
        placeholder="학습방 이름 (예: 한문 1단원)"
        maxLength={50}
        required
        aria-label="학습방 이름"
      />
      <button
        type="submit"
        className={primary ? "primary" : "secondary"}
        disabled={pending}
      >
        {pending ? "만드는 중..." : "학습방 만들기"}
      </button>
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
