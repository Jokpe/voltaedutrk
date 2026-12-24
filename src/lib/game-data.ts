/**
 * Offline-friendly question banks. Everything is bundled with the app, so a
 * game keeps working after the first page load even on a slow phone network.
 * No images or audio files are downloaded.
 */

export type ChoiceQuestion = {
  emoji: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  /** Optional short reading passage shown above the question. */
  passage?: string;
};

export type MathPair = {
  pairId: string;
  prompt: string;
  answer: string;
};

export type SpellingWord = {
  word: string;
  clue: string;
  emoji: string;
};

export const DAILY_QUESTION_BANK: ChoiceQuestion[] = [
  { emoji: "➕", prompt: "What is 2 + 3?", options: ["4", "5", "6", "7"], answerIndex: 1 },
  { emoji: "🐄", prompt: "Which animal says “moo”?", options: ["Cow", "Cat", "Dog", "Goat"], answerIndex: 0 },
  { emoji: "📅", prompt: "How many days are in one week?", options: ["5", "6", "7", "8"], answerIndex: 2 },
  { emoji: "🔤", prompt: "What is the first letter of “Ball”?", options: ["A", "B", "C", "D"], answerIndex: 1 },
  { emoji: "🌱", prompt: "What do plants need to grow?", options: ["Sand", "Water", "Plastic", "Paper"], answerIndex: 1 },
  { emoji: "➖", prompt: "What is 10 − 4?", options: ["5", "6", "7", "8"], answerIndex: 1 },
  { emoji: "🔺", prompt: "Which shape has three sides?", options: ["Circle", "Square", "Triangle", "Star"], answerIndex: 2 },
  { emoji: "🐱", prompt: "Fill the missing letter: C _ T", options: ["A", "E", "I", "O"], answerIndex: 0 },
  { emoji: "🌅", prompt: "The sun rises in the…", options: ["East", "West", "North", "South"], answerIndex: 0 },
  { emoji: "➕", prompt: "What is 5 + 5?", options: ["8", "9", "10", "11"], answerIndex: 2 },
  { emoji: "🥭", prompt: "Which one is a fruit?", options: ["Mango", "Onion", "Cabbage", "Pepper"], answerIndex: 0 },
  { emoji: "🐝", prompt: "What do bees make?", options: ["Milk", "Honey", "Bread", "Juice"], answerIndex: 1 },
  { emoji: "✖️", prompt: "What is 3 × 2?", options: ["5", "6", "7", "8"], answerIndex: 1 },
  { emoji: "🐘", prompt: "The opposite of “big” is…", options: ["Tall", "Small", "Fast", "Loud"], answerIndex: 1 },
  { emoji: "👀", prompt: "Which body part helps you see?", options: ["Ears", "Nose", "Eyes", "Hands"], answerIndex: 2 },
];

export const MATH_PAIRS: MathPair[] = [
  { pairId: "p1", prompt: "9 − 5", answer: "4" },
  { pairId: "p2", prompt: "2 + 3", answer: "5" },
  { pairId: "p3", prompt: "10 − 4", answer: "6" },
  { pairId: "p4", prompt: "12 − 5", answer: "7" },
  { pairId: "p5", prompt: "4 + 4", answer: "8" },
  { pairId: "p6", prompt: "3 + 6", answer: "9" },
  { pairId: "p7", prompt: "8 + 2", answer: "10" },
  { pairId: "p8", prompt: "5 + 6", answer: "11" },
  { pairId: "p9", prompt: "14 − 2", answer: "12" },
  { pairId: "p10", prompt: "10 + 3", answer: "13" },
  { pairId: "p11", prompt: "7 + 7", answer: "14" },
  { pairId: "p12", prompt: "8 + 7", answer: "15" },
];

export const SPELLING_WORDS: SpellingWord[] = [
  { word: "CAT", clue: "A furry pet that says meow", emoji: "🐱" },
  { word: "SUN", clue: "It shines brightly in the sky", emoji: "☀️" },
  { word: "DOG", clue: "A pet that barks", emoji: "🐶" },
  { word: "BEE", clue: "A tiny insect that makes honey", emoji: "🐝" },
  { word: "FISH", clue: "It swims in water", emoji: "🐟" },
  { word: "MILK", clue: "A white drink that comes from a cow", emoji: "🥛" },
  { word: "BOOK", clue: "You read it and learn from it", emoji: "📚" },
  { word: "RAIN", clue: "Water falling from the clouds", emoji: "🌧️" },
  { word: "BIRD", clue: "An animal with wings that can sing", emoji: "🐦" },
  { word: "MOON", clue: "It glows in the night sky", emoji: "🌙" },
  { word: "TREE", clue: "A tall plant with leaves and branches", emoji: "🌳" },
  { word: "RICE", clue: "A food we often eat with stew", emoji: "🍚" },
];

