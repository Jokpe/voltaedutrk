/**
 * Offline-friendly curriculum question banks for class-level Arcade games.
 *
 * Maths rounds are generated procedurally so learners get fresh, unlimited
 * practice across every basic-education topic. Science and English rounds are
 * curated by class band and topic; spelling and memory banks scale by band.
 * Client-safe: no Prisma or server imports.
 */

import type { GameBand } from "@/lib/game-bands";
import type { CurriculumGame } from "@/lib/curriculum-games";
import {
  buildMemoryDeck, scrambleWord, shuffle,
  type ChoiceQuestion, type MathPair, type MemoryCard, type SpellingWord,
} from "@/lib/game-data";
import { GAME_LIMITS } from "@/lib/games";

export type CurriculumSpellingRound = SpellingWord & { letters: string[] };

export type CurriculumRound =
  | { kind: "QUIZ"; questions: ChoiceQuestion[] }
  | { kind: "SPELLING"; rounds: CurriculumSpellingRound[] }
  | { kind: "MEMORY"; cards: MemoryCard[] };

const QUIZ_COUNT = GAME_LIMITS.CLASS_QUIZ.total;
const SPELLING_COUNT = GAME_LIMITS.CLASS_SPELLING.total;
const MEMORY_COUNT = GAME_LIMITS.CLASS_MEMORY.total;

function randomInt(min: number, max: number, random: () => number): number {
  return min + Math.floor(random() * (max - min + 1));
}

function pickOne<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

function textChoice(
  emoji: string,
  prompt: string,
  answer: string,
  wrong: readonly string[],
  random: () => number,
  passage?: string
): ChoiceQuestion {
  const uniqueWrong: string[] = [];
  for (const value of wrong) {
    if (value !== answer && !uniqueWrong.includes(value)) uniqueWrong.push(value);
    if (uniqueWrong.length === 3) break;
  }
  let fallback = 2;
  while (uniqueWrong.length < 3) {
    const candidate = `${answer} (${fallback})`;
    if (!uniqueWrong.includes(candidate)) uniqueWrong.push(candidate);
    fallback += 1;
  }
  const options = shuffle([answer, ...uniqueWrong], random);
  return { emoji, prompt, options, answerIndex: options.indexOf(answer), passage };
}

function numericChoice(
  emoji: string,
  prompt: string,
  answer: number,
  random: () => number,
  options?: { min?: number; suffix?: string; deltas?: readonly number[]; passage?: string }
): ChoiceQuestion {
  const values = new Set<number>([answer]);
  const deltas = options?.deltas ?? [-4, -3, -2, -1, 1, 2, 3, 4, 5, 10];
  for (const delta of shuffle(deltas, random)) {
    const candidate = answer + delta;
    if (options?.min !== undefined && candidate < options.min) continue;
    values.add(candidate);
    if (values.size === 4) break;
  }
  let step = 1;
  while (values.size < 4) {
    const candidate = answer + step * 7 + 1;
    if (options?.min === undefined || candidate >= options.min) values.add(candidate);
    step += 1;
  }
  const choices = shuffle([...values], random);
  const suffix = options?.suffix ?? "";
  return {
    emoji,
    prompt,
    options: choices.map((value) => `${value}${suffix}`),
    answerIndex: choices.indexOf(answer),
    passage: options?.passage,
  };
}

function shuffleOptions(question: ChoiceQuestion, random: () => number): ChoiceQuestion {
  const order = shuffle(question.options.map((_, index) => index), random);
  return {
    ...question,
    options: order.map((index) => question.options[index]),
    answerIndex: order.indexOf(question.answerIndex),
  };
}

function pickQuestions(bank: readonly ChoiceQuestion[], count: number, random: () => number): ChoiceQuestion[] {
  return shuffle(bank, random).slice(0, count).map((question) => shuffleOptions(question, random));
}

/* ------------------------------------------------------------------ */
/* Mathematics: procedural generators by band and topic                 */
/* ------------------------------------------------------------------ */

export const MATHS_TOPICS = [
  "number-sense", "operations", "fractions-percent", "shapes-measure",
] as const;
export type MathsTopic = (typeof MATHS_TOPICS)[number];

export function isMathsTopic(topic: string): topic is MathsTopic {
  return (MATHS_TOPICS as readonly string[]).includes(topic);
}

function mathsNumberSense(band: GameBand, random: () => number): ChoiceQuestion[] {
  if (band === "KG") {
    const item = pickOne([
      { emoji: "🍎", name: "apples" }, { emoji: "🐟", name: "fish" },
      { emoji: "✏️", name: "pencils" }, { emoji: "🌸", name: "flowers" },
      { emoji: "🍌", name: "bananas" },
    ], random);
    const count = randomInt(2, 9, random);
    const after = randomInt(1, 9, random);
    const before = randomInt(2, 10, random);
    const start = randomInt(1, 6, random);
    const jump = randomInt(1, 3, random);
    const numbers = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], random).slice(0, 4);
    const biggest = Math.max(...numbers);
    return [
      numericChoice("👀", `How many ${item.name} do you see? ${item.emoji.repeat(count)}`, count, random, { min: 1 }),
      numericChoice("➡️", `What number comes right after ${after}?`, after + 1, random, { min: 1 }),
      numericChoice("⬅️", `What number comes right before ${before}?`, before - 1, random, { min: 0 }),
      textChoice("🏆", "Which number is the biggest?", String(biggest), numbers.filter((n) => n !== biggest).map(String), random),
      numericChoice("👣", `Start at ${start} and count ${jump} more. Where do you land?`, start + jump, random, { min: 1 }),
    ];
  }
  if (band === "LOWER_PRIMARY") {
    const tens = randomInt(2, 9, random);
    let ones = randomInt(1, 9, random);
    if (ones === tens) ones = ones === 9 ? 1 : ones + 1;
    const value = tens * 10 + ones;
    const start = randomInt(2, 20, random);
    const step = pickOne([2, 3, 5, 10], random);
    const roundNumber = randomInt(11, 98, random);
    const even = randomInt(1, 9, random) * 2;
    const odds = shuffle([1, 3, 5, 7, 9, 11, 13, 15], random).filter((n) => n !== even - 1).slice(0, 3);
    return [
      textChoice("🔟", `In ${value}, what is the value of the ${tens}?`, String(tens * 10),
        [String(tens), String(ones), String(ones * 10)], random),
      textChoice("⚖️", `Which number is greater: ${tens}${ones} or ${ones}${tens}?`,
        String(Math.max(tens * 10 + ones, ones * 10 + tens)),
        [String(Math.min(tens * 10 + ones, ones * 10 + tens)), String(tens + ones), String(tens * 10)], random),
      numericChoice("🔁", `What comes next in the pattern: ${start}, ${start + step}, ${start + step * 2}, ?`,
        start + step * 3, random, { min: 1 }),
      numericChoice("🎯", `Round ${roundNumber} to the nearest 10.`,
        Math.round(roundNumber / 10) * 10, random, { deltas: [-10, -1, 1, 10] }),
      textChoice("✔️", "Which of these is an even number?", String(even),
        [...odds.map(String)], random),
    ];
  }
  if (band === "UPPER_PRIMARY") {
    const hundreds = randomInt(1, 9, random);
    const tens = randomInt(0, 9, random);
    const ones = randomInt(0, 9, random);
    const number = hundreds * 100 + tens * 10 + ones;
    const start = randomInt(3, 25, random);
    const step = pickOne([4, 5, 6, 9], random);
    const roundNumber = randomInt(120, 890, random);
    const factorBase = pickOne([12, 18, 24, 30, 36], random);
    const factor = pickOne([2, 3, 4, 5, 6, 9].filter((n) => factorBase % n === 0), random);
    return [
      numericChoice("🔢", `In ${number}, which digit is in the tens place?`, tens, random, { min: 0, deltas: [-2, -1, 1, 2, 3] }),
      numericChoice("🔁", `Find the next number: ${start}, ${start + step}, ${start + step * 2}, ?`,
        start + step * 3, random, { min: 1 }),
      numericChoice("🎯", `Round ${roundNumber} to the nearest 100.`,
        Math.round(roundNumber / 100) * 100, random, { deltas: [-100, -10, 10, 100] }),
      textChoice("🧩", `Which number is a factor of ${factorBase}?`, String(factor),
        [String(factor + 1), String(factor + 2), String(factor + 5)], random),
      textChoice("⭐", "Which of these numbers is a prime number?",
        pickOne(["7", "11", "13", "17"], random),
        ["9", "15", "21", "25"], random),
    ];
  }
  if (band === "JHS") {
    const a = randomInt(2, 9, random);
    const b = randomInt(2, 9, random);
    const hcf = (x: number, y: number): number => (y === 0 ? x : hcf(y, x % y));
    const gcd = hcf(a * 3, b * 3);
    return [
      textChoice("🧮", "Which of these is a prime number?",
        pickOne(["17", "19", "23", "29", "31"], random),
        ["21", "27", "33", "39", "51"], random),
      numericChoice("🤝", `Find the HCF of ${a * 3} and ${b * 3}.`, gcd, random, { min: 1 }),
      numericChoice("🔁", `Find the LCM of ${a} and ${b}.`,
        (a * b) / hcf(a, b), random, { min: 1 }),
      textChoice("💻", "Convert the binary number 1011_2 to base ten.", "11",
        ["9", "10", "13"], random),
      textChoice("🔬", "Write 4,500 in standard form.", "4.5 x 10^3",
        ["45 x 10^2", "0.45 x 10^4", "4.5 x 10^2"], random),
    ];
  }
  const base = pickOne([2, 3, 5], random);
  const square = randomInt(3, 9, random);
  return [
    numericChoice("⚡", `Evaluate ${base}^3 + ${square}^2.`, base ** 3 + square ** 2, random, { min: 1 }),
    textChoice("🧱", "Write 36 as a product of prime factors.", "2^2 x 3^2",
      ["2^3 x 3", "4 x 9", "2 x 18"], random),
    numericChoice("🤝", "Find the HCF of 24 and 36.", 12, random, { min: 1 }),
    textChoice("💻", "Convert 234_5 to base ten.", "69", ["59", "64", "74"], random),
    textChoice("🔬", "Write 0.0032 in standard form.", "3.2 x 10^-^3",
      ["3.2 x 10^3", "32 x 10^-^2", "0.32 x 10^-^2"], random),
  ];
}

