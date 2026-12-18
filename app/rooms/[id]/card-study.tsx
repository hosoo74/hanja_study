"use client";

import { useState } from "react";
import { markSeen } from "./actions";

export type Card = { hanja: string; lines: string[]; missing: boolean };

export default function CardStudy({ roomId, cards }: { roomId: string; cards: Card[] }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  if (index >= cards.length) {
    return (
      <section className="card study-end">
        <p>모든 한자를 한 바퀴 돌았어요 🎉</p>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setIndex(0);
            setFlipped(false);
          }}
        >
          처음부터 다시 보기
        </button>
        <p className="hint">페이지를 새로 열면 횟수에 맞춰 순서가 다시 정해져요.</p>
      </section>
    );
  }

  const card = cards[index];

  function flip() {
    if (flipped) return;
    setFlipped(true);
    // 사전에 없는 한자도 훈음을 확인한 것이므로 똑같이 센다.
    void markSeen(roomId, card.hanja);
  }

  function next() {
    setFlipped(false);
    setIndex((i) => i + 1);
  }

  return (
    <section className="card study">
      <p className="muted study-progress">
        {index + 1} / {cards.length}
      </p>
      <div className="study-face" aria-live="polite">
        <span className="study-hanja">{card.hanja}</span>
        {flipped &&
          (card.missing ? (
            <p className="muted">한자정보 없음</p>
          ) : (
            <ul className="study-lines">
              {card.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ))}
      </div>
      {flipped ? (
        <button type="button" className="primary" onClick={next}>
          {index + 1 < cards.length ? "다음 한자" : "끝내기"}
        </button>
      ) : (
        <div className="study-actions">
          <button type="button" className="primary" onClick={flip}>
            훈음 보기
          </button>
          <button type="button" className="secondary" onClick={next}>
            건너뛰기
          </button>
        </div>
      )}
    </section>
  );
}
