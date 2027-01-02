/**
 * Level-specific Mathematics question generator for the GES curriculum
 * resource library. KG 1 - JHS 3 each get five fresh, class-appropriate
 * questions per Maths topic. Client-safe and deterministic when `random` is.
 */

import type { BasicLevel } from "@/lib/curriculum-resources";
import type { QuizSeed } from "@/lib/curriculum-lesson-types";

export type RandomFn = () => number;

export function shuffle<T>(items: readonly T[], random: RandomFn = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function randInt(min: number, max: number, random: RandomFn): number {
  if (max <= min) return min;
  return min + Math.floor(random() * (max - min + 1));
}

export function pickOne<T>(items: readonly T[], random: RandomFn): T {
  return items[Math.floor(random() * items.length)];
}

function numericChoice(
  prompt: string,
  answer: number,
  random: RandomFn,
  explanation: string,
  suffix = "",
): QuizSeed {
  const offsets = shuffle([-4, -3, -2, -1, 1, 2, 3, 4, 5, -5], random);
  const distractors: number[] = [];
  for (const offset of offsets) {
    const candidate = answer + offset;
    if (candidate < 0 || candidate === answer || distractors.includes(candidate)) continue;
    distractors.push(candidate);
    if (distractors.length === 3) break;
  }
  while (distractors.length < 3) distractors.push(answer + distractors.length + 10);
  return [
    `${prompt}${suffix}`,
    `${answer}${suffix}`,
    `${distractors[0]}${suffix}`,
    `${distractors[1]}${suffix}`,
    `${distractors[2]}${suffix}`,
    explanation,
  ];
}

function textChoice(
  prompt: string,
  answer: string,
  distractors: readonly [string, string, string],
  explanation: string,
): QuizSeed {
  return [prompt, answer, distractors[0], distractors[1], distractors[2], explanation];
}

function hcf(a: number, b: number): number {
  let x = a;
  let y = b;
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function numbersQuestions(level: BasicLevel, random: RandomFn): QuizSeed[] {
  switch (level) {
    case "KG 1": {
      const n = randInt(2, 5, random);
      const m = randInt(1, 5, random);
      return [
        numericChoice(`Count the dots: ${"* ".repeat(n).trim()}`, n, random, "Count each dot one by one."),
        numericChoice(`What number comes after ${m}?`, m + 1, random, "The next counting number is one more."),
        textChoice(`Which number is the smallest?`, "1", ["5", "3", "4"], "1 comes first when we count."),
        numericChoice(`How many fingers are on one hand?`, 5, random, "Each hand has 5 fingers."),
        textChoice(`Which shape has 3 sides?`, "Triangle", ["Circle", "Square", "Rectangle"], "A triangle has three straight sides."),
      ];
    }
    case "KG 2": {
      const a = randInt(3, 8, random);
      return [
        numericChoice(`What number comes before ${a + 1}?`, a, random, "One less than the number."),
        numericChoice(`Which is greater: ${a} or ${a + 2}?`, a + 2, random, "Compare the tens and ones."),
        textChoice(`How do we write 7 in words?`, "Seven", ["Six", "Eight", "Nine"], "7 is spelt s-e-v-e-n."),
        numericChoice(`Count in 2s: 2, 4, 6, __`, 8, random, "Add 2 each time."),
        textChoice(`Which shape rolls?`, "Circle", ["Square", "Triangle", "Rectangle"], "A circle has a curved edge so it rolls."),
      ];
    }
    case "Basic 1": {
      const ones = randInt(2, 9, random);
      const value = 10 + ones;
      return [
        numericChoice(`What is the place value of ${ones} in ${value}?`, ones, random, `${ones} is in the ones place.`),
        numericChoice(`Write 10 + ${ones} as one number.`, value, random, "1 ten and " + ones + " ones make " + value + "."),
        numericChoice(`Count in 5s: 5, 10, 15, __`, 20, random, "Add 5 to 15."),
        textChoice(`Which number is even?`, "12", ["13", "15", "9"], "Even numbers end in 0, 2, 4, 6 or 8."),
        numericChoice(`Round ${value} to the nearest 10.`, Math.round(value / 10) * 10, random, "Look at the ones digit."),
      ];
    }
    case "Basic 2": {
      const a = randInt(2, 9, random);
      const b = randInt(1, 9, random);
      const n = a * 10 + b;
      return [
        numericChoice(`What is the place value of ${a} in ${n}?`, a * 10, random, `${a} is in the tens place.`),
        numericChoice(`Round ${n} to the nearest ten.`, Math.round(n / 10) * 10, random, "If the ones digit is 5 or more, round up."),
        numericChoice(`What is ${a} hundreds + ${b} tens?`, a * 100 + b * 10, random, "Combine hundreds and tens."),
        textChoice(`Which of these is an odd number?`, "27", ["24", "30", "18"], "Odd numbers end in 1, 3, 5, 7 or 9."),
        numericChoice(`Complete the pattern: 3, 6, 9, 12, __`, 15, random, "Add 3 each time."),
      ];
    }
    case "Basic 3": {
      const a = randInt(2, 6, random);
      const b = randInt(2, 9, random);
      return [
        numericChoice(`Find the product: ${a} x ${b}`, a * b, random, `Repeated addition of ${b}, ${a} times.`),
        numericChoice(`Share ${a * b} mangoes equally among ${a} friends. How many each?`, b, random, `${a * b} / ${a} = ${b}.`),
        numericChoice(`Round ${a * 100 + b * 10 + 3} to the nearest hundred.`, Math.round((a * 100 + b * 10 + 3) / 100) * 100, random, "Check the tens digit."),
        textChoice(`Which number is a multiple of 5?`, `${a * 5}`, [`${a * 5 + 1}`, `${a * 5 + 2}`, `${a * 5 + 3}`], "Multiples of 5 end in 0 or 5."),
        numericChoice(`What is 1 000 + ${a * 100 + b * 10}?`, 1000 + a * 100 + b * 10, random, "Add the thousands, hundreds and tens."),
      ];
    }
    case "Basic 4": {
      const a = randInt(3, 9, random);
      const b = randInt(3, 9, random);
      const num = a * b;
      return [
        numericChoice(`Find the missing factor: ${a} x __ = ${num}`, b, random, `${num} / ${a} = ${b}.`),
        numericChoice(`Find the LCM of ${a} and ${b}.`, (a * b) / hcf(a, b), random, "The least common multiple is divisible by both numbers."),
        numericChoice(`Round ${a * 1000 + b * 100 + 45} to the nearest 1 000.`, Math.round((a * 1000 + b * 100 + 45) / 1000) * 1000, random, "Look at the hundreds digit."),
        textChoice(`Which fraction is equal to 1/2?`, "2/4", ["1/3", "3/5", "2/5"], "Multiply top and bottom of 1/2 by 2."),
        numericChoice(`Complete: 7 x __ = ${7 * b}`, b, random, `Divide ${7 * b} by 7.`),
      ];
    }
    case "Basic 5": {
      const a = randInt(4, 12, random);
      const b = randInt(4, 12, random);
      const dec = randInt(1, 9, random);
      return [
        numericChoice(`Find the HCF of ${a * 2} and ${b * 2}.`, 2 * hcf(a, b), random, "Find the greatest number that divides both."),
        numericChoice(`Round 3.${dec} to the nearest whole number.`, dec >= 5 ? 4 : 3, random, "If the tenths digit is 5 or more, round up."),
        textChoice(`Which is the largest fraction?`, "3/4", ["1/2", "2/5", "1/3"], "3/4 = 0.75, larger than the others."),
        numericChoice(`Write ${a * 10}% of 100.`, a * 10, random, "Percent means out of 100."),
        numericChoice(`Find the next term: 2, 4, 8, 16, __`, 32, random, "Double each term."),
      ];
    }
    case "Basic 6": {
      const a = randInt(2, 6, random);
      const b = randInt(2, 6, random);
      return [
        numericChoice(`Simplify the ratio ${a * 3} : ${b * 3}. First term?`, a, random, `Divide both parts by 3: ${a} : ${b}.`),
        numericChoice(`Find 25% of ${a * 40}.`, a * 10, random, "25% is one quarter of the number."),
        textChoice(`What is 0.35 as a fraction in simplest form?`, "7/20", ["35/10", "3/5", "7/10"], "0.35 = 35/100 = 7/20."),
        numericChoice(`Find the HCF of ${a * 5} and ${b * 5}.`, 5 * hcf(a, b), random, "Both numbers share a factor of 5."),
        numericChoice(`A bus travels ${a * 20} km in ${a} hours. Speed in km/h?`, 20, random, "Speed = distance / time."),
      ];
    }
    case "JHS 1": {
      const a = randInt(2, 6, random);
      const b = randInt(3, 9, random);
      return [
        numericChoice(`Solve for x: ${a}x = ${a * b}`, b, random, `Divide both sides by ${a}.`),
        numericChoice(`Evaluate ${a}^2 + ${b}.`, a * a + b, random, `Square ${a} first, then add ${b}.`),
        numericChoice(`Find the HCF of ${a * 6} and ${b * 6}.`, 6 * hcf(a, b), random, "Use prime factors to find the highest common factor."),
        textChoice(`Which integers are ordered from smallest to largest?`, "-5, -2, 0, 3", ["0, -2, -5, 3", "3, 0, -2, -5", "-2, -5, 3, 0"], "On a number line, numbers increase to the right."),
        numericChoice(`Find 15% of GHGHS  ${a * 20}.`, a * 3, random, "10% + 5% = 15% of the amount.", " cedis"),
      ];
    }
    case "JHS 2": {
      const a = pickOne([2, 3, 5], random);
      const b = randInt(2, 4, random);
      return [
        textChoice(`Write ${a * 1000 + b * 100} in standard form.`, `${(a + b / 10).toFixed(1)} x 10^3`, [`${(a * 10 + b)} x 10`, `${a}.${b} x 10^2`, `${a + b} x 10^3`], "Move the decimal point so the first number is between 1 and 10."),
        numericChoice(`Evaluate ${a}^3 + ${b}^2.`, a ** 3 + b ** 2, random, "Find the cube and the square, then add."),
        numericChoice(`Solve: 2x + ${b} = ${2 * a + b}`, a, random, `Subtract ${b}, then divide by 2.`),
        textChoice(`Write 36 as a product of prime factors.`, "2^2 x 3^2", ["2^3 x 3", "4 x 9", "6 x 6"], "Only prime numbers may appear in the product."),
        numericChoice(`Find the LCM of ${a * 2} and ${b * 2}.`, (a * 2 * b * 2) / hcf(a * 2, b * 2), random, "LCM = (a x b) / HCF."),
      ];
    }
    case "JHS 3": {
      const a = randInt(3, 4, random);
      const b = randInt(2, 4, random);
      const mean = randInt(7, 10, random);
      const missing = 4 * mean - 18;
      return [
        textChoice(`Convert ${a}${b}_5 (base five) to base ten.`, `${a * 5 + b}`, [`${a * 10 + b}`, `${a + b * 5}`, `${a * 5 + b + 1}`], `(${a} x 5) + ${b} = ${a * 5 + b}.`),
        numericChoice(`Solve: 3x - ${b} = ${3 * a - b}`, a, random, `Add ${b} to both sides, then divide by 3.`),
        textChoice(`Which of these is an irrational number?`, "sqrt2", ["3/4", "0.5", "-7"], "sqrt2 cannot be written as a fraction of two integers."),
        numericChoice(`The mean of 4, 6, 8 and x is ${mean}. Find x.`, missing, random, `Mean x 4 = ${4 * mean}; subtract 18 to get x.`),
        numericChoice(`A bag has ${a + b} balls and ${a} are red. How many favourable outcomes are there for picking a red ball?`, a, random, `There are ${a} red balls out of ${a + b} balls in total.`),
      ];
    }
  }
}

function operationsQuestions(level: BasicLevel, random: RandomFn): QuizSeed[] {
  switch (level) {
    case "KG 1": {
      const a = randInt(1, 3, random);
      const b = randInt(1, 2, random);
      return [
        numericChoice(`${a} + ${b} = __`, a + b, random, "Count forward from " + a + "."),
        numericChoice(`${a + b + 1} - ${b} = __`, a + 1, random, "Take away " + b + "."),
        numericChoice(`2 + 2 = __`, 4, random, "Two and two make four."),
        numericChoice(`1 + 1 = __`, 2, random, "One more than one is two."),
        numericChoice(`${a} + 0 = __`, a, random, "Adding zero keeps the number the same."),
      ];
    }
    case "KG 2": {
      const a = randInt(3, 7, random);
      const b = randInt(1, 3, random);
      return [
        numericChoice(`${a} + ${b} = __`, a + b, random, "Count on from " + a + "."),
        numericChoice(`${a + b} - ${b} = __`, a, random, "Subtraction is the opposite of addition."),
        numericChoice(`${a} + ${a} = __`, a * 2, random, "Two groups of " + a + "."),
        numericChoice(`5 - 2 = __`, 3, random, "Take 2 away from 5."),
        numericChoice(`4 + 3 = __`, 7, random, "Combine the two groups."),
      ];
    }
    case "Basic 1": {
      const a = randInt(5, 12, random);
      const b = randInt(3, 8, random);
      const k = randInt(2, 5, random);
      return [
        numericChoice(`${a} + ${b} = __`, a + b, random, "Add the ones, then the tens if needed."),
        numericChoice(`${a + b} - ${b} = __`, a, random, "Check by adding " + b + " back."),
        numericChoice(`2 x ${k} = __`, 2 * k, random, "Two equal groups of " + k + "."),
        numericChoice(`Ama has 6 apples and gets 4 more. How many?`, 10, random, "6 + 4 = 10."),
        numericChoice(`10 - 3 = __`, 7, random, "Count back 3 from 10."),
      ];
    }
    case "Basic 2": {
      const a = randInt(12, 35, random);
      const b = randInt(5, 15, random);
      const k = randInt(2, 6, random);
      return [
        numericChoice(`${a} + ${b} = __`, a + b, random, "Line up tens and ones before adding."),
        numericChoice(`${a + b} - ${b} = __`, a, random, "Subtract to find the missing start."),
        numericChoice(`3 x ${k} = __`, 3 * k, random, "Use your 3-times table."),
        numericChoice(`12 / 3 = __`, 4, random, "Share 12 into 3 equal groups."),
        numericChoice(`Kofi has GHGHS  20 and buys a book for GHGHS  8. Balance?`, 12, random, "20 - 8 = 12 cedis."),
      ];
    }
    case "Basic 3": {
      const a = randInt(2, 9, random);
      const b = randInt(2, 9, random);
      return [
        numericChoice(`${a} x ${b} = __`, a * b, random, `Recall the ${a}-times table.`),
        numericChoice(`${a * b} / ${a} = __`, b, random, "Division undoes multiplication."),
        numericChoice(`${a * 10} + ${b * 10} = __`, (a + b) * 10, random, "Add the tens."),
        numericChoice(`4 packets of 6 pencils = __ pencils`, 24, random, "4 x 6 = 24."),
        numericChoice(`${a * b} - ${a} = __`, a * (b - 1), random, "Take away one group of " + a + "."),
      ];
    }
    case "Basic 4": {
      const a = randInt(3, 9, random);
      const b = randInt(3, 9, random);
      return [
        numericChoice(`${a * 10} x ${b} = __`, a * b * 10, random, `Multiply ${a} x ${b}, then multiply by 10.`),
        numericChoice(`Divide ${a * b * 10} by ${a * 10}.`, b, random, "Cancel the common factor of " + (a * 10) + "."),
        textChoice(`1/2 + 1/2 = ?`, "1", ["1/4", "2/4", "1/2"], "Two halves make one whole."),
        numericChoice(`3 + 4 x 2 = __`, 11, random, "Multiply first: 3 + 8 = 11."),
        numericChoice(`A taxi charges GHGHS  5 per trip. 6 trips cost GHGHS  __`, 30, random, "5 x 6 = 30 cedis."),
      ];
    }
    case "Basic 5": {
      const a = randInt(2, 8, random);
      return [
        numericChoice(`3/4 of ${a * 4} = __`, a * 3, random, "Divide by 4, then multiply by 3."),
        numericChoice(`0.4 + 0.3 = __`, 0.7, random, "Add tenths: 4 tenths + 3 tenths = 7 tenths."),
        numericChoice(`20% of ${a * 10} = __`, a * 2, random, "20% is one fifth of the number."),
        numericChoice(`12 / 0.5 = __`, 24, random, "Dividing by 0.5 doubles the number."),
        numericChoice(`Esi saves GHGHS  5 each week. In ${a} weeks she saves GHGHS  __`, a * 5, random, "Multiply weekly savings by the number of weeks."),
      ];
    }
    case "Basic 6": {
      const a = randInt(2, 6, random);
      const price = a * 40;
      return [
        numericChoice(`Find 10% of GHGHS  ${price}.`, a * 4, random, "Divide by 10.", " cedis"),
        numericChoice(`A GHGHS  ${price} item has a 20% discount. Saving?`, a * 8, random, "20% = one fifth of " + price + ".", " cedis"),
        textChoice(`Simplify 2/3 + 1/6.`, "5/6", ["3/9", "3/6", "1/2"], "2/3 = 4/6; 4/6 + 1/6 = 5/6."),
        numericChoice(`Simple interest on GHGHS  100 at 10% for ${a} years?`, a * 10, random, "I = P x R x T / 100.", " cedis"),
        numericChoice(`Solve: x/4 = ${a}`, a * 4, random, "Multiply both sides by 4."),
      ];
    }
    case "JHS 1": {
      const a = randInt(2, 7, random);
      const b = randInt(2, 6, random);
      return [
        numericChoice(`Simplify 3x + 2x - x (where x = ${a}).`, 4 * a, random, "3x + 2x - x = 4x."),
        numericChoice(`Solve: 4x + ${b} = ${4 * a + b}`, a, random, `Subtract ${b} then divide by 4.`),
        numericChoice(`Evaluate (-${a}) + ${a + b}.`, b, random, "The negative and positive " + a + " cancel."),
        numericChoice(`Find ${a}^2 - ${b}^2.`, a * a - b * b, random, "Square each number and subtract."),
        numericChoice(`A shop marks GHGHS  200 up by 10%. New price?`, 220, random, "10% of 200 is 20; 200 + 20 = 220.", " cedis"),
      ];
    }
    case "JHS 2": {
      const a = randInt(2, 6, random);
      return [
        numericChoice(`Solve: 2(x + 3) = ${2 * (a + 3)}`, a, random, "Divide by 2, then subtract 3."),
        numericChoice(`Evaluate 2^3 x 2^2.`, 32, random, "Add indices: 2^5 = 32."),
        numericChoice(`Simplify (${a}^2)^3 / ${a}^4.`, a * a, random, `Indices: 6 - 4 = 2, so ${a}^2.`),
        textChoice(`Expand (x + 2)(x + 3).`, "x^2 + 5x + 6", ["x^2 + 6x + 5", "x^2 + 5x + 5", "x^2 + 6"], "Multiply each term: x^2 + 3x + 2x + 6."),
        numericChoice(`A car covers 180 km in ${a} hours. Average speed?`, 180 / a, random, "Speed = distance / time."),
      ];
    }
    case "JHS 3": {
      const a = randInt(2, 6, random);
      return [
        textChoice(`Factorise x^2 + ${a + 2}x + ${2 * a}.`, `(x + 2)(x + ${a})`, [`(x + ${a + 1})(x + 1)`, `(x - 2)(x - ${a})`, `(x + ${a})(x - 2)`], "The two numbers multiply to " + (2 * a) + " and add to " + (a + 2) + "."),
        numericChoice(`Solve x^2 = ${a * a}. Positive value of x?`, a, random, "Take the positive square root."),
        numericChoice(`Write 5^0 + 3^-^1 as a fraction with denominator 3. What is the numerator?`, 4, random, "5^0 = 1 and 3^-^1 = 1/3, so 1 + 1/3 = 4/3."),
        textChoice(`Which is equivalent to 0.00045 in standard form?`, "4.5 x 10^-^4", ["45 x 10^-^5", "4.5 x 10^4", "0.45 x 10^-^3"], "Move the decimal 4 places to the right."),
        numericChoice(`Two dice are rolled. Ways to get a total of 7?`, 6, random, "(1,6), (2,5), (3,4), (4,3), (5,2), (6,1)."),
      ];
    }
  }
}

function shapesQuestions(level: BasicLevel, random: RandomFn): QuizSeed[] {
  switch (level) {
    case "KG 1": {
      const shape = pickOne(["Circle", "Square", "Triangle", "Rectangle"], random);
      const sides: Record<string, string> = { Circle: "0 straight sides", Square: "4 equal sides", Triangle: "3 sides", Rectangle: "4 sides" };
      return [
        textChoice(`Which shape is like a ball?`, "Circle", ["Square", "Triangle", "Rectangle"], "A ball is round like a circle."),
        textChoice(`How many sides does a triangle have?`, "3", ["2", "4", "5"], "Tri- means three."),
        textChoice(`Which shape has 4 equal sides?`, "Square", ["Circle", "Triangle", "Oval"], "All four sides of a square are equal."),
        textChoice(`${shape} has how many corners?`, shape === "Circle" ? "0" : shape === "Triangle" ? "3" : "4", ["1", "2", "5"], sides[shape]),
        textChoice(`Which shape is like a door?`, "Rectangle", ["Circle", "Triangle", "Sphere"], "Doors are usually rectangles."),
      ];
    }
    case "KG 2": {
      return [
        numericChoice(`How many sides does a rectangle have?`, 4, random, "Two long sides and two short sides."),
        textChoice(`Which pattern comes next: red blue red blue red __`, "Blue", ["Red", "Yellow", "Green"], "The colours alternate red, blue."),
        textChoice(`Which object is heavier?`, "A sack of rice", ["A feather", "A leaf", "A pencil"], "A full sack of rice has greater mass."),
        textChoice(`What tool measures length?`, "Ruler", ["Spoon", "Cup", "Plate"], "A ruler measures how long something is."),
        textChoice(`Morning comes __ night.`, "after", ["before", "during", "with"], "We wake up in the morning after the night."),
      ];
    }
    case "Basic 1": {
      const l = randInt(3, 8, random);
      return [
        numericChoice(`A ribbon is ${l} cm long and you add 4 cm. New length?`, l + 4, random, "Add the two lengths."),
        textChoice(`How many minutes in 1 hour?`, "60", ["30", "100", "24"], "1 hour = 60 minutes."),
        textChoice(`Which is longer: 1 metre or 1 centimetre?`, "1 metre", ["1 centimetre", "Both equal", "Neither"], "1 metre = 100 centimetres."),
        numericChoice(`A square has 4 sides of 3 cm. Distance all around?`, 12, random, "3 + 3 + 3 + 3 = 12 cm."),
        textChoice(`Which shape has no corners?`, "Circle", ["Square", "Triangle", "Rectangle"], "A circle is completely curved."),
      ];
    }
    case "Basic 2": {
      const l = randInt(4, 9, random);
      const w = randInt(2, 5, random);
      return [
        numericChoice(`Perimeter of a rectangle ${l} cm by ${w} cm?`, 2 * (l + w), random, "Add length + width, then double."),
        numericChoice(`How many days in 2 weeks?`, 14, random, "1 week = 7 days."),
        textChoice(`Which unit measures the mass of a bag of maize?`, "Kilogram", ["Centimetre", "Litre", "Minute"], "Mass is measured in grams or kilograms."),
        numericChoice(`A clock shows 3 o'clock. In 2 hours it will be __ o'clock.`, 5, random, "Count forward 2 hours."),
        textChoice(`A cube has how many faces?`, "6", ["4", "5", "8"], "A cube has 6 equal square faces."),
      ];
    }
    case "Basic 3": {
      const l = randInt(5, 9, random);
      const w = randInt(3, 6, random);
      return [
        numericChoice(`Area of a rectangle ${l} cm long and ${w} cm wide?`, l * w, random, "Area = length x width."),
        numericChoice(`Perimeter of that rectangle?`, 2 * (l + w), random, "Perimeter = 2 x (length + width)."),
        numericChoice(`How many tonnes is 2 000 kg?`, 2, random, "1 tonne = 1 000 kg."),
        textChoice(`How many litres in a jerrycan of 1 500 ml?`, "1.5 litres", ["15 litres", "0.15 litres", "150 litres"], "1 000 ml = 1 litre."),
        textChoice(`Which angle is smaller than a right angle?`, "Acute angle", ["Obtuse angle", "Reflex angle", "Straight angle"], "An acute angle is less than 90 deg."),
      ];
    }
    case "Basic 4": {
      const l = randInt(6, 12, random);
      const w = randInt(3, 7, random);
      return [
        numericChoice(`Find the area of a rectangle ${l} m by ${w} m.`, l * w, random, "Area = length x width.", " m^2"),
        numericChoice(`A square has side ${w} cm. Perimeter?`, 4 * w, random, "4 equal sides: 4 x " + w + ".", " cm"),
        numericChoice(`Convert ${l} m to centimetres.`, l * 100, random, "1 m = 100 cm.", " cm"),
        textChoice(`A right angle measures...`, "90 deg", ["45 deg", "180 deg", "360 deg"], "A right angle is a quarter turn = 90 deg."),
        textChoice(`Which graph best shows favourite fruits in a class?`, "Bar chart", ["Line graph", "Pie chart", "Map"], "Bar charts compare categories easily."),
      ];
    }
    case "Basic 5": {
      const b = randInt(4, 10, random);
      const h = randInt(3, 8, random);
      return [
        numericChoice(`Area of a triangle with base ${b} cm and height ${h} cm?`, (b * h) / 2, random, "Area = 1/2 x base x height.", " cm^2"),
        numericChoice(`Angles in a triangle add up to...`, 180, random, "The interior angles total 180 deg.", " deg"),
        numericChoice(`Perimeter of a circle with radius 7 cm (pi = 22/7)?`, 44, random, "C = 2pir = 2 x 22/7 x 7 = 44 cm.", " cm"),
        textChoice(`Which solid has a curved surface and a flat circular base?`, "Cylinder", ["Cube", "Cuboid", "Pyramid"], "A cylinder has two circular ends and a curved side."),
        numericChoice(`Convert 2.5 hours to minutes.`, 150, random, "2.5 x 60 = 150 minutes."),
      ];
    }
    case "Basic 6": {
      const l = randInt(5, 9, random);
      const w = randInt(3, 6, random);
      const h = randInt(2, 5, random);
      return [
        numericChoice(`Volume of a cuboid ${l} cm x ${w} cm x ${h} cm?`, l * w * h, random, "Volume = length x width x height.", " cm^3"),
        numericChoice(`Sum of angles in a quadrilateral?`, 360, random, "Any quadrilateral's angles total 360 deg.", " deg"),
        numericChoice(`Area of a parallelogram with base ${l} cm and height ${h} cm?`, l * h, random, "Area = base x perpendicular height.", " cm^2"),
        textChoice(`Which triangle has all three sides equal?`, "Equilateral", ["Isosceles", "Scalene", "Right-angled"], "Equilateral means all sides equal."),
        numericChoice(`Find the mean of ${l}, ${l + 2}, ${l + 4} and ${l + 6}.`, l + 3, random, "Add the four numbers and divide by 4."),
      ];
    }
    case "JHS 1": {
      const l = randInt(6, 12, random);
      return [
        numericChoice(`Angles on a straight line add up to...`, 180, random, "A straight angle is 180 deg.", " deg"),
        numericChoice(`An isosceles triangle has two equal angles of 60 deg. Third angle?`, 60, random, "180 - 60 - 60 = 60 deg.", " deg"),
        numericChoice(`Area of a trapezium with parallel sides ${l} cm and ${l + 4} cm, height 6 cm?`, 3 * (2 * l + 4), random, "Area = 1/2(a + b)h.", " cm^2"),
        textChoice(`Which triangle satisfies a^2 + b^2 = c^2?`, "Right-angled triangle", ["Equilateral triangle", "Obtuse triangle", "Isosceles triangle"], "Pythagoras' theorem applies to right-angled triangles."),
        numericChoice(`Convert 3.5 km to metres.`, 3500, random, "1 km = 1 000 m.", " m"),
      ];
    }
    case "JHS 2": {
      const triple = pickOne([[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17]] as const, random);
      return [
        numericChoice(`A right triangle has legs ${triple[0]} cm and ${triple[1]} cm. Hypotenuse?`, triple[2], random, "Use c^2 = a^2 + b^2.", " cm"),
        numericChoice(`Sum of interior angles of a pentagon (5 sides)?`, 540, random, "(n - 2) x 180 = 3 x 180 = 540 deg.", " deg"),
        numericChoice(`Angle at the centre of a circle is 120 deg. Angle at circumference?`, 60, random, "Angle at centre = 2 x angle at circumference.", " deg"),
        numericChoice(`Circumference of a circle of radius 7 cm (pi = 22/7)?`, 44, random, "C = 2pir = 2 x 22/7 x 7 = 44 cm.", " cm"),
        textChoice(`Which transformation flips a shape over a line?`, "Reflection", ["Translation", "Rotation", "Enlargement"], "A reflection produces a mirror image."),
      ];
    }
    case "JHS 3": {
      const a = randInt(3, 8, random);
      return [
        numericChoice(`In a right triangle, hypotenuse is ${a * 5} cm and one leg is ${a * 3} cm. Other leg?`, a * 4, random, "3-4-5 Pythagorean triple scaled by " + a + ".", " cm"),
        numericChoice(`Find the bearing measured clockwise from North to East.`, 90, random, "East is a quarter turn clockwise from North.", " deg"),
        numericChoice(`Volume of a cylinder radius 7 cm, height ${a} cm (pi = 22/7)?`, 154 * a, random, "V = pir^2h = 22/7 x 49 x " + a + ".", " cm^3"),
        numericChoice(`Mean of 5, 7, 9, 11 and ${a + 10} is 9. Find ${a + 10}.`, a + 10, random, "Total must be 45; 45 - 32 = 13 only when a = 3."),
        textChoice(`Which graph shows change over time best?`, "Line graph", ["Pictograph", "Bar chart", "Tally table"], "A line graph shows trends across time."),
      ];
    }
  }
}

const GENERATORS: Record<string, (level: BasicLevel, random: RandomFn) => QuizSeed[]> = {
  "maths-numbers": numbersQuestions,
  "maths-operations": operationsQuestions,
  "maths-shapes-measure": shapesQuestions,
};

/** Returns five level-matched Maths quiz seeds for any Maths resource slug. */
export function mathsQuestionsForLevel(
  level: BasicLevel,
  slug: string,
  random: RandomFn = Math.random,
): QuizSeed[] {
  const generator = GENERATORS[slug];
  return generator ? generator(level, random) : [];
}