function mathsOperations(band: GameBand, random: () => number): ChoiceQuestion[] {
  if (band === "KG") {
    const a = randomInt(1, 6, random);
    const b = randomInt(1, 4, random);
    const c = randomInt(a + b, 10, random);
    const e = randomInt(2, 8, random);
    const f = randomInt(1, e, random);
    return [
      numericChoice("🍎", `You have ${a} mangoes and get ${b} more. How many now?`, a + b, random, { min: 0 }),
      numericChoice("➕", `What is ${a} + ${b}?`, a + b, random, { min: 0 }),
      numericChoice("➖", `What is ${c} - ${b}?`, c - b, random, { min: 0 }),
      numericChoice("✏️", `There are ${e} pencils. You give away ${f}. How many are left?`, e - f, random, { min: 0 }),
      numericChoice("🐟", `Count ${a} + ${b} + 1 fish. How many fish?`, a + b + 1, random, { min: 0 }),
    ];
  }
  if (band === "LOWER_PRIMARY") {
    const a = randomInt(12, 59, random);
    const b = randomInt(5, 35, random);
    const timesA = randomInt(2, 5, random);
    const timesB = randomInt(2, 9, random);
    const share = randomInt(2, 5, random);
    const each = randomInt(2, 8, random);
    const price = randomInt(2, 9, random);
    return [
      numericChoice("➕", `What is ${a} + ${b}?`, a + b, random, { min: 0 }),
      numericChoice("➖", `What is ${a + b} - ${b}?`, a, random, { min: 0 }),
      numericChoice("✖️", `What is ${timesA} x ${timesB}?`, timesA * timesB, random, { min: 0 }),
      numericChoice("🍲", `Share ${share * each} oranges equally among ${share} friends. How many each?`, each, random, { min: 1 }),
      numericChoice("💵", `A book costs GHGHS  ${price}. How much do 3 books cost?`, price * 3, random, { min: 1, suffix: " cedis" }),
    ];
  }
  if (band === "UPPER_PRIMARY") {
    const a = randomInt(12, 49, random);
    const b = randomInt(2, 9, random);
    const divisor = randomInt(3, 9, random);
    const quotient = randomInt(3, 12, random);
    const dividend = divisor * quotient + randomInt(1, divisor - 1, random);
    const price = randomInt(4, 18, random);
    return [
      numericChoice("✖️", `What is ${a} x ${b}?`, a * b, random, { min: 0 }),
      numericChoice("➗", `What is ${divisor * quotient} / ${divisor}?`, quotient, random, { min: 0 }),
      numericChoice("🧾", `When ${dividend} is divided by ${divisor}, what is the remainder?`,
        dividend % divisor, random, { min: 0, deltas: [-2, -1, 1, 2, 3] }),
      numericChoice("💵", `One exercise book costs GHGHS  ${price}. How much do 5 books cost?`,
        price * 5, random, { min: 1, suffix: " cedis" }),
      numericChoice("🧮", `Work out ${b} x ${b} + ${a}.`, b * b + a, random, { min: 0 }),
    ];
  }
  if (band === "JHS") {
    const a = randomInt(2, 9, random);
    const b = randomInt(2, 9, random);
    const c = randomInt(2, 9, random);
    const neg = randomInt(3, 12, random);
    return [
      numericChoice("🧮", `Work out ${a} + ${b} x ${c} (multiply first).`, a + b * c, random, { min: 0 }),
      numericChoice("➗", `Simplify 18 / 3 x ${a}.`, 6 * a, random, { min: 0 }),
      numericChoice("❄️", `What is ${-neg} + ${neg + 5}?`, 5, random, { deltas: [-5, -2, 2, 5] }),
      numericChoice("⚡", `Evaluate 2^3 x 3^2.`, 72, random, { min: 1 }),
      textChoice("🧠", "Solve for x: 3x = 21", "x = 7", ["x = 6", "x = 9", "x = 18"], random),
    ];
  }
  return [
    numericChoice("🧮", "Evaluate 25 - 4 x 3 + 6.", 19, random, { deltas: [-6, -3, 3, 6] }),
    numericChoice("❄️", "What is (-8) x (-3)?", 24, random, { min: 0 }),
    numericChoice("⚡", "Simplify (2^3)^2.", 64, random, { min: 1 }),
    textChoice("🧠", "Solve for x: 4x - 5 = 19", "x = 6", ["x = 5", "x = 7", "x = 24"], random),
    textChoice("📐", "Expand (x + 2)(x + 3).", "x^2 + 5x + 6",
      ["x^2 + 6x + 5", "x^2 + 5x + 5", "x^2 + x + 6"], random),
  ];
}

function mathsFractionsPercent(band: GameBand, random: () => number): ChoiceQuestion[] {
  if (band === "KG") {
    const even = randomInt(2, 5, random) * 2;
    const quarters = randomInt(1, 4, random) * 4;
    return [
      numericChoice("🍰", `Share ${even} mangoes equally into 2 groups. How many in each group?`,
        even / 2, random, { min: 1 }),
      numericChoice("🍫", `What is half of ${even}?`, even / 2, random, { min: 1 }),
      numericChoice("🥭", `Share ${quarters} oranges into 4 equal bowls. How many per bowl?`,
        quarters / 4, random, { min: 1 }),
      textChoice("🔺", "Which fraction means one half?", "1/2", ["1/3", "1/4", "2/3"], random),
      textChoice("🟩", "A shape is cut into 4 equal parts. One part is...", "1/4", ["1/2", "1/3", "4/1"], random),
    ];
  }
  if (band === "LOWER_PRIMARY") {
    const denom = pickOne([2, 3, 4, 5], random);
    const whole = denom * randomInt(2, 6, random);
    return [
      numericChoice("🍰", `What is 1/${denom} of ${whole}?`, whole / denom, random, { min: 1 }),
      textChoice("🧩", "Which fraction is equivalent to 1/2?", "2/4", ["1/3", "3/5", "2/3"], random),
      textChoice("📖", "In the fraction 3/5, what is the denominator?", "5", ["3", "8", "2"], random),
      textChoice("📖", "In the fraction 3/5, what is the numerator?", "3", ["5", "8", "2"], random),
      textChoice("✅", "Which fraction is equal to one whole?", "4/4", ["3/4", "1/4", "2/5"], random),
    ];
  }
  if (band === "UPPER_PRIMARY") {
    const denom = pickOne([4, 5, 6, 8, 10], random);
    const a = randomInt(1, denom - 2, random);
    const b = randomInt(1, denom - a - 1, random);
    const percentBase = pickOne([20, 40, 50, 60, 80, 100], random);
    return [
      textChoice("➕", `Work out ${a}/${denom} + ${b}/${denom}.`, `${a + b}/${denom}`,
        [`${a + b}/${denom * 2}`, `${a * b}/${denom}`, `${a + b + 1}/${denom}`], random),
      textChoice("🔁", "Write 0.25 as a fraction in its simplest form.", "1/4",
        ["25/10", "1/2", "2/5"], random),
      numericChoice("💯", `Find 25% of ${percentBase}.`, percentBase / 4, random, { min: 1 }),
      textChoice("🔁", "Write 3/4 as a decimal.", "0.75", ["0.34", "0.25", "0.45"], random),
      textChoice("⚖️", "Share GHGHS  20 in the ratio 1 : 3. What is the larger share?", "GHGHS  15",
        ["GHGHS  5", "GHGHS  10", "GHGHS  12"], random),
    ];
  }
  if (band === "JHS") {
    const base = pickOne([40, 60, 80, 120, 200], random);
    const rate = pickOne([10, 20, 25], random);
    const discount = pickOne([10, 15, 20, 25], random);
    const price = pickOne([80, 120, 160, 200, 400], random);
    return [
      numericChoice("💯", `Find ${rate}% of ${base}.`, (base * rate) / 100, random, { min: 1 }),
      numericChoice("🏷️", `A shirt costs GHGHS  ${price} with a ${discount}% discount. How much is saved?`,
        (price * discount) / 100, random, { min: 1, suffix: " cedis" }),
      textChoice("🔁", "Express 0.6 as a percentage.", "60%", ["6%", "0.6%", "16%"], random),
      textChoice("⚖️", "Simplify the ratio 12 : 18.", "2 : 3", ["3 : 4", "6 : 8", "1 : 2"], random),
      textChoice("🏦", "Find simple interest on GHGHS  100 at 10% per year for 2 years.", "GHGHS  20",
        ["GHGHS  10", "GHGHS  12", "GHGHS  200"], random),
    ];
  }
  return [
    textChoice("💹", "Increase 80 by 15%.", "92", ["95", "88", "68"], random),
    textChoice("🏷️", "After a 20% discount, a GHGHS  250 item costs...", "GHGHS  200",
      ["GHGHS  230", "GHGHS  210", "GHGHS  50"], random),
    textChoice("⚖️", "If 3 notebooks cost GHGHS  18, what do 5 cost?", "GHGHS  30",
      ["GHGHS  24", "GHGHS  36", "GHGHS  45"], random),
    textChoice("🔁", "Write 0.125 as a fraction in lowest terms.", "1/8", ["1/4", "1/5", "1/12"], random),
    textChoice("🏦", "Find the amount on GHGHS  500 at 8% simple interest for 1 year.", "GHGHS  540",
      ["GHGHS  508", "GHGHS  580", "GHGHS  500"], random),
  ];
}

function mathsShapesMeasure(band: GameBand, random: () => number): ChoiceQuestion[] {
  if (band === "KG") {
    const shapes = [
      { prompt: "Which shape is round with no corners?", answer: "Circle", wrong: ["Square", "Triangle", "Rectangle"] },
      { prompt: "Which shape has 3 sides?", answer: "Triangle", wrong: ["Circle", "Square", "Star"] },
      { prompt: "Which shape has 4 equal sides?", answer: "Square", wrong: ["Circle", "Triangle", "Oval"] },
      { prompt: "How many sides does a rectangle have?", answer: "4", wrong: ["2", "3", "5"] },
      { prompt: "Which shape looks like a ball?", answer: "Sphere", wrong: ["Cube", "Cone", "Square"] },
    ];
    return pickQuestions(shapes.map((s) =>
      textChoice("📐", s.prompt, s.answer, s.wrong, random)), QUIZ_COUNT, random);
  }
  if (band === "LOWER_PRIMARY") {
    const hour = randomInt(1, 11, random);
    const length = randomInt(2, 9, random);
    return [
      numericChoice("📏", `A pencil is ${length} cm long and a ruler is ${length + 6} cm. How much longer is the ruler?`,
        6, random, { min: 0, deltas: [-3, -2, 2, 3] }),
      textChoice("🕒", `What time is half past ${hour}?`, `${hour}:30`,
        [`${hour}:00`, `${hour + 1}:00`, `${hour}:15`], random),
      textChoice("💵", "How many pesewas make GHGHS  1?", "100 pesewas",
        ["10 pesewas", "50 pesewas", "1,000 pesewas"], random),
      textChoice("🔺", "How many corners does a triangle have?", "3", ["2", "4", "5"], random),
      textChoice("⚖️", "Which unit is best for measuring the length of a classroom?", "metres",
        ["kilometres", "millimetres", "litres"], random),
    ];
  }
  if (band === "UPPER_PRIMARY") {
    const length = randomInt(4, 15, random);
    const width = randomInt(2, 9, random);
    return [
      numericChoice("📐", `Find the perimeter of a rectangle ${length} cm by ${width} cm.`,
        2 * (length + width), random, { min: 1 }),
      numericChoice("🟦", `Find the area of a rectangle ${length} cm by ${width} cm.`,
        length * width, random, { min: 1 }),
      textChoice("🕒", "How many minutes are in 2 hours 15 minutes?", "135 minutes",
        ["115 minutes", "125 minutes", "150 minutes"], random),
      textChoice("📊", "The marks are 4, 6, 8. What is the mean mark?", "6", ["4", "8", "18"], random),
      textChoice("🥛", "Which unit measures the capacity of a water bottle?", "litres",
        ["kilometres", "kilograms", "centimetres"], random),
    ];
  }
  if (band === "JHS") {
    const length = randomInt(5, 14, random);
    const width = randomInt(3, 9, random);
    const x = randomInt(2, 9, random);
    return [
      textChoice("🔺", "What is the sum of the angles in a triangle?", "180 deg ",
        ["90 deg ", "270 deg ", "360 deg "], random),
      numericChoice("📐", `Find the area of a triangle with base ${2 * width} cm and height ${length} cm.`,
        width * length, random, { min: 1 }),
      textChoice("📏", "A right-angled triangle has sides 6 cm and 8 cm. What is the hypotenuse?", "10 cm",
        ["12 cm", "14 cm", "9 cm"], random),
      textChoice("🧠", `Solve for x: 3x + 4 = ${3 * x + 4}`, `x = ${x}`,
        [`x = ${x + 1}`, `x = ${x + 2}`, `x = ${x - 1}`], random),
      textChoice("🧊", "Find the volume of a cube of side 4 cm.", "64 cm^3",
        ["16 cm^3", "48 cm^3", "12 cm^3"], random),
    ];
  }
  return [
    textChoice("📐", "In a circle, what is the angle in a semicircle?", "90 deg ",
      ["60 deg ", "180 deg ", "360 deg "], random),
    textChoice("📊", "Find the median of 3, 7, 9, 12, 20.", "9", ["7", "10.2", "12"], random),
    textChoice("🧊", "Find the volume of a cuboid 5 cm x 4 cm x 3 cm.", "60 cm^3",
      ["47 cm^3", "12 cm^3", "94 cm^3"], random),
    textChoice("🔺", "Which triangle has all three sides equal?", "Equilateral",
      ["Isosceles", "Scalene", "Right-angled"], random),
    textChoice("🧠", "Solve for x: x^2 = 49 (x > 0)", "x = 7", ["x = 6", "x = 8", "x = 14"], random),
  ];
}

