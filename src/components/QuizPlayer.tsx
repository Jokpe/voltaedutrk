"use client";

import { useState } from "react";

export type QuizQuestionData = {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation?: string;
};

const LETTERS = ["A", "B", "C", "D"] as const;

export function QuizPlayer({ questions }: { questions: QuizQuestionData[] }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const score = questions.filter((question) => answers[question.id] === question.answerIndex).length;

  return (
    <div className="mt-4 rounded-3xl border-2 border-ink/10 bg-cream p-4">
      <h4 className="text-base font-black text-ink">🧠 Quiz time — {questions.length} questions</h4>
      <p className="mt-1 text-xs font-bold text-ink/55">Tap an answer for each question, then check your score.</p>

      <div className="mt-4 space-y-4">
        {questions.map((question, index) => (
          <div key={question.id} className="rounded-2xl border-2 border-ink/10 bg-white p-4">
            <p className="font-black text-ink">
              {index + 1}. {question.prompt}
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {question.options.map((option, optionIndex) => {
                const selected = answers[question.id] === optionIndex;
                const correct = submitted && optionIndex === question.answerIndex;
                const wrong = submitted && selected && optionIndex !== question.answerIndex;
                return (
                  <label
                    key={`${question.id}-${optionIndex}`}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-2 text-sm font-bold transition ${
                      correct
                        ? "border-mint bg-mint/20 text-ink"
                        : wrong
                          ? "border-bubblegum bg-bubblegum/15 text-ink"
                          : selected
                            ? "border-grape bg-grape/10 text-ink"
                            : "border-ink/10 bg-white text-ink/75 hover:bg-cream"
                    }`}
                  >
                    <input
                      type="radio"
                      name={question.id}
                      checked={selected}
                      disabled={submitted}
                      onChange={() =>
                        setAnswers((current) => ({ ...current, [question.id]: optionIndex }))
                      }
                      className="h-4 w-4 accent-grape"
                    />
                    <span className="font-black">{LETTERS[optionIndex]}.</span> {option}
                  </label>
                );
              })}
            </div>
            {submitted && (
              <div className="mt-2 text-xs font-black text-ink/60">
                <p>
                  {answers[question.id] === question.answerIndex
                    ? "✅ Correct!"
                    : `❌ Correct answer: ${LETTERS[question.answerIndex]}`}
                </p>
                {question.explanation && (
                  <p className="mt-1 font-semibold text-ink/70">💡 {question.explanation}</p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {!submitted ? (
          <button
            type="button"
            onClick={() => setSubmitted(true)}
            disabled={Object.keys(answers).length < questions.length}
            className="rounded-2xl border-[3px] border-ink/10 bg-grape px-5 py-3 font-extrabold text-white shadow-pop transition hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0"
          >
            ✅ Check my score
          </button>
        ) : (
          <>
            <span className="rounded-2xl bg-sunshine px-4 py-2 font-black text-ink">
              You scored {score} / {questions.length}
            </span>
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setSubmitted(false);
              }}
              className="rounded-2xl border-[3px] border-ink/10 bg-white px-4 py-2 font-extrabold text-ink shadow-pop transition hover:-translate-y-0.5"
            >
              🔄 Try again
            </button>
          </>
        )}
      </div>
    </div>
  );
}
