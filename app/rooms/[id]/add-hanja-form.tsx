"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Result = { found: number; added: number; total: number };

export default function AddHanjaForm({ roomId }: { roomId: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"file" | "text">("file");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  function switchMode(next: "file" | "text") {
    setMode(next);
    setError(null);
    setResult(null);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);

    setPending(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}/hanja`, {
        method: "POST",
        body: data,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }
      setResult(body as Result);
      form.reset();
      router.refresh(); // 방 안의 한자 개수 갱신
    } catch {
      setError("서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="card add-hanja">
      <h2 className="section-title">한자 추가하기</h2>
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "file"}
          className={mode === "file" ? "tab active" : "tab"}
          onClick={() => switchMode("file")}
        >
          파일 올리기
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "text"}
          className={mode === "text" ? "tab active" : "tab"}
          onClick={() => switchMode("text")}
        >
          직접 입력
        </button>
      </div>

      {/* key를 바꿔 탭을 전환할 때 입력 내용을 비운다 */}
      <form key={mode} onSubmit={onSubmit} className="form">
        {mode === "file" ? (
          <label>
            TXT, DOCX, 텍스트 PDF (5MB 이하)
            <input
              name="file"
              type="file"
              accept=".txt,.docx,.pdf"
              required
            />
          </label>
        ) : (
          <label>
            한자가 들어 있는 글을 붙여넣어 주세요
            <textarea
              name="text"
              rows={6}
              maxLength={50000}
              placeholder="한글·영어·숫자가 섞여 있어도 한자만 골라 담아요. 예) 學而時習之 不亦說乎"
              required
            />
          </label>
        )}

        <p className="hint">한자만 골라 담고, 이미 있는 한자는 다시 넣지 않아요.</p>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {result && (
          <p className="success" role="status">
            한자 {result.found}개를 찾았고, 새로 {result.added}개를 담았어요.
            (학습방 전체 {result.total}개)
          </p>
        )}

        <button type="submit" className="primary" disabled={pending}>
          {pending ? "처리 중..." : "한자 추가"}
        </button>
      </form>
    </section>
  );
}