export function mathsQuestions(
  band: GameBand,
  topic: MathsTopic,
  random: () => number = Math.random
): ChoiceQuestion[] {
  switch (topic) {
    case "number-sense": return mathsNumberSense(band, random);
    case "operations": return mathsOperations(band, random);
    case "fractions-percent": return mathsFractionsPercent(band, random);
    case "shapes-measure": return mathsShapesMeasure(band, random);
  }
}

/* ------------------------------------------------------------------ */
/* Science banks - curated by topic and class band                      */
/* ------------------------------------------------------------------ */

export const SCIENCE_TOPICS = [
  "living-things", "matter-energy", "earth-space", "agric-tech",
] as const;
export type ScienceTopic = (typeof SCIENCE_TOPICS)[number];

const LIVING_KG: ChoiceQuestion[] = [
  { emoji: "🌱", prompt: "Which part of a plant takes in water?", options: ["Roots", "Leaves", "Flowers", "Seeds"], answerIndex: 0 },
  { emoji: "☀️", prompt: "What helps a plant make its food?", options: ["Sunlight", "Candy", "Plastic", "Shoes"], answerIndex: 0 },
  { emoji: "🐄", prompt: "Which animal gives us milk?", options: ["Cow", "Lion", "Bird", "Fish"], answerIndex: 0 },
  { emoji: "🐝", prompt: "What do bees make?", options: ["Honey", "Milk", "Bread", "Rice"], answerIndex: 0 },
  { emoji: "👀", prompt: "Which body part do you use to see?", options: ["Eyes", "Ears", "Nose", "Feet"], answerIndex: 0 },
  { emoji: "👂", prompt: "Which body part do you use to hear?", options: ["Ears", "Eyes", "Hands", "Mouth"], answerIndex: 0 },
  { emoji: "🦋", prompt: "A caterpillar grows into a...", options: ["Butterfly", "Goat", "Fish", "Tree"], answerIndex: 0 },
  { emoji: "🐟", prompt: "Which animal lives in water?", options: ["Fish", "Chicken", "Cow", "Dog"], answerIndex: 0 },
];

const LIVING_LOWER: ChoiceQuestion[] = [...LIVING_KG,
  { emoji: "🍃", prompt: "Which part of a plant makes food using sunlight?", options: ["Leaves", "Roots", "Stem", "Flower"], answerIndex: 0 },
  { emoji: "🌰", prompt: "What grows from a seed?", options: ["A plant", "A rock", "A cloud", "A shoe"], answerIndex: 0 },
  { emoji: "🦴", prompt: "What protects your brain?", options: ["Skull", "Ribs", "Skin", "Hair"], answerIndex: 0 },
  { emoji: "❤️", prompt: "Which organ pumps blood around your body?", options: ["Heart", "Stomach", "Lungs", "Ear"], answerIndex: 0 },
  { emoji: "🌬️", prompt: "Which organ helps you breathe?", options: ["Lungs", "Liver", "Kidney", "Eye"], answerIndex: 0 },
  { emoji: "🦎", prompt: "Which animal is a reptile?", options: ["Lizard", "Frog", "Goat", "Bird"], answerIndex: 0 },
  { emoji: "🐜", prompt: "How many legs does an insect have?", options: ["6", "4", "8", "10"], answerIndex: 0 },
  { emoji: "🥛", prompt: "Which food helps build strong bones?", options: ["Milk", "Sweets", "Soda", "Chips"], answerIndex: 0 },
];

const LIVING_UPPER: ChoiceQuestion[] = [...LIVING_LOWER,
  { emoji: "🌾", prompt: "What is the process by which green plants make their own food?", options: ["Photosynthesis", "Respiration", "Evaporation", "Digestion"], answerIndex: 0 },
  { emoji: "🌬️", prompt: "Which gas do plants give off during photosynthesis?", options: ["Oxygen", "Carbon dioxide", "Smoke", "Nitrogen"], answerIndex: 0 },
  { emoji: "🌱", prompt: "What does a seed need to germinate?", options: ["Water, air and warmth", "Only sand", "Only light", "Plastic"], answerIndex: 0 },
  { emoji: "🍽️", prompt: "Which nutrient is mainly found in rice, yam and cassava?", options: ["Carbohydrate", "Protein", "Vitamin C", "Iron"], answerIndex: 0 },
  { emoji: "🐐", prompt: "Animals that eat only plants are called...", options: ["Herbivores", "Carnivores", "Omnivores", "Insects"], answerIndex: 0 },
  { emoji: "🩸", prompt: "Which blood cells fight germs in the body?", options: ["White blood cells", "Red blood cells", "Platelets", "Plasma"], answerIndex: 0 },
  { emoji: "🧼", prompt: "Which habit helps prevent illness?", options: ["Washing hands with soap", "Eating dirty food", "Not brushing teeth", "Sharing used towels"], answerIndex: 0 },
  { emoji: "🌍", prompt: "A food chain always begins with a...", options: ["Producer (plant)", "Lion", "Human", "Hawk"], answerIndex: 0 },
];

const LIVING_JHS: ChoiceQuestion[] = [...LIVING_UPPER,
  { emoji: "🔬", prompt: "Which organelle is called the powerhouse of the cell?", options: ["Mitochondrion", "Nucleus", "Cell wall", "Vacuole"], answerIndex: 0 },
  { emoji: "🧬", prompt: "What carries hereditary information in a cell?", options: ["DNA", "Starch", "Water", "Salt"], answerIndex: 0 },
  { emoji: "🫁", prompt: "Where does gaseous exchange take place in the lungs?", options: ["Alveoli", "Trachea", "Bronchi", "Diaphragm"], answerIndex: 0 },
  { emoji: "🦠", prompt: "Which of these is a microorganism?", options: ["Bacterium", "Mango tree", "Goat", "Parrot"], answerIndex: 0 },
  { emoji: "💉", prompt: "Vaccination helps the body develop...", options: ["Immunity", "Anaemia", "Dehydration", "Fatigue"], answerIndex: 0 },
  { emoji: "🍲", prompt: "Which nutrient is needed for growth and repair of body tissues?", options: ["Protein", "Fibre", "Water only", "Fat only"], answerIndex: 0 },
  { emoji: "🦋", prompt: "Complete metamorphosis has which four stages?", options: ["Egg, larva, pupa, adult", "Egg, nymph, adult", "Seed, root, leaf, flower", "Egg, chick, hen, egg"], answerIndex: 0 },
  { emoji: "🌾", prompt: "Legumes such as beans improve soil fertility because they...", options: ["Fix nitrogen", "Add salt", "Remove water", "Block sunlight"], answerIndex: 0 },
];

const LIVING_SHS: ChoiceQuestion[] = [...LIVING_JHS,
  { emoji: "🧪", prompt: "The basic structural and functional unit of life is the...", options: ["Cell", "Tissue", "Organ", "System"], answerIndex: 0 },
  { emoji: "🩸", prompt: "Which blood vessel carries blood away from the heart?", options: ["Artery", "Vein", "Capillary", "Lymph vessel"], answerIndex: 0 },
  { emoji: "🧫", prompt: "Which process converts glucose to energy in cells?", options: ["Cellular respiration", "Photosynthesis", "Osmosis", "Diffusion"], answerIndex: 0 },
  { emoji: "🧬", prompt: "During meiosis, the number of chromosomes in gametes is...", options: ["Halved", "Doubled", "Unchanged", "Tripled"], answerIndex: 0 },
  { emoji: "🌿", prompt: "Movement of water across a semi-permeable membrane is called...", options: ["Osmosis", "Diffusion", "Active transport", "Transpiration"], answerIndex: 0 },
  { emoji: "🦠", prompt: "Which disease is caused by a virus?", options: ["Influenza", "Malaria", "Typhoid", "Cholera"], answerIndex: 0 },
  { emoji: "🍽️", prompt: "The enzyme in saliva begins digesting...", options: ["Starch", "Protein", "Fats", "Vitamins"], answerIndex: 0 },
  { emoji: "🌍", prompt: "In a food pyramid, producers occupy the...", options: ["First trophic level", "Top trophic level", "Third trophic level", "Decomposer level"], answerIndex: 0 },
];

const MATTER_KG: ChoiceQuestion[] = [
  { emoji: "🧊", prompt: "What is frozen water called?", options: ["Ice", "Steam", "Rain", "Sand"], answerIndex: 0 },
  { emoji: "💧", prompt: "Which of these is a liquid?", options: ["Water", "Stone", "Air", "Wood"], answerIndex: 0 },
  { emoji: "🪨", prompt: "Which of these is a solid?", options: ["Rock", "Milk", "Steam", "Juice"], answerIndex: 0 },
  { emoji: "🌬️", prompt: "Which of these is a gas?", options: ["Air", "Sugar", "Mango", "Spoon"], answerIndex: 0 },
  { emoji: "☀️", prompt: "What gives us light and warmth in the day?", options: ["The Sun", "The Moon", "A rock", "A leaf"], answerIndex: 0 },
  { emoji: "🧲", prompt: "A magnet pulls objects made of...", options: ["Iron", "Wood", "Plastic", "Cloth"], answerIndex: 0 },
  { emoji: "🔔", prompt: "Which sense helps you hear a bell?", options: ["Hearing", "Smell", "Taste", "Touch"], answerIndex: 0 },
  { emoji: "🌡️", prompt: "When ice gets very warm it turns into...", options: ["Water", "Sand", "Stone", "Smoke"], answerIndex: 0 },
];

const MATTER_LOWER: ChoiceQuestion[] = [...MATTER_KG,
  { emoji: "♨️", prompt: "Water vapour turns back into liquid drops when it...", options: ["Condenses", "Melts", "Freezes", "Burns"], answerIndex: 0 },
  { emoji: "🔥", prompt: "Change of a liquid into a gas by heating is called...", options: ["Evaporation", "Freezing", "Melting", "Condensation"], answerIndex: 0 },
  { emoji: "🧲", prompt: "Which pair of poles of a magnet attract each other?", options: ["North and South", "North and North", "South and South", "None"], answerIndex: 0 },
  { emoji: "🛝", prompt: "A slide works better when there is less...", options: ["Friction", "Light", "Air", "Colour"], answerIndex: 0 },
  { emoji: "💡", prompt: "Which of these conducts electricity?", options: ["Copper wire", "Rubber", "Dry wood", "Plastic"], answerIndex: 0 },
  { emoji: "🪞", prompt: "Light bounces off a mirror. This is called...", options: ["Reflection", "Evaporation", "Magnetism", "Gravity"], answerIndex: 0 },
  { emoji: "🪁", prompt: "The force that pulls a falling mango to the ground is...", options: ["Gravity", "Friction", "Magnetism", "Upthrust"], answerIndex: 0 },
  { emoji: "🥄", prompt: "A spoon used to lift hot soup is an example of a...", options: ["Lever", "Pulley", "Wheel", "Wedge"], answerIndex: 0 },
];

const MATTER_UPPER: ChoiceQuestion[] = [...MATTER_LOWER,
  { emoji: "⚡", prompt: "A complete path through which electricity flows is a...", options: ["Closed circuit", "Open circuit", "Broken wire", "Insulator"], answerIndex: 0 },
  { emoji: "🔋", prompt: "Which device stores electrical energy as chemical energy?", options: ["Battery", "Bulb", "Switch", "Wire"], answerIndex: 0 },
  { emoji: "🔌", prompt: "Which material is a good electrical insulator?", options: ["Rubber", "Copper", "Iron", "Aluminium"], answerIndex: 0 },
  { emoji: "⚙️", prompt: "Which simple machine is a ramp?", options: ["Inclined plane", "Lever", "Pulley", "Wheel and axle"], answerIndex: 0 },
  { emoji: "🔊", prompt: "Sound travels fastest through...", options: ["Solids", "Air", "Water", "Vacuum"], answerIndex: 0 },
  { emoji: "⚖️", prompt: "The amount of matter in a body is its...", options: ["Mass", "Weight", "Volume", "Density"], answerIndex: 0 },
  { emoji: "🧊", prompt: "Which change of state is solid to liquid?", options: ["Melting", "Freezing", "Condensation", "Sublimation"], answerIndex: 0 },
  { emoji: "🌡️", prompt: "At what temperature does pure water freeze at sea level?", options: ["0  deg C", "100  deg C", "37  deg C", "50  deg C"], answerIndex: 0 },
];

