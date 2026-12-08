"use client";

import { useEffect, useState } from "react";
import { Button, Card } from "@/components/ui";

type Question = { prompt: string; answer: number; options: number[] };

function makeQuestion(): Question {
  const a = Math.floor(Math.random() * 9) + 1;
  const b = Math.floor(Math.random() * 9) + 1;
  const plus = Math.random() > 0.5;
  const answer = plus ? a + b : Math.max(a, b) - Math.min(a, b);
  const options = new Set<number>([answer]);
  while (options.size < 4) options.add(Math.max(0, answer + Math.floor(Math.random() * 9) - 4));
  return {
    prompt: `${a} ${plus ? "+" : "−"} ${b} = ?`,
    answer,
    options: [...options].sort(() => Math.random() - 0.5),
  };
}

export function MathGame() {
  const [question, setQuestion] = useState<Question>(() => makeQuestion());
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [message, setMessage] = useState("Pick the right answer! 🎯");

  useEffect(() => {
    setBest(Number(localStorage.getItem("jokpe-edutrk-best") ?? 0));
  }, []);

  function answer(value: number) {
    if (value === question.answer) {
      const next = score + 1;
      setScore(next);
      setMessage("Correct! Amazing work! 🎉");
      if (next > best) {
        setBest(next);
        localStorage.setItem("jokpe-edutrk-best", String(next));
      }
    } else {
      setScore(0);
      setMessage(`Not quite — the answer was ${question.answer}. Try again! 💪`);
    }
    setQuestion(makeQuestion());
  }

  return (
    <Card tint="sky">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-ink">🧠 Quick Maths</h2>
          <p className="text-sm font-bold text-ink/60">Fun practice only — it does not affect official scores.</p>
        </div>
        <div className="flex gap-2">
          <span className="rounded-full bg-sunshine px-3 py-1.5 text-sm font-black text-ink">⭐ Score {score}</span>
          <span className="rounded-full bg-white px-3 py-1.5 text-sm font-black text-ink">🏆 Best {best}</span>
        </div>
      </div>

      <div className="mt-6 rounded-blob border-[3px] border-ink/10 bg-white px-4 py-8 text-center shadow-pop">
        <p className="text-5xl font-black tracking-tight text-grape sm:text-6xl">{question.prompt}</p>
      </div>

      <p className="mt-5 text-center text-sm font-extrabold text-ink/70">{message}</p>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {question.options.map((option) => (
          <Button key={option} tone="grape" className="text-2xl" onClick={() => answer(option)}>
            {option}
          </Button>
        ))}
      </div>
    </Card>
  );
}