export const SCIENCE_QUESTIONS: ChoiceQuestion[] = [
  { emoji: "🌞", prompt: "What do plants need to make their own food?", options: ["Sunlight", "Soap", "Plastic", "Sand"], answerIndex: 0 },
  { emoji: "🌱", prompt: "Which part of a plant takes in water from the soil?", options: ["Leaves", "Roots", "Flower", "Fruit"], answerIndex: 1 },
  { emoji: "🧊", prompt: "What do we call water when it freezes?", options: ["Steam", "Ice", "Rain", "Cloud"], answerIndex: 1 },
  { emoji: "🐐", prompt: "Which of these animals is a mammal?", options: ["Fish", "Goat", "Snake", "Frog"], answerIndex: 1 },
  { emoji: "🐜", prompt: "How many legs does an insect have?", options: ["4", "6", "8", "10"], answerIndex: 1 },
  { emoji: "🌬️", prompt: "What gas do we breathe in to stay alive?", options: ["Oxygen", "Smoke", "Sugar", "Salt"], answerIndex: 0 },
  { emoji: "❤️", prompt: "Which organ pumps blood around the body?", options: ["Brain", "Heart", "Lungs", "Stomach"], answerIndex: 1 },
  { emoji: "🦋", prompt: "What does a caterpillar turn into?", options: ["A butterfly", "A fish", "A bird", "A goat"], answerIndex: 0 },
  { emoji: "🌍", prompt: "Which planet do we live on?", options: ["Mars", "Earth", "Moon", "Jupiter"], answerIndex: 1 },
  { emoji: "👃", prompt: "Which sense organ helps us smell?", options: ["Eyes", "Ears", "Nose", "Tongue"], answerIndex: 2 },
  { emoji: "🐟", prompt: "Which animal lives in water?", options: ["Fish", "Lion", "Goat", "Parrot"], answerIndex: 0 },
  { emoji: "🌧️", prompt: "Where does rain come from?", options: ["Clouds", "Trees", "Rocks", "Houses"], answerIndex: 0 },
];

/** Fisher–Yates; pass a seeded random to make tests deterministic. */
export function shuffle<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const result = [...list];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

/** Stable day hash so every learner sees the same five questions on a day. */
function dayHash(key: string): number {
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  }
  return hash;
}

export function dailyQuestions(key: string): ChoiceQuestion[] {
  const bank = DAILY_QUESTION_BANK;
  const start = dayHash(key) % bank.length;
  return Array.from({ length: 5 }, (_, index) => bank[(start + index * 3) % bank.length]);
}

export function memoryPairs(random: () => number = Math.random): MathPair[] {
  return shuffle(MATH_PAIRS, random).slice(0, 8);
}

export type MemoryCard = {
  id: string;
  pairId: string;
  text: string;
  kind: "PROMPT" | "ANSWER";
};

/** Builds the 16-card memory board on the server, so SSR and client agree. */
export function buildMemoryDeck(
  pairs: MathPair[],
  random: () => number = Math.random
): MemoryCard[] {
  const cards: MemoryCard[] = [];
  for (const pair of pairs) {
    cards.push({ id: `${pair.pairId}-sum`, pairId: pair.pairId, text: pair.prompt, kind: "PROMPT" });
    cards.push({ id: `${pair.pairId}-ans`, pairId: pair.pairId, text: pair.answer, kind: "ANSWER" });
  }
  return shuffle(cards, random);
}

export function spellingWords(random: () => number = Math.random): SpellingWord[] {
  return shuffle(SPELLING_WORDS, random).slice(0, 5);
}

export function scienceQuestions(random: () => number = Math.random): ChoiceQuestion[] {
  return shuffle(SCIENCE_QUESTIONS, random).slice(0, 5);
}

/** Scrambles a word's letters, never returning the original order. */
export function scrambleWord(word: string, random: () => number = Math.random): string[] {
  const letters = word.toUpperCase().split("");
  if (letters.length < 2) return letters;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const mixed = shuffle(letters, random);
    if (mixed.join("") !== letters.join("")) return mixed;
  }
  return [...letters].reverse();
}