const MATTER_JHS: ChoiceQuestion[] = [...MATTER_UPPER,
  { emoji: "⚗️", prompt: "A physical change is one that...", options: ["Does not form a new substance", "Always makes a gas", "Changes colour only", "Burns completely"], answerIndex: 0 },
  { emoji: "🔥", prompt: "Burning wood is a...", options: ["Chemical change", "Physical change", "Change of state only", "Temporary change"], answerIndex: 0 },
  { emoji: "🧪", prompt: "Which instrument measures the mass of an object?", options: ["Beam balance", "Thermometer", "Measuring cylinder", "Ruler"], answerIndex: 0 },
  { emoji: "💧", prompt: "Density is defined as...", options: ["Mass / volume", "Volume / mass", "Mass x volume", "Weight + volume"], answerIndex: 0 },
  { emoji: "🔋", prompt: "In a series circuit, if one bulb breaks, the other bulbs...", options: ["Go off", "Stay lit", "Get brighter", "Explode"], answerIndex: 0 },
  { emoji: "🔄", prompt: "Energy cannot be created or destroyed; it can only be...", options: ["Transformed", "Lost forever", "Doubled", "Frozen"], answerIndex: 0 },
  { emoji: "🔆", prompt: "Which energy is carried by vibrating objects?", options: ["Sound energy", "Chemical energy", "Nuclear energy", "Gravitational energy"], answerIndex: 0 },
  { emoji: "🧲", prompt: "An electromagnet is made by passing current through a coil around...", options: ["An iron core", "A plastic core", "A wooden core", "A glass core"], answerIndex: 0 },
];

const MATTER_SHS: ChoiceQuestion[] = [...MATTER_JHS,
  { emoji: "⚛️", prompt: "The SI unit of electric current is the...", options: ["Ampere", "Volt", "Ohm", "Watt"], answerIndex: 0 },
  { emoji: "🧪", prompt: "Ohm's law states that V = ...", options: ["IR", "I / R", "R / I", "I + R"], answerIndex: 0 },
  { emoji: "🌡️", prompt: "Heat transfer through a metal rod is mainly by...", options: ["Conduction", "Convection", "Radiation", "Evaporation"], answerIndex: 0 },
  { emoji: "⚖️", prompt: "Weight differs from mass because weight depends on...", options: ["Gravitational field strength", "The colour of the object", "The shape only", "Air temperature only"], answerIndex: 0 },
  { emoji: "🔬", prompt: "Brownian motion provides evidence for...", options: ["Particles in constant random motion", "Static matter", "Magnetic fields", "Sound waves"], answerIndex: 0 },
  { emoji: "🧲", prompt: "A coil rotating in a magnetic field produces...", options: ["An electric current", "A permanent magnet", "Pure water", "Static friction"], answerIndex: 0 },
  { emoji: "⚡", prompt: "Electrical power is calculated as...", options: ["Voltage x current", "Voltage / current", "Current / voltage", "Voltage + time"], answerIndex: 0 },
  { emoji: "🌡️", prompt: "Absolute zero is approximately...", options: ["-273  deg C", "0  deg C", "-100  deg C", "273  deg C"], answerIndex: 0 },
];

const EARTH_KG: ChoiceQuestion[] = [
  { emoji: "🌍", prompt: "Which planet do we live on?", options: ["Earth", "Mars", "Jupiter", "Saturn"], answerIndex: 0 },
  { emoji: "🌧️", prompt: "Where does rain come from?", options: ["Clouds", "Rocks", "Houses", "Sand"], answerIndex: 0 },
  { emoji: "🌞", prompt: "The Sun rises in the...", options: ["East", "West", "North", "South"], answerIndex: 0 },
  { emoji: "🌙", prompt: "Which one shines at night?", options: ["Moon", "Cloud", "Tree", "Stone"], answerIndex: 0 },
  { emoji: "🌊", prompt: "Which is found in Lake Volta?", options: ["Water", "Sand only", "Fire", "Milk"], answerIndex: 0 },
  { emoji: "🌳", prompt: "Which helps keep the air clean?", options: ["Trees", "Smoke", "Plastic", "Dust"], answerIndex: 0 },
  { emoji: "⛰️", prompt: "Mount Afadja is found in which Ghanaian region?", options: ["Volta", "Western", "Northern", "Upper East"], answerIndex: 0 },
  { emoji: "⭐", prompt: "What do you see in the sky at night?", options: ["Stars", "Rainbows", "Clouds only", "Flowers"], answerIndex: 0 },
];

const EARTH_LOWER: ChoiceQuestion[] = [...EARTH_KG,
  { emoji: "💧", prompt: "The Sun heats water and turns it into...", options: ["Water vapour", "Ice", "Stone", "Soil"], answerIndex: 0 },
  { emoji: "☁️", prompt: "Water vapour cooling to form clouds is called...", options: ["Condensation", "Evaporation", "Freezing", "Melting"], answerIndex: 0 },
  { emoji: "🌬️", prompt: "Wind is moving...", options: ["Air", "Water", "Rocks", "Sand only"], answerIndex: 0 },
  { emoji: "🌋", prompt: "A sudden shaking of the ground is an...", options: ["Earthquake", "Eclipse", "Erosion", "Tide"], answerIndex: 0 },
  { emoji: "♻️", prompt: "Which is the best way to care for our environment?", options: ["Recycling and planting trees", "Burning rubbish", "Cutting all trees", "Dumping waste in rivers"], answerIndex: 0 },
  { emoji: "🌙", prompt: "The Moon goes around the...", options: ["Earth", "Sun only", "Mars", "Jupiter"], answerIndex: 0 },
  { emoji: "🌾", prompt: "Heavy rain washing away topsoil is called...", options: ["Erosion", "Evaporation", "Freezing", "Condensation"], answerIndex: 0 },
  { emoji: "🗑️", prompt: "Which waste can be recycled?", options: ["Plastic bottles", "Rotten food only", "Smoke", "Dirty water"], answerIndex: 0 },
];

const EARTH_UPPER: ChoiceQuestion[] = [...EARTH_LOWER,
  { emoji: "🔄", prompt: "The continuous movement of water from Earth to sky and back is the...", options: ["Water cycle", "Rock cycle", "Carbon cycle", "Food chain"], answerIndex: 0 },
  { emoji: "🌡️", prompt: "An instrument used to measure air temperature is a...", options: ["Thermometer", "Barometer", "Rain gauge", "Wind vane"], answerIndex: 0 },
  { emoji: "🌧️", prompt: "Which instrument measures rainfall?", options: ["Rain gauge", "Thermometer", "Compass", "Beam balance"], answerIndex: 0 },
  { emoji: "🧭", prompt: "Which instrument shows wind direction?", options: ["Wind vane", "Rain gauge", "Barometer", "Hygrometer"], answerIndex: 0 },
  { emoji: "🪨", prompt: "Rocks broken down by wind and water undergo...", options: ["Weathering", "Evaporation", "Condensation", "Magnetism"], answerIndex: 0 },
  { emoji: "🌿", prompt: "Planting trees to stop soil erosion is called...", options: ["Afforestation", "Deforestation", "Desertification", "Pollution"], answerIndex: 0 },
  { emoji: "🌍", prompt: "The imaginary line that divides Earth into north and south is the...", options: ["Equator", "Prime meridian", "Tropic of Cancer", "Axis"], answerIndex: 0 },
  { emoji: "☀️", prompt: "What causes day and night on Earth?", options: ["Earth's rotation", "Earth's orbit around the Sun", "The Moon's shadow", "Clouds"], answerIndex: 0 },
];

const EARTH_JHS: ChoiceQuestion[] = [...EARTH_UPPER,
  { emoji: "🌍", prompt: "What causes the four seasons?", options: ["Tilt of Earth's axis as it orbits the Sun", "The Moon rotating", "Ocean tides", "Cloud cover"], answerIndex: 0 },
  { emoji: "🌑", prompt: "A solar eclipse happens when...", options: ["The Moon blocks the Sun from Earth", "Earth blocks the Sun", "Mars passes near Earth", "Clouds cover the Sun"], answerIndex: 0 },
  { emoji: "🛢️", prompt: "Burning fossil fuels increases which gas in the atmosphere?", options: ["Carbon dioxide", "Oxygen", "Nitrogen", "Helium"], answerIndex: 0 },
  { emoji: "🌡️", prompt: "The gradual rise in Earth's average temperature is called...", options: ["Global warming", "Erosion", "Evaporation", "Condensation"], answerIndex: 0 },
  { emoji: "🪨", prompt: "Which rock is formed from cooled molten magma?", options: ["Igneous rock", "Sedimentary rock", "Metamorphic rock", "Fossil"], answerIndex: 0 },
  { emoji: "🌊", prompt: "What is the main cause of ocean tides?", options: ["The Moon's gravitational pull", "Wind only", "Earthquakes only", "Rainfall"], answerIndex: 0 },
  { emoji: "🪐", prompt: "Which is the largest planet in the solar system?", options: ["Jupiter", "Earth", "Mars", "Mercury"], answerIndex: 0 },
  { emoji: "💨", prompt: "An air mass moving from high to low pressure produces...", options: ["Wind", "Earthquakes", "Tides", "Volcanoes"], answerIndex: 0 },
];

const EARTH_SHS: ChoiceQuestion[] = [...EARTH_JHS,
  { emoji: "🌀", prompt: "A tropical cyclone over the Atlantic is called a...", options: ["Hurricane", "Typhoon", "Tornado", "Monsoon"], answerIndex: 0 },
  { emoji: "🌍", prompt: "The layer of Earth beneath the crust is the...", options: ["Mantle", "Core", "Atmosphere", "Hydrosphere"], answerIndex: 0 },
  { emoji: "🌫️", prompt: "Which gas forms the largest part of Earth's atmosphere?", options: ["Nitrogen", "Oxygen", "Carbon dioxide", "Argon"], answerIndex: 0 },
  { emoji: "🌊", prompt: "The process by which plants release water vapour is...", options: ["Transpiration", "Condensation", "Precipitation", "Infiltration"], answerIndex: 0 },
  { emoji: "☀️", prompt: "The Sun produces energy by...", options: ["Nuclear fusion", "Burning coal", "Chemical decay", "Friction"], answerIndex: 0 },
  { emoji: "🗺️", prompt: "Lines of longitude run from...", options: ["North Pole to South Pole", "East to West only", "Equator to equator", "West to West"], answerIndex: 0 },
  { emoji: "🧭", prompt: "Local time differs along different...", options: ["Longitudes", "Latitudes", "Contours", "Isobars"], answerIndex: 0 },
  { emoji: "♻️", prompt: "Which practice best reduces greenhouse gas emissions?", options: ["Using renewable energy", "Burning more coal", "Cutting forests", "Leaving lights on"], answerIndex: 0 },
];

const AGRIC_KG: ChoiceQuestion[] = [
  { emoji: "🌽", prompt: "Which of these is a food crop?", options: ["Maize", "A stone", "A nail", "Plastic"], answerIndex: 0 },
  { emoji: "🍌", prompt: "Which grows on a plant?", options: ["Banana", "Chicken", "Fish", "Milk"], answerIndex: 0 },
  { emoji: "🪓", prompt: "Which tool cuts wood?", options: ["Axe", "Spoon", "Brush", "Cup"], answerIndex: 0 },
  { emoji: "🌱", prompt: "Where do crops grow?", options: ["Soil", "Clouds", "Roofs only", "Rocks only"], answerIndex: 0 },
  { emoji: "💧", prompt: "What do farm crops need to grow?", options: ["Water", "Smoke", "Plastic", "Sand only"], answerIndex: 0 },
  { emoji: "🐔", prompt: "Which animal is raised on a farm?", options: ["Chicken", "Lion", "Snake", "Shark"], answerIndex: 0 },
  { emoji: "🧺", prompt: "Which tool carries farm produce?", options: ["Basket", "Hammer", "Saw", "Needle"], answerIndex: 0 },
  { emoji: "✏️", prompt: "Which tool do we use to draw a line?", options: ["Pencil", "Hoe", "Cutlass", "Shovel"], answerIndex: 0 },
];

