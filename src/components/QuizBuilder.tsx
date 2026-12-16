"use client";

import { useState } from "react";
import { createDeveloperQuiz } from "@/app/actions";
import { CLASS_BANDS, CLASS_BAND_META } from "@/lib/resources";

type SubjectOption = { id: string; name: string; emoji: string };

type DraftQuestion = {
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  answer: number;
};

const inputClass =
  "w-full rounded-2xl border-[3px] border-ink/15 bg-white px-4 py-3 text-base font-semibold text-ink outline-none transition placeholder:text-ink/35 focus:border-grape focus:ring-4 focus:ring-grape/15";
const labelClass = "mb-1.5 block text-sm font-extrabold text-ink/80";

function blankQuestion(): DraftQuestion {
  return { question: "", optionA: "", optionB: "", optionC: "", optionD: "", answer: 0 };
}

export function QuizBuilder({ subjects }: { subjects: SubjectOption[] }) {
  const [questions, setQuestions] = useState<DraftQuestion[]>([blankQuestion()]);

  function update(index: number, key: keyof DraftQuestion, value: string | number) {
    setQuestions((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item
      )
    );
  }

  return (
    <form action={createDeveloperQuiz} className="grid gap-6">
      <section className="rounded-blob border-[3px] border-ink/10 bg-white p-5 shadow-soft sm:p-7">
        <h2 className="text-xl font-black text-ink">🧠 Quiz details</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="quiz-title">
              Quiz title
            </label>
            <input
              id="quiz-title"
              name="title"
              required
              minLength={3}
              maxLength={160}
              className={inputClass}
              placeholder="e.g. Fractions Fun Quiz"
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="quiz-description">
              Description (optional)
            </label>
            <textarea
              id="quiz-description"
              name="description"
              rows={3}
              maxLength={4000}
              className={inputClass}
              placeholder="What will learners practise?"
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="quiz-band">
              Class band
            </label>
            <select id="quiz-band" name="band" className={inputClass} defaultValue="PRIMARY">
              <option value="">All classes</option>
              {CLASS_BANDS.map((band) => (
                <option key={band} value={band}>
                  {CLASS_BAND_META[band].emoji} {CLASS_BAND_META[band].label} —{" "}
                  {CLASS_BAND_META[band].description}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass} htmlFor="quiz-subject">
              Subject
            </label>
            <select id="quiz-subject" name="subjectId" className={inputClass} defaultValue="">
              <option value="">— no subject —</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.emoji} {subject.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass} htmlFor="quiz-emoji">
              Emoji
            </label>
            <input
              id="quiz-emoji"
              name="emoji"
              maxLength={8}
              defaultValue="🧠"
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {questions.map((item, index) => (
        <section
          key={index}
          className="rounded-blob border-[3px] border-ink/10 bg-sunshine/20 p-5 shadow-soft sm:p-7"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-black text-ink">Question {index + 1}</h2>
            {questions.length > 1 && (
              <button
                type="button"
                aria-label={`Remove question ${index + 1}`}
                onClick={() => setQuestions((current) => current.filter((_, i) => i !== index))}
                className="rounded-2xl border-2 border-ink/10 bg-white px-4 py-2 text-sm font-black text-ink/60 transition hover:bg-bubblegum/15"
              >
                🗑️ Remove
              </button>
            )}
          </div>

          <div className="mt-5">
            <label className={labelClass} htmlFor={`question-${index}`}>
              Question
            </label>
            <input
              id={`question-${index}`}
              name="question"
              required
              minLength={3}
              maxLength={500}
              value={item.question}
              onChange={(event) => update(index, "question", event.target.value)}
              className={inputClass}
              placeholder="e.g. What is 1/2 + 1/4?"
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {(["A", "B", "C", "D"] as const).map((letter, optionIndex) => {
              const key = `option${letter}` as keyof DraftQuestion;
              return (
                <div key={letter}>
                  <label className={labelClass} htmlFor={`option-${index}-${letter}`}>
                    Option {letter}
                  </label>
                  <input
                    id={`option-${index}-${letter}`}
                    name={key}
                    required
                    maxLength={300}
                    value={String(item[key])}
                    onChange={(event) => update(index, key, event.target.value)}
                    className={inputClass}
                    placeholder={`Answer ${letter}`}
                  />
                </div>
              );
            })}
          </div>

          <div className="mt-4 max-w-xs">
            <label className={labelClass} htmlFor={`answer-${index}`}>
              Correct answer
            </label>
            <select
              id={`answer-${index}`}
              name="answer"
              value={item.answer}
              onChange={(event) => update(index, "answer", Number(event.target.value))}
              className={inputClass}
            >
              <option value={0}>A</option>
              <option value={1}>B</option>
              <option value={2}>C</option>
              <option value={3}>D</option>
            </select>
          </div>
        </section>
      ))}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => setQuestions((current) => [...current, blankQuestion()])}
          className="inline-flex min-h-12 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-white px-5 py-3 font-extrabold text-ink shadow-pop transition hover:-translate-y-0.5"
        >
          ➕ Add another question
        </button>
        <button
          type="submit"
          className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-grape px-5 py-3 text-lg font-extrabold text-white shadow-pop transition hover:-translate-y-0.5"
        >
          🚀 Publish quiz to every school
        </button>
      </div>
    </form>
  );
}