const AGRIC_LOWER: ChoiceQuestion[] = [...AGRIC_KG,
  { emoji: "🍫", prompt: "Ghana is famous for growing which crop used to make chocolate?", options: ["Cocoa", "Wheat", "Barley", "Apple"], answerIndex: 0 },
  { emoji: "🥔", prompt: "Which crop is a root tuber?", options: ["Cassava", "Maize", "Rice", "Mango"], answerIndex: 0 },
  { emoji: "🌧️", prompt: "Growing crops without enough rainfall needs...", options: ["Irrigation", "Freezing", "Shading", "Salting"], answerIndex: 0 },
  { emoji: "🪴", prompt: "Removing weeds from a farm is called...", options: ["Weeding", "Harvesting", "Planting", "Fertilising"], answerIndex: 0 },
  { emoji: "🧰", prompt: "Which tool is used to dig the soil?", options: ["Hoe", "Ruler", "Scissors", "Paintbrush"], answerIndex: 0 },
  { emoji: "📏", prompt: "Which instrument measures length in the workshop?", options: ["Ruler", "Thermometer", "Balance", "Compass"], answerIndex: 0 },
  { emoji: "🔺", prompt: "In technical drawing, a line that shows hidden edges is a...", options: ["Dashed line", "Solid thick line", "Wavy line", "Dotted border"], answerIndex: 0 },
  { emoji: "🖥️", prompt: "Which part of a computer shows you the picture?", options: ["Monitor", "Keyboard", "Mouse", "Printer"], answerIndex: 0 },
];

const AGRIC_UPPER: ChoiceQuestion[] = [...AGRIC_LOWER,
  { emoji: "🌾", prompt: "Growing the same crop on the same land year after year can...", options: ["Deplete soil nutrients", "Improve soil forever", "Stop rainfall", "Remove all weeds"], answerIndex: 0 },
  { emoji: "🔄", prompt: "Growing different crops in rotation helps...", options: ["Maintain soil fertility", "Increase erosion", "Kill all insects", "Reduce sunlight"], answerIndex: 0 },
  { emoji: "🐛", prompt: "Insects that damage farm crops are called...", options: ["Pests", "Pollinators", "Fertilisers", "Nutrients"], answerIndex: 0 },
  { emoji: "🧪", prompt: "Adding compost to a farm mainly adds...", options: ["Organic matter and nutrients", "Plastic", "Salt", "Stone"], answerIndex: 0 },
  { emoji: "📐", prompt: "In technical drawing, what is a scale of 1 : 10 used for?", options: ["Drawing 10 times smaller than real size", "Drawing 10 times larger", "Measuring weight", "Measuring time"], answerIndex: 0 },
  { emoji: "✏️", prompt: "Which pencil grade is best for light construction lines?", options: ["2H", "6B", "4B", "Charcoal"], answerIndex: 0 },
  { emoji: "⌨️", prompt: "Which device is used to type text into a computer?", options: ["Keyboard", "Monitor", "Speaker", "Scanner"], answerIndex: 0 },
  { emoji: "🔒", prompt: "Which is a safe password practice?", options: ["Use a long unique password", "Share it with friends", "Write it on your desk", "Use your birthday"], answerIndex: 0 },
];

const AGRIC_JHS: ChoiceQuestion[] = [...AGRIC_UPPER,
  { emoji: "🧬", prompt: "Selecting parent plants for desired traits is called...", options: ["Artificial selection", "Natural erosion", "Weed control", "Harvesting"], answerIndex: 0 },
  { emoji: "🌱", prompt: "Why are legumes often planted in crop rotation?", options: ["They fix nitrogen into the soil", "They need no water", "They grow only in sand", "They stop all pests"], answerIndex: 0 },
  { emoji: "🐝", prompt: "Which insects help pollinate crops?", options: ["Bees", "Termites", "Mosquitoes", "Cockroaches"], answerIndex: 0 },
  { emoji: "📐", prompt: "Orthographic projection shows an object from...", options: ["Different views at right angles", "Only the top", "Only one angled view", "Inside only"], answerIndex: 0 },
  { emoji: "📏", prompt: "A line of sight perpendicular to the picture plane produces a...", options: ["True view", "Oblique view", "Perspective view", "Hidden view"], answerIndex: 0 },
  { emoji: "🖥️", prompt: "Which is an example of computer hardware?", options: ["Processor", "Word processor", "Spreadsheet", "Operating system"], answerIndex: 0 },
  { emoji: "🌐", prompt: "What does HTTPS in a web address indicate?", options: ["Encrypted secure connection", "Faster computer", "Free internet", "A picture file"], answerIndex: 0 },
  { emoji: "💾", prompt: "Which is a storage device?", options: ["Solid-state drive", "Monitor", "Keyboard", "Speaker"], answerIndex: 0 },
];

const AGRIC_SHS: ChoiceQuestion[] = [...AGRIC_JHS,
  { emoji: "🌿", prompt: "Vegetative propagation producing clones is called...", options: ["Asexual reproduction", "Hybridisation", "Pollination", "Germination"], answerIndex: 0 },
  { emoji: "🧪", prompt: "NPK fertiliser supplies nitrogen, phosphorus and...", options: ["Potassium", "Calcium", "Iron", "Sodium"], answerIndex: 0 },
  { emoji: "📐", prompt: "In first-angle projection, the left-side view is placed on the...", options: ["Right of the front view", "Left of the front view", "Top of the front view", "Bottom only"], answerIndex: 0 },
  { emoji: "🧱", prompt: "Which line type represents a centre line in technical drawing?", options: ["Long-short dashed line", "Continuous thick line", "Short dashed line", "Zigzag line"], answerIndex: 0 },
  { emoji: "💻", prompt: "Which storage measurement is largest?", options: ["1 GB", "1 MB", "1 KB", "1 byte"], answerIndex: 0 },
  { emoji: "🔐", prompt: "Two-factor authentication adds protection by requiring...", options: ["A second proof of identity", "A longer screen", "A faster browser", "A shared password"], answerIndex: 0 },
  { emoji: "🌍", prompt: "Sustainable agriculture aims to...", options: ["Protect soil, water and biodiversity while producing food", "Maximise output with no limits", "Remove all organisms from soil", "Use only chemical sprays"], answerIndex: 0 },
  { emoji: "🗄️", prompt: "In a database, a unique identifier for each record is a...", options: ["Primary key", "Foreign key only", "Index colour", "File name"], answerIndex: 0 },
];

export const SCIENCE_BANKS: Record<GameBand, Record<ScienceTopic, readonly ChoiceQuestion[]>> = {
  KG: { "living-things": LIVING_KG, "matter-energy": MATTER_KG, "earth-space": EARTH_KG, "agric-tech": AGRIC_KG },
  LOWER_PRIMARY: { "living-things": LIVING_LOWER, "matter-energy": MATTER_LOWER, "earth-space": EARTH_LOWER, "agric-tech": AGRIC_LOWER },
  UPPER_PRIMARY: { "living-things": LIVING_UPPER, "matter-energy": MATTER_UPPER, "earth-space": EARTH_UPPER, "agric-tech": AGRIC_UPPER },
  JHS: { "living-things": LIVING_JHS, "matter-energy": MATTER_JHS, "earth-space": EARTH_JHS, "agric-tech": AGRIC_JHS },
  SHS: { "living-things": LIVING_SHS, "matter-energy": MATTER_SHS, "earth-space": EARTH_SHS, "agric-tech": AGRIC_SHS },
};

/* ------------------------------------------------------------------ */
/* English banks - vocabulary, grammar and reading comprehension        */
/* ------------------------------------------------------------------ */

export const ENGLISH_TOPICS = ["vocabulary", "grammar", "comprehension"] as const;
export type EnglishTopic = (typeof ENGLISH_TOPICS)[number];

const VOCAB_KG: ChoiceQuestion[] = [
  { emoji: "🐘", prompt: "What is the opposite of big?", options: ["Small", "Tall", "Fast", "Heavy"], answerIndex: 0 },
  { emoji: "☀️", prompt: "What is the opposite of hot?", options: ["Cold", "Warm", "Bright", "Dry"], answerIndex: 0 },
  { emoji: "📖", prompt: "What is the first letter of Book?", options: ["B", "D", "K", "P"], answerIndex: 0 },
  { emoji: "🐢", prompt: "What is the opposite of fast?", options: ["Slow", "Loud", "New", "Tall"], answerIndex: 0 },
  { emoji: "🌙", prompt: "What is the opposite of day?", options: ["Night", "Morning", "Noon", "Sun"], answerIndex: 0 },
  { emoji: "😊", prompt: "Which word means happy?", options: ["Glad", "Sad", "Angry", "Tired"], answerIndex: 0 },
  { emoji: "💧", prompt: "Fill the missing letter: W _ T E R", options: ["A", "E", "I", "O"], answerIndex: 0 },
  { emoji: "🔤", prompt: "Which word starts with the letter M?", options: ["Mango", "Apple", "Book", "Cat"], answerIndex: 0 },
];

const VOCAB_LOWER: ChoiceQuestion[] = [...VOCAB_KG,
  { emoji: "🤝", prompt: "What is a synonym (same meaning) of friend?", options: ["Pal", "Enemy", "Stranger", "Rival"], answerIndex: 0 },
  { emoji: "🐝", prompt: "What is the opposite of busy?", options: ["Idle", "Quick", "Noisy", "Bright"], answerIndex: 0 },
  { emoji: "🧹", prompt: "Which word means to clean with a broom?", options: ["Sweep", "Cook", "Sleep", "Run"], answerIndex: 0 },
  { emoji: "📚", prompt: "A place where we borrow books is a...", options: ["Library", "Market", "Clinic", "Kitchen"], answerIndex: 0 },
  { emoji: "🩺", prompt: "A person who treats sick people is a...", options: ["Doctor", "Driver", "Farmer", "Tailor"], answerIndex: 0 },
  { emoji: "👩‍🏫", prompt: "A person who teaches in a school is a...", options: ["Teacher", "Nurse", "Cook", "Pilot"], answerIndex: 0 },
  { emoji: "🌧️", prompt: "Fill in: It is _____ outside, take an umbrella.", options: ["raining", "dancing", "sleeping", "singing"], answerIndex: 0 },
  { emoji: "✏️", prompt: "Choose the correctly spelled word.", options: ["Pencil", "Pensil", "Pincil", "Pensel"], answerIndex: 0 },
];

const VOCAB_UPPER: ChoiceQuestion[] = [...VOCAB_LOWER,
  { emoji: "🗣️", prompt: "What is the antonym of generous?", options: ["Selfish", "Kind", "Helpful", "Polite"], answerIndex: 0 },
  { emoji: "📖", prompt: "Which word is a synonym of brave?", options: ["Courageous", "Timid", "Shy", "Lazy"], answerIndex: 0 },
  { emoji: "🔎", prompt: "Which word means to look for something carefully?", options: ["Search", "Ignore", "Forget", "Break"], answerIndex: 0 },
  { emoji: "🏦", prompt: "A person who keeps money in a bank is a...", options: ["Customer", "Borrower only", "Teacher", "Pilot"], answerIndex: 0 },
  { emoji: "🌾", prompt: "A person who grows crops and keeps animals is a...", options: ["Farmer", "Chef", "Artist", "Clerk"], answerIndex: 0 },
  { emoji: "🔤", prompt: "What does the prefix un- mean in unhappy?", options: ["Not", "Again", "Very", "Before"], answerIndex: 0 },
  { emoji: "🔁", prompt: "What does the prefix re- mean in rewrite?", options: ["Again", "Not", "Opposite", "Before"], answerIndex: 0 },
  { emoji: "📝", prompt: "Choose the correctly spelled word.", options: ["Because", "Becouse", "Becuze", "Becaus"], answerIndex: 0 },
];

const VOCAB_JHS: ChoiceQuestion[] = [...VOCAB_UPPER,
  { emoji: "⚖️", prompt: "Which word is a synonym of just?", options: ["Fair", "Biased", "Harsh", "Late"], answerIndex: 0 },
  { emoji: "🌊", prompt: "Which word means a very large wave caused by an earthquake?", options: ["Tsunami", "Ripple", "Breeze", "Drought"], answerIndex: 0 },
  { emoji: "🎭", prompt: "A word that sounds the same as another but has a different meaning is a...", options: ["Homophone", "Antonym", "Simile", "Verb"], answerIndex: 0 },
  { emoji: "🔤", prompt: "What does the suffix -ful mean in hopeful?", options: ["Full of", "Without", "Against", "Before"], answerIndex: 0 },
  { emoji: "🔤", prompt: "What does the suffix -less mean in careless?", options: ["Without", "Full of", "Very", "Again"], answerIndex: 0 },
  { emoji: "🧠", prompt: "Which word means able to speak two languages?", options: ["Bilingual", "Audio", "Manual", "Annual"], answerIndex: 0 },
  { emoji: "🌍", prompt: "Which word refers to a person who moves to live in another country?", options: ["Immigrant", "Citizen only", "Tourist only", "Neighbour"], answerIndex: 0 },
  { emoji: "📖", prompt: "Choose the word closest in meaning to scarce.", options: ["Rare", "Plentiful", "Common", "Heavy"], answerIndex: 0 },
];

const VOCAB_SHS: ChoiceQuestion[] = [...VOCAB_JHS,
  { emoji: "✨", prompt: "Which word means to make something clearer or easier?", options: ["Clarify", "Confuse", "Complicate", "Conceal"], answerIndex: 0 },
  { emoji: "🗣️", prompt: "What is a rhetorical question?", options: ["A question asked for effect, not an answer", "A question with no words", "A question about maths", "A question asked twice"], answerIndex: 0 },
  { emoji: "🎯", prompt: "Which word means showing great care and accuracy?", options: ["Meticulous", "Careless", "Hasty", "Vague"], answerIndex: 0 },
  { emoji: "📜", prompt: "An archive is a...", options: ["Collection of historical records", "Type of bird", "Kitchen tool", "Sports event"], answerIndex: 0 },
  { emoji: "🧩", prompt: "Which word is an antonym of ambiguous?", options: ["Clear", "Unclear", "Vague", "Double"], answerIndex: 0 },
  { emoji: "🌟", prompt: "Which word means widely praised or respected?", options: ["Distinguished", "Obscure", "Ordinary", "Unknown"], answerIndex: 0 },
  { emoji: "🔍", prompt: "To scrutinise something is to...", options: ["Examine it closely", "Ignore it", "Break it", "Hide it"], answerIndex: 0 },
  { emoji: "📝", prompt: "Choose the correctly spelled word.", options: ["Accommodate", "Acommodate", "Accomodate", "Acommodatte"], answerIndex: 0 },
];

const GRAMMAR_KG: ChoiceQuestion[] = [
  { emoji: "🔤", prompt: "Which letter begins the word Cat?", options: ["C", "A", "T", "B"], answerIndex: 0 },
  { emoji: "📖", prompt: "Choose the word that names a person: Ama is a _____.", options: ["girl", "run", "blue", "big"], answerIndex: 0 },
  { emoji: "👀", prompt: "Choose the correct sentence.", options: ["I see a bird.", "I a see bird.", "See I a bird.", "A bird I see a."], answerIndex: 0 },
  { emoji: "✏️", prompt: "Which letter ends the word Sun?", options: ["N", "S", "U", "T"], answerIndex: 0 },
  { emoji: "🔤", prompt: "Put the letters in order: T A C", options: ["CAT", "ACT", "TAC", "ATC"], answerIndex: 0 },
  { emoji: "🖍️", prompt: "Which word tells a colour?", options: ["Red", "Jump", "Book", "Fast"], answerIndex: 0 },
  { emoji: "🏃", prompt: "Which word tells an action?", options: ["Run", "Table", "Green", "Small"], answerIndex: 0 },
  { emoji: "📝", prompt: "Which sentence starts with a capital letter?", options: ["Kofi is happy.", "kofi is happy.", "kofi Is happy.", "is kofi happy."], answerIndex: 0 },
];

const GRAMMAR_LOWER: ChoiceQuestion[] = [...GRAMMAR_KG,
  { emoji: "📌", prompt: "Which word is a noun?", options: ["School", "Quickly", "Jump", "Beautiful"], answerIndex: 0 },
  { emoji: "🏃", prompt: "Which word is a verb?", options: ["Walk", "Chair", "Red", "Slowly"], answerIndex: 0 },
  { emoji: "🎨", prompt: "Which word is an adjective?", options: ["Bright", "Run", "Table", "Yesterday"], answerIndex: 0 },
  { emoji: "❓", prompt: "Which punctuation mark ends a question?", options: ["?", ".", ",", "!"], answerIndex: 0 },
  { emoji: "⚠️", prompt: "Which punctuation mark shows strong feeling?", options: ["!", ".", ",", "?"], answerIndex: 0 },
  { emoji: "👦", prompt: "Choose the correct sentence.", options: ["He is a pupil.", "He are a pupil.", "He am a pupil.", "He be a pupil."], answerIndex: 0 },
  { emoji: "👧", prompt: "Choose the correct sentence.", options: ["She has a pen.", "She have a pen.", "She having a pen.", "She has pen a."], answerIndex: 0 },
  { emoji: "🔤", prompt: "The opposite of open is...", options: ["Close", "Break", "Enter", "Carry"], answerIndex: 0 },
];

const GRAMMAR_UPPER: ChoiceQuestion[] = [...GRAMMAR_LOWER,
  { emoji: "🕒", prompt: "Choose the correct past tense: Yesterday we _____ to the market.", options: ["went", "go", "goes", "going"], answerIndex: 0 },
  { emoji: "🧑‍🤝‍🧑", prompt: "Choose the correct sentence.", options: ["They are students.", "They is students.", "They am students.", "They be students."], answerIndex: 0 },
  { emoji: "📖", prompt: "Which word is a pronoun?", options: ["She", "Book", "Quickly", "Blue"], answerIndex: 0 },
  { emoji: "🔗", prompt: "Which word is a conjunction?", options: ["and", "table", "happy", "run"], answerIndex: 0 },
  { emoji: "📍", prompt: "Which word is a preposition?", options: ["under", "jump", "red", "school"], answerIndex: 0 },
  { emoji: "✏️", prompt: "Choose the correctly punctuated sentence.", options: ["Ama, where is your book?", "Ama where is your book?", "Ama where is your book.", "Ama, where is your book."], answerIndex: 0 },
  { emoji: "🗣️", prompt: "The plural of child is...", options: ["Children", "Childs", "Childes", "Childrens"], answerIndex: 0 },
  { emoji: "🔤", prompt: "The plural of knife is...", options: ["Knives", "Knifes", "Knifes'", "Knive"], answerIndex: 0 },
];

const GRAMMAR_JHS: ChoiceQuestion[] = [...GRAMMAR_UPPER,
  { emoji: "🔄", prompt: "Change to passive voice: The teacher marked the scripts.", options: ["The scripts were marked by the teacher.", "The scripts marked the teacher.", "The teacher was marked by the scripts.", "The scripts are marking."], answerIndex: 0 },
  { emoji: "🕒", prompt: "Choose the correct tense: By next week, we _____ our exams.", options: ["will have finished", "finished", "finish", "are finish"], answerIndex: 0 },
  { emoji: "📏", prompt: "Choose the correct comparative: Kofi is _____ than Kwame.", options: ["taller", "more tall", "tallest", "most tall"], answerIndex: 0 },
  { emoji: "📐", prompt: "Choose the correct superlative: This is the _____ book in the library.", options: ["best", "better", "good", "most best"], answerIndex: 0 },
  { emoji: "🔗", prompt: "Which conjunction shows a contrast?", options: ["but", "and", "because", "so"], answerIndex: 0 },
  { emoji: "❓", prompt: "Which sentence is a conditional (if-clause)?", options: ["If it rains, we will stay inside.", "It rains today.", "We stayed inside.", "Did it rain?"], answerIndex: 0 },
  { emoji: "✏️", prompt: "Identify the subject: The pupils of Basic 6 wrote a test.", options: ["The pupils of Basic 6", "wrote", "a test", "of Basic 6"], answerIndex: 0 },
  { emoji: "🗣️", prompt: "Which sentence has correct subject-verb agreement?", options: ["Neither of the boys was late.", "Neither of the boys were late.", "Neither of the boys are late.", "Neither of the boys be late."], answerIndex: 0 },
];

const GRAMMAR_SHS: ChoiceQuestion[] = [...GRAMMAR_JHS,
  { emoji: "🔤", prompt: "A dependent clause cannot normally stand alone because it...", options: ["Lacks a complete thought", "Has no verb", "Has no subject", "Is always a question"], answerIndex: 0 },
  { emoji: "🔄", prompt: "Change to passive: They are building a new bridge.", options: ["A new bridge is being built by them.", "A new bridge was built by them.", "A new bridge has built.", "They built a new bridge."], answerIndex: 0 },
  { emoji: "🕒", prompt: "Identify the tense: She had left before we arrived.", options: ["Past perfect", "Present perfect", "Simple past", "Future perfect"], answerIndex: 0 },
  { emoji: "🎭", prompt: "The classroom was an oven is an example of...", options: ["Metaphor", "Simile", "Alliteration", "Onomatopoeia"], answerIndex: 0 },
  { emoji: "🎵", prompt: "The bees buzzed by the bright blooms uses...", options: ["Alliteration", "Hyperbole", "Irony", "Personification"], answerIndex: 0 },
  { emoji: "✏️", prompt: "Which sentence uses a semicolon correctly?", options: ["The bell rang; the pupils went in.", "The bell rang; and the pupils went in.", "The bell rang; the pupils, went in.", "The bell rang; because the pupils went in."], answerIndex: 0 },
  { emoji: "🗣️", prompt: "Reported speech: Ama said, 'I am ready.' -", options: ["Ama said that she was ready.", "Ama said that she is ready.", "Ama said that I was ready.", "Ama said she am ready."], answerIndex: 0 },
  { emoji: "📖", prompt: "Which word is an adverb of manner?", options: ["Carefully", "Careful", "Care", "Caring"], answerIndex: 0 },
];

const COMP_KG: ChoiceQuestion[] = [
  { emoji: "📖", prompt: "Who is the story about?", options: ["A little girl named Ama", "A big ship", "A cloud", "A mountain"], answerIndex: 0, passage: "Ama has a small red ball. She plays with her ball in the yard. Her friend Kofi comes to play too." },
  { emoji: "⚽", prompt: "What does Ama have?", options: ["A red ball", "A blue book", "A yellow hat", "A green leaf"], answerIndex: 0, passage: "Ama has a small red ball. She plays with her ball in the yard. Her friend Kofi comes to play too." },
  { emoji: "🤝", prompt: "Who comes to play with Ama?", options: ["Kofi", "Her teacher", "A bird", "Her uncle"], answerIndex: 0, passage: "Ama has a small red ball. She plays with her ball in the yard. Her friend Kofi comes to play too." },
  { emoji: "📖", prompt: "Where does the cat sleep?", options: ["On the mat", "In the river", "On the roof", "In a tree"], answerIndex: 0, passage: "The little cat is hungry. It eats some fish. Then it sleeps on the warm mat." },
  { emoji: "🐟", prompt: "What does the cat eat?", options: ["Fish", "Mango", "Bread", "Grass"], answerIndex: 0, passage: "The little cat is hungry. It eats some fish. Then it sleeps on the warm mat." },
  { emoji: "🌧️", prompt: "What is falling from the sky?", options: ["Rain", "Stars", "Leaves", "Sand"], answerIndex: 0, passage: "Dark clouds fill the sky. Rain falls on the green grass. The children run inside." },
  { emoji: "🏠", prompt: "Where do the children run?", options: ["Inside", "To the farm", "To the river", "To school"], answerIndex: 0, passage: "Dark clouds fill the sky. Rain falls on the green grass. The children run inside." },
  { emoji: "🍌", prompt: "Who is the story about?", options: ["A monkey", "A lion", "A fish", "A bird"], answerIndex: 0, passage: "A monkey sees a ripe banana on a tree. It climbs up and eats the sweet banana." },
];

const COMP_LOWER: ChoiceQuestion[] = [...COMP_KG,
  { emoji: "📖", prompt: "Why did Efua water the plant every morning?", options: ["To help it grow", "To wash the pot", "To make it rain", "To feed the birds"], answerIndex: 0, passage: "Efua planted a bean seed in a small pot. She watered it every morning and put it in the sun. After five days, a tiny green shoot appeared. Efua was very happy." },
  { emoji: "🌱", prompt: "What appeared after five days?", options: ["A tiny green shoot", "A red flower", "A big mango", "A butterfly"], answerIndex: 0, passage: "Efua planted a bean seed in a small pot. She watered it every morning and put it in the sun. After five days, a tiny green shoot appeared. Efua was very happy." },
  { emoji: "☀️", prompt: "Where did Efua put the pot?", options: ["In the sun", "In the wardrobe", "Under the bed", "In the bathroom"], answerIndex: 0, passage: "Efua planted a bean seed in a small pot. She watered it every morning and put it in the sun. After five days, a tiny green shoot appeared. Efua was very happy." },
  { emoji: "🚌", prompt: "How did Kofi travel to school?", options: ["By bus", "By boat", "By bicycle", "By plane"], answerIndex: 0, passage: "Kofi lives in Ho. Every morning he takes the school bus to class. He arrives before the bell rings and reads his book while waiting." },
  { emoji: "📚", prompt: "What does Kofi do while waiting?", options: ["Reads his book", "Plays football", "Sings a song", "Eats mango"], answerIndex: 0, passage: "Kofi lives in Ho. Every morning he takes the school bus to class. He arrives before the bell rings and reads his book while waiting." },
  { emoji: "🏪", prompt: "What did the woman sell at the market?", options: ["Fruits and vegetables", "Cars", "Books only", "Shoes only"], answerIndex: 0, passage: "On Saturday, the market was full of people. A woman sold fresh mangoes, bananas and tomatoes. Many families bought food for the week." },
  { emoji: "📅", prompt: "When was the market full of people?", options: ["On Saturday", "On Monday", "At night", "On Sunday morning"], answerIndex: 0, passage: "On Saturday, the market was full of people. A woman sold fresh mangoes, bananas and tomatoes. Many families bought food for the week." },
  { emoji: "🤝", prompt: "How did the children feel at the end?", options: ["Happy", "Angry", "Afraid", "Sleepy"], answerIndex: 0, passage: "The children worked together to clean the classroom. They swept the floor and arranged the desks. Their teacher thanked them and they smiled." },
];

const COMP_UPPER: ChoiceQuestion[] = [...COMP_LOWER,
  { emoji: "📖", prompt: "What is the main idea of the passage?", options: ["Teamwork helped clean the school compound", "One pupil swept alone", "The rain stopped a match", "A teacher bought new desks"], answerIndex: 0, passage: "Last Friday, Basic 5 pupils worked in groups to clean their school compound. Some swept the paths, others picked up litter and a few watered the flowers. By noon the whole compound looked fresh. Their headmaster praised their teamwork." },
  { emoji: "🗑️", prompt: "Which task was NOT mentioned?", options: ["Painting the walls", "Sweeping the paths", "Picking up litter", "Watering the flowers"], answerIndex: 0, passage: "Last Friday, Basic 5 pupils worked in groups to clean their school compound. Some swept the paths, others picked up litter and a few watered the flowers. By noon the whole compound looked fresh. Their headmaster praised their teamwork." },
  { emoji: "🏅", prompt: "Why did the headmaster praise the pupils?", options: ["For their teamwork", "For arriving late", "For skipping class", "For losing a book"], answerIndex: 0, passage: "Last Friday, Basic 5 pupils worked in groups to clean their school compound. Some swept the paths, others picked up litter and a few watered the flowers. By noon the whole compound looked fresh. Their headmaster praised their teamwork." },
  { emoji: "📖", prompt: "Why did Adjoa save her money?", options: ["To buy a school bag", "To buy sweets", "To travel abroad", "To buy a bicycle"], answerIndex: 0, passage: "Adjoa saved a little money each week from her allowance. She wanted a strong new school bag for Basic 6. After three months, she had enough and bought one at the market near her home." },
  { emoji: "⏳", prompt: "How long did Adjoa save?", options: ["Three months", "Three days", "Three years", "One week"], answerIndex: 0, passage: "Adjoa saved a little money each week from her allowance. She wanted a strong new school bag for Basic 6. After three months, she had enough and bought one at the market near her home." },
  { emoji: "🐢", prompt: "What lesson does the story teach?", options: ["Patience and hard work pay off", "Never share food", "Running is better than walking", "Money grows on trees"], answerIndex: 0, passage: "The tortoise moved slowly but never stopped. The hare ran fast, then slept under a tree. When the hare woke up, the tortoise had reached the finish line first." },
  { emoji: "🐇", prompt: "What did the hare do under the tree?", options: ["Slept", "Read a book", "Watered a plant", "Climbed the tree"], answerIndex: 0, passage: "The tortoise moved slowly but never stopped. The hare ran fast, then slept under a tree. When the hare woke up, the tortoise had reached the finish line first." },
  { emoji: "💧", prompt: "What does scarcity mean in the passage?", options: ["Not enough water", "Too much rain", "Clean air", "Rich soil"], answerIndex: 0, passage: "During the dry season, water became scarce in the village. Families walked farther to fetch it, so the pupils dug a small rainwater tank at school to save every drop." },
];

const COMP_JHS: ChoiceQuestion[] = [...COMP_UPPER,
  { emoji: "📖", prompt: "Which statement best summarises the passage?", options: ["A community worked together to solve a water problem", "Rain fell every day", "A school closed for a holiday", "One family moved away"], answerIndex: 0, passage: "During the dry season in a Volta community, pipes ran dry and pupils walked long distances for water. The chief, teachers and parents met to plan a solution. Together they built a rainwater harvesting tank at the school. Now every class has clean water for drinking and washing hands." },
  { emoji: "🤝", prompt: "Who took part in solving the problem?", options: ["The chief, teachers and parents", "Only the headmaster", "Only the pupils", "Travellers from far away"], answerIndex: 0, passage: "During the dry season in a Volta community, pipes ran dry and pupils walked long distances for water. The chief, teachers and parents met to plan a solution. Together they built a rainwater harvesting tank at the school. Now every class has clean water for drinking and washing hands." },
  { emoji: "🔍", prompt: "What does harvesting mean in this passage?", options: ["Collecting and storing rainwater", "Planting cocoa", "Cutting down trees", "Selling water"], answerIndex: 0, passage: "During the dry season in a Volta community, pipes ran dry and pupils walked long distances for water. The chief, teachers and parents met to plan a solution. Together they built a rainwater harvesting tank at the school. Now every class has clean water for drinking and washing hands." },
  { emoji: "📚", prompt: "Why did the speaker admire the librarian?", options: ["She made books easier for pupils to find", "She gave away free pencils", "She closed the library early", "She wrote all the books herself"], answerIndex: 0, passage: "When the school library was reorganised, the librarian labelled every shelf by subject and trained pupil helpers. Students who once struggled to find a story now borrowed two books each week. The headmaster called it a quiet revolution." },
  { emoji: "🔤", prompt: "What does quiet revolution suggest?", options: ["A big positive change made calmly", "A loud protest", "A sudden storm", "A new football team"], answerIndex: 0, passage: "When the school library was reorganised, the librarian labelled every shelf by subject and trained pupil helpers. Students who once struggled to find a story now borrowed two books each week. The headmaster called it a quiet revolution." },
  { emoji: "🧭", prompt: "What was the writer's purpose?", options: ["To encourage reading", "To warn about floods", "To sell a textbook", "To describe a market"], answerIndex: 0, passage: "When the school library was reorganised, the librarian labelled every shelf by subject and trained pupil helpers. Students who once struggled to find a story now borrowed two books each week. The headmaster called it a quiet revolution." },
  { emoji: "🌱", prompt: "What does the passage say about the soil?", options: ["It holds nutrients plants need", "It is always empty", "It never changes", "It stops all rain"], answerIndex: 0, passage: "Healthy soil is the foundation of farming. It holds water and nutrients that roots absorb, and it is home to tiny organisms that break down dead leaves. Farmers who add compost keep this living system strong year after year." },
  { emoji: "🧪", prompt: "According to the passage, what do tiny soil organisms do?", options: ["Break down dead leaves", "Make machines", "Build houses", "Produce plastic"], answerIndex: 0, passage: "Healthy soil is the foundation of farming. It holds water and nutrients that roots absorb, and it is home to tiny organisms that break down dead leaves. Farmers who add compost keep this living system strong year after year." },
];

const COMP_SHS: ChoiceQuestion[] = [...COMP_JHS,
  { emoji: "📖", prompt: "Which word best describes the tone of the passage?", options: ["Informative", "Angry", "Sarcastic", "Fearful"], answerIndex: 0, passage: "Solar power is increasingly used in Ghanaian communities. Photovoltaic panels convert sunlight directly into electricity, providing energy for lights, phones and water pumps. Although the initial cost can be high, maintenance is low and the fuel is free." },
  { emoji: "⚖️", prompt: "What is one disadvantage mentioned?", options: ["High initial cost", "No sunlight in Ghana", "High fuel cost", "Constant breakdowns"], answerIndex: 0, passage: "Solar power is increasingly used in Ghanaian communities. Photovoltaic panels convert sunlight directly into electricity, providing energy for lights, phones and water pumps. Although the initial cost can be high, maintenance is low and the fuel is free." },
  { emoji: "🔍", prompt: "What does photovoltaic most nearly mean?", options: ["Converting light into electricity", "Storing rainwater", "Measuring wind speed", "Purifying soil"], answerIndex: 0, passage: "Solar power is increasingly used in Ghanaian communities. Photovoltaic panels convert sunlight directly into electricity, providing energy for lights, phones and water pumps. Although the initial cost can be high, maintenance is low and the fuel is free." },
  { emoji: "📖", prompt: "What is the writer's main argument?", options: ["Digital libraries widen access to learning", "Printed books should be banned", "Internet is always unsafe", "Schools should close libraries"], answerIndex: 0, passage: "Digital libraries now complement school shelves across Ghana. A single tablet can hold hundreds of textbooks, and search tools help pupils revise quickly. Teachers caution, however, that learners must still be taught how to judge which online sources are reliable." },
  { emoji: "⚠️", prompt: "What caution does the writer give?", options: ["Pupils must learn to judge online sources", "Tablets are too heavy", "Textbooks are illegal", "Search tools do not work"], answerIndex: 0, passage: "Digital libraries now complement school shelves across Ghana. A single tablet can hold hundreds of textbooks, and search tools help pupils revise quickly. Teachers caution, however, that learners must still be taught how to judge which online sources are reliable." },
  { emoji: "🔤", prompt: "What does complement mean in the passage?", options: ["Add to and improve", "Replace completely", "Fight against", "Ignore"], answerIndex: 0, passage: "Digital libraries now complement school shelves across Ghana. A single tablet can hold hundreds of textbooks, and search tools help pupils revise quickly. Teachers caution, however, that learners must still be taught how to judge which online sources are reliable." },
  { emoji: "📝", prompt: "Which sentence is an inference supported by the passage?", options: ["Reliable-source skills are as important as access to devices", "All online information is false", "Every school already owns tablets", "Teachers never use digital books"], answerIndex: 0, passage: "Digital libraries now complement school shelves across Ghana. A single tablet can hold hundreds of textbooks, and search tools help pupils revise quickly. Teachers caution, however, that learners must still be taught how to judge which online sources are reliable." },
  { emoji: "🌍", prompt: "What is the best title for a passage about protecting rivers?", options: ["Keeping Our Waterways Clean", "The History of Boats", "How to Build a Road", "Markets of Accra"], answerIndex: 0, passage: "Rivers supply drinking water, fish and fertile soil, yet litter and chemicals threaten them. Communities that stop dumping waste and plant trees along riverbanks protect both wildlife and the people who depend on the water every day." },
];

export const ENGLISH_BANKS: Record<GameBand, Record<EnglishTopic, readonly ChoiceQuestion[]>> = {
  KG: { vocabulary: VOCAB_KG, grammar: GRAMMAR_KG, comprehension: COMP_KG },
  LOWER_PRIMARY: { vocabulary: VOCAB_LOWER, grammar: GRAMMAR_LOWER, comprehension: COMP_LOWER },
  UPPER_PRIMARY: { vocabulary: VOCAB_UPPER, grammar: GRAMMAR_UPPER, comprehension: COMP_UPPER },
  JHS: { vocabulary: VOCAB_JHS, grammar: GRAMMAR_JHS, comprehension: COMP_JHS },
  SHS: { vocabulary: VOCAB_SHS, grammar: GRAMMAR_SHS, comprehension: COMP_SHS },
};

/* ------------------------------------------------------------------ */
/* Spelling and Maths memory pools, scaled by band                      */
/* ------------------------------------------------------------------ */

const SPELLING_KG: SpellingWord[] = [
  { word: "CAT", clue: "A furry pet that says meow", emoji: "🐱" },
  { word: "SUN", clue: "It shines brightly in the sky", emoji: "☀️" },
  { word: "DOG", clue: "A pet that barks", emoji: "🐶" },
  { word: "BEE", clue: "A tiny insect that makes honey", emoji: "🐝" },
  { word: "FISH", clue: "It swims in water", emoji: "🐟" },
  { word: "BOOK", clue: "You read it and learn from it", emoji: "📚" },
  { word: "RAIN", clue: "Water falling from the clouds", emoji: "🌧️" },
  { word: "BIRD", clue: "An animal with wings that can sing", emoji: "🐦" },
  { word: "TREE", clue: "A tall plant with leaves and branches", emoji: "🌳" },
  { word: "MOON", clue: "It glows in the night sky", emoji: "🌙" },
];

const SPELLING_LOWER: SpellingWord[] = [...SPELLING_KG,
  { word: "SCHOOL", clue: "Where pupils go to learn", emoji: "🏫" },
  { word: "MANGO", clue: "A sweet yellow fruit", emoji: "🥭" },
  { word: "RIVER", clue: "Flowing water, like the Volta", emoji: "🌊" },
  { word: "PENCIL", clue: "You use it to write and draw", emoji: "✏️" },
  { word: "MARKET", clue: "Where people buy and sell food", emoji: "🏪" },
  { word: "FAMILY", clue: "Your parents, brothers and sisters", emoji: "👨‍👩‍👧" },
  { word: "FARMER", clue: "A person who grows crops", emoji: "🌾" },
  { word: "TEACHER", clue: "A person who helps you learn", emoji: "👩‍🏫" },
];

const SPELLING_UPPER: SpellingWord[] = [...SPELLING_LOWER,
  { word: "CLASSROOM", clue: "The room where lessons happen", emoji: "🏫" },
  { word: "HARVEST", clue: "Gathering ripe crops from the farm", emoji: "🌾" },
  { word: "FRIENDSHIP", clue: "The bond between good friends", emoji: "🤝" },
  { word: "JOURNEY", clue: "A long trip from one place to another", emoji: "🗺️" },
  { word: "KNOWLEDGE", clue: "What you know and understand", emoji: "🧠" },
  { word: "LIBRARY", clue: "A quiet place full of books", emoji: "📚" },
  { word: "WEATHER", clue: "Rain, sunshine and wind outside", emoji: "⛅" },
  { word: "COURAGE", clue: "Being brave even when afraid", emoji: "🦁" },
];

const SPELLING_JHS: SpellingWord[] = [...SPELLING_UPPER,
  { word: "ENVIRONMENT", clue: "The air, water, land and living things around us", emoji: "🌍" },
  { word: "ELECTRICITY", clue: "Power that lights bulbs and runs machines", emoji: "⚡" },
  { word: "GOVERNMENT", clue: "The group that leads a country", emoji: "🏛️" },
  { word: "COMMUNITY", clue: "People living together in one area", emoji: "🏘️" },
  { word: "DISCOVERY", clue: "Finding something new", emoji: "🔭" },
  { word: "RESPONSIBLE", clue: "Trustworthy and careful with duties", emoji: "✅" },
  { word: "TECHNOLOGY", clue: "Tools and machines that solve problems", emoji: "💻" },
  { word: "ACHIEVEMENT", clue: "Something great you have accomplished", emoji: "🏆" },
];

const SPELLING_SHS: SpellingWord[] = [...SPELLING_JHS,
  { word: "SUSTAINABLE", clue: "Able to continue without harming the future", emoji: "♻️" },
  { word: "BIODIVERSITY", clue: "The variety of plants and animals in an area", emoji: "🌿" },
  { word: "INFRASTRUCTURE", clue: "Roads, bridges, schools and pipes", emoji: "🛣️" },
  { word: "ENTREPRENEUR", clue: "A person who starts and runs a business", emoji: "💼" },
  { word: "CONSERVATION", clue: "Protecting nature and resources", emoji: "🛡️" },
  { word: "INNOVATION", clue: "A new and useful idea or invention", emoji: "💡" },
  { word: "PROSPERITY", clue: "Success and wealth shared in a community", emoji: "🌟" },
  { word: "CITIZENSHIP", clue: "The rights and duties of belonging to a country", emoji: "🇬🇭" },
];

export const SPELLING_BANKS: Record<GameBand, readonly SpellingWord[]> = {
  KG: SPELLING_KG,
  LOWER_PRIMARY: SPELLING_LOWER,
  UPPER_PRIMARY: SPELLING_UPPER,
  JHS: SPELLING_JHS,
  SHS: SPELLING_SHS,
};

const MEMORY_KG: MathPair[] = [
  { pairId: "kg1", prompt: "1 + 1", answer: "2" },
  { pairId: "kg2", prompt: "2 + 1", answer: "3" },
  { pairId: "kg3", prompt: "3 + 2", answer: "5" },
  { pairId: "kg4", prompt: "4 + 1", answer: "5" },
  { pairId: "kg5", prompt: "5 - 2", answer: "3" },
  { pairId: "kg6", prompt: "6 - 1", answer: "5" },
  { pairId: "kg7", prompt: "2 + 3", answer: "5" },
  { pairId: "kg8", prompt: "7 - 3", answer: "4" },
  { pairId: "kg9", prompt: "4 + 4", answer: "8" },
  { pairId: "kg10", prompt: "9 - 2", answer: "7" },
  { pairId: "kg11", prompt: "3 + 3", answer: "6" },
  { pairId: "kg12", prompt: "8 - 4", answer: "4" },
  { pairId: "kg13", prompt: "9 - 0", answer: "9" },
  { pairId: "kg14", prompt: "5 + 5", answer: "10" },
];

const MEMORY_LOWER: MathPair[] = [...MEMORY_KG,
  { pairId: "lp1", prompt: "12 + 5", answer: "17" },
  { pairId: "lp2", prompt: "20 - 8", answer: "12" },
  { pairId: "lp3", prompt: "3 x 4", answer: "12" },
  { pairId: "lp4", prompt: "5 x 3", answer: "15" },
  { pairId: "lp5", prompt: "18 / 3", answer: "6" },
  { pairId: "lp6", prompt: "25 + 10", answer: "35" },
  { pairId: "lp7", prompt: "30 - 12", answer: "18" },
  { pairId: "lp8", prompt: "4 x 5", answer: "20" },
];

const MEMORY_UPPER: MathPair[] = [...MEMORY_LOWER,
  { pairId: "up1", prompt: "24 x 3", answer: "72" },
  { pairId: "up2", prompt: "48 / 6", answer: "8" },
  { pairId: "up3", prompt: "1/2 of 36", answer: "18" },
  { pairId: "up4", prompt: "25% of 40", answer: "10" },
  { pairId: "up5", prompt: "0.5 + 0.25", answer: "0.75" },
  { pairId: "up6", prompt: "Area: 6 x 5", answer: "30" },
  { pairId: "up7", prompt: "Perimeter: 4 + 4 + 3 + 3", answer: "14" },
  { pairId: "up8", prompt: "60 minutes = ? hours", answer: "1" },
];

const MEMORY_JHS: MathPair[] = [...MEMORY_UPPER,
  { pairId: "jhs1", prompt: "2^3", answer: "8" },
  { pairId: "jhs2", prompt: "3^2 + 4^2", answer: "25" },
  { pairId: "jhs3", prompt: "20% of 80", answer: "16" },
  { pairId: "jhs4", prompt: "3x = 27 - x", answer: "9" },
  { pairId: "jhs5", prompt: "LCM(4, 6)", answer: "12" },
  { pairId: "jhs6", prompt: "Area of triangle: 1/2 x 8 x 5", answer: "20" },
  { pairId: "jhs7", prompt: "Angles in a triangle", answer: "180 deg " },
  { pairId: "jhs8", prompt: "1011_2 in base 10", answer: "11" },
];

const MEMORY_SHS: MathPair[] = [...MEMORY_JHS,
  { pairId: "shs1", prompt: "5^2 - 3^2", answer: "16" },
  { pairId: "shs2", prompt: "2^4", answer: "16" },
  { pairId: "shs3", prompt: "sqrt(81)", answer: "9" },
  { pairId: "shs4", prompt: "(x + 1)^2 at x = 4", answer: "25" },
  { pairId: "shs5", prompt: "4! (factorial)", answer: "24" },
  { pairId: "shs6", prompt: "Volume: 3 x 4 x 5", answer: "60" },
  { pairId: "shs7", prompt: "log_1_0(1000)", answer: "3" },
  { pairId: "shs8", prompt: "HCF(36, 48)", answer: "12" },
];

export const MEMORY_BANKS: Record<GameBand, readonly MathPair[]> = {
  KG: MEMORY_KG,
  LOWER_PRIMARY: MEMORY_LOWER,
  UPPER_PRIMARY: MEMORY_UPPER,
  JHS: MEMORY_JHS,
  SHS: MEMORY_SHS,
};

/* ------------------------------------------------------------------ */
/* Public builders                                                     */
/* ------------------------------------------------------------------ */

export function choiceQuestionsForTopic(
  band: GameBand,
  topic: string,
  random: () => number = Math.random
): ChoiceQuestion[] {
  if (isMathsTopic(topic)) {
    return mathsQuestions(band, topic, random).map((question) => shuffleOptions(question, random));
  }
  if ((SCIENCE_TOPICS as readonly string[]).includes(topic)) {
    return pickQuestions(SCIENCE_BANKS[band][topic as ScienceTopic], QUIZ_COUNT, random);
  }
  if ((ENGLISH_TOPICS as readonly string[]).includes(topic)) {
    return pickQuestions(ENGLISH_BANKS[band][topic as EnglishTopic], QUIZ_COUNT, random);
  }
  return pickQuestions(SCIENCE_BANKS[band]["living-things"], QUIZ_COUNT, random);
}

export function spellingWordsForBand(
  band: GameBand,
  random: () => number = Math.random
): SpellingWord[] {
  return shuffle(SPELLING_BANKS[band], random).slice(0, SPELLING_COUNT);
}

export function memoryPairsForBand(
  band: GameBand,
  random: () => number = Math.random
): MathPair[] {
  // Keep answers distinct so every card matches exactly one problem.
  const chosen: MathPair[] = [];
  const usedAnswers = new Set<string>();
  for (const pair of shuffle(MEMORY_BANKS[band], random)) {
    if (usedAnswers.has(pair.answer)) continue;
    usedAnswers.add(pair.answer);
    chosen.push(pair);
    if (chosen.length === MEMORY_COUNT) break;
  }
  return chosen;
}

/** Builds the exact round payload for a catalog game at a given class band. */
export function buildCurriculumRound(
  game: CurriculumGame,
  band: GameBand,
  random: () => number = Math.random
): CurriculumRound {
  if (game.kind === "SPELLING") {
    return {
      kind: "SPELLING",
      rounds: spellingWordsForBand(band, random).map((word) => ({
        ...word,
        letters: scrambleWord(word.word, random),
      })),
    };
  }
  if (game.kind === "MEMORY") {
    return { kind: "MEMORY", cards: buildMemoryDeck(memoryPairsForBand(band, random), random) };
  }
  return { kind: "QUIZ", questions: choiceQuestionsForTopic(band, game.topic, random) };
}

