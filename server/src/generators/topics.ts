import type { Difficulty, TopicId } from "../types.js";

export interface RawProblem {
  text: string;
  answer: string;
  /** Optional numeric check for mathjs */
  checkValue?: number;
  /** For fraction answers "a/b" */
  checkFraction?: { num: number; den: number };
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function simplifyFrac(n: number, d: number): { num: number; den: number } {
  const sign = d < 0 ? -1 : 1;
  n *= sign;
  d = Math.abs(d);
  const g = gcd(n, d);
  return { num: n / g, den: d / g };
}

function fracStr(n: number, d: number): string {
  const s = simplifyFrac(n, d);
  if (s.den === 1) return String(s.num);
  return `${s.num}/${s.den}`;
}

function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b);
}

function boundsForDifficulty(d: Difficulty): { lo: number; hi: number } {
  if (d === "easy") return { lo: 2, hi: 12 };
  if (d === "medium") return { lo: 3, hi: 24 };
  return { lo: 5, hi: 40 };
}

type GenFn = (difficulty: Difficulty) => RawProblem;

const ratios: GenFn[] = [
  (d) => {
    const { lo, hi } = boundsForDifficulty(d);
    const a = randInt(lo, hi);
    const b = randInt(lo, hi);
    const k = randInt(2, d === "hard" ? 8 : 5);
    const cats = a * k;
    const dogs = Math.round((cats * b) / a);
    const item = pick(["notebooks", "markers", "folders", "pencils"] as const);
    return {
      text: `The ratio of ${item} Team A sold to Team B sold is ${a}:${b}. If Team A sold ${cats} ${item}, how many did Team B sell?`,
      answer: String(dogs),
      checkValue: dogs,
    };
  },
  (d) => {
    const a = randInt(2, 5);
    const b = randInt(2, 5);
    const part = pick(["blue marbles", "green tiles", "red cups"] as const);
    const u = randInt(3, d === "hard" ? 14 : 10);
    const totalKnown = u * (a + b);
    const first = u * a;
    return {
      text: `In a craft kit, the ratio of ${part} to yellow pieces is ${a}:${b}. The kit has ${totalKnown} pieces in total. How many ${part} are there?`,
      answer: String(first),
      checkValue: first,
    };
  },
  () => {
    const m = randInt(2, 7);
    const n = randInt(2, 7);
    const x = m * randInt(2, 8);
    const right = (n * x) / m;
    return {
      text: `Solve the proportion ${m}/${n} = ${x}/?. What is the missing value?`,
      answer: String(right),
      checkValue: right,
    };
  },
];

const scaled: GenFn[] = [
  (d) => {
    const sf = pick([2, 3, 1.5, 0.5, 4].filter((x) => d !== "easy" || x >= 1)) as number;
    const L = randInt(4, d === "hard" ? 20 : 14);
    const W = randInt(3, d === "hard" ? 18 : 12);
    const nL = Math.round(L * sf * 10) / 10;
    const nW = Math.round(W * sf * 10) / 10;
    return {
      text: `A rectangular sticker is ${L} cm by ${W} cm. It is enlarged by a scale factor of ${sf}. What are the new side lengths (in cm)?`,
      answer: `${nL} cm by ${nW} cm`,
    };
  },
  (d) => {
    const orig = randInt(6, d === "hard" ? 30 : 18);
    const sf = pick([2, 3, 4, 0.5]);
    const newLen = orig * sf;
    return {
      text: `A line segment is ${orig} units long. After a dilation, its image is ${newLen} units long. What is the scale factor?`,
      answer: String(sf),
      checkValue: sf,
    };
  },
  (d) => {
    const small = randInt(3, d === "hard" ? 14 : 10);
    const k = randInt(2, 5);
    return {
      text: `Two similar figures have a scale factor of ${k} from the smaller figure to the larger one. A matching side on the small figure is ${small} cm. How long is the corresponding side on the large figure?`,
      answer: `${small * k} cm`,
      checkValue: small * k,
    };
  },
];

const percentFns: GenFn[] = [
  (d) => {
    const p = pick([10, 15, 20, 25, 30, 40, 50, 75]);
    const n = randInt(20, d === "hard" ? 200 : 120);
    const ans = Math.round((p / 100) * n);
    return {
      text: `What is ${p}% of ${n}?`,
      answer: String(ans),
      checkValue: ans,
    };
  },
  (d) => {
    const whole = randInt(40, d === "hard" ? 250 : 160);
    const part = randInt(5, whole - 5);
    const pct = Math.round((part / whole) * 100);
    return {
      text: `On a ${whole}-point quiz, Maya earned ${part} points. What percent of the points did she earn?`,
      answer: `${pct}%`,
      checkValue: pct,
    };
  },
  (d) => {
    const price = randInt(8, d === "hard" ? 80 : 48);
    const off = pick([10, 15, 20, 25, 30]);
    const sale = Math.round(price * (1 - off / 100) * 100) / 100;
    return {
      text: `A jacket costs $${price}. It is on sale for ${off}% off. What is the sale price?`,
      answer: `$${sale.toFixed(2)}`,
      checkValue: sale,
    };
  },
];

const fractionFns: GenFn[] = [
  (d) => {
    const den1 = pick([2, 3, 4, 5, 6, 8, 10]);
    const den2 = pick([2, 3, 4, 5, 6, 8, 10]);
    const n1 = randInt(1, den1 - 1);
    const n2 = randInt(1, den2 - 1);
    const L = lcm(den1, den2);
    const a = (n1 * L) / den1 + (n2 * L) / den2;
    const ans = simplifyFrac(a, L);
    return {
      text: `Add and simplify: (${n1}/${den1}) + (${n2}/${den2})`,
      answer: fracStr(ans.num, ans.den),
      checkFraction: ans,
    };
  },
  () => {
    for (let attempt = 0; attempt < 40; attempt++) {
      const den1 = pick([3, 4, 5, 6, 8]);
      const den2 = pick([3, 4, 5, 6, 8]);
      const n1 = randInt(1, den1 - 1);
      const n2 = randInt(1, den2 - 1);
      const L = lcm(den1, den2);
      const a = (n1 * L) / den1 - (n2 * L) / den2;
      if (a > 0) {
        const ans = simplifyFrac(a, L);
        return {
          text: `Subtract and simplify: (${n1}/${den1}) − (${n2}/${den2})`,
          answer: fracStr(ans.num, ans.den),
          checkFraction: ans,
        };
      }
    }
    return {
      text: `Subtract and simplify: (3/4) − (1/4)`,
      answer: `1/2`,
      checkFraction: { num: 1, den: 2 },
    };
  },
  (d) => {
    const a = randInt(1, 5);
    const b = randInt(2, 8);
    const c = randInt(1, 5);
    const d2 = randInt(2, 8);
    const num = a * c;
    const den = b * d2;
    const ans = simplifyFrac(num, den);
    return {
      text: `Multiply and simplify: (${a}/${b}) × (${c}/${d2})`,
      answer: fracStr(ans.num, ans.den),
      checkFraction: ans,
    };
  },
];

const decimalFns: GenFn[] = [
  (d) => {
    const a = randInt(11, d === "hard" ? 999 : 499) / 10;
    const b = randInt(11, d === "hard" ? 999 : 499) / 10;
    const s = Math.round((a + b) * 100) / 100;
    return {
      text: `Add: ${a} + ${b}`,
      answer: s.toFixed(2),
      checkValue: s,
    };
  },
  (d) => {
    const a = randInt(50, d === "hard" ? 900 : 600) / 10;
    const b = randInt(10, Math.floor(a * 10) - 10) / 10;
    const s = Math.round((a - b) * 100) / 100;
    return {
      text: `Subtract: ${a} − ${b}`,
      answer: s.toFixed(2),
      checkValue: s,
    };
  },
  (d) => {
    const a = randInt(2, 12) / 10;
    const b = randInt(2, 12) / 10;
    const p = Math.round(a * b * 100) / 100;
    return {
      text: `Multiply: ${a} × ${b}`,
      answer: p.toFixed(2),
      checkValue: p,
    };
  },
];

const integerFns: GenFn[] = [
  () => {
    const a = randInt(-20, 20);
    const b = randInt(-20, 20);
    return {
      text: `Compute: ${a} + (${b})`,
      answer: String(a + b),
      checkValue: a + b,
    };
  },
  () => {
    const a = randInt(-30, 30);
    const b = randInt(-30, 30);
    return {
      text: `Compute: ${a} − (${b})`,
      answer: String(a - b),
      checkValue: a - b,
    };
  },
  () => {
    const a = randInt(-12, 12);
    const b = randInt(-12, 12);
    if (b === 0) return integerFns[0]!("easy");
    return {
      text: `Compute: (${a}) × (${b})`,
      answer: String(a * b),
      checkValue: a * b,
    };
  },
  () => {
    const b = pick([-1, 1, -2, 2, -3, 3]);
    const e = randInt(2, 4);
    const v = Math.round(Math.pow(b, e));
    return {
      text: `Compute: (${b})^{${e}}`,
      answer: String(v),
      checkValue: v,
    };
  },
];

const oneStep: GenFn[] = [
  () => {
    const x = randInt(-14, 14);
    const a = randInt(-20, 20);
    const sum = x + a;
    return {
      text: `Solve for x: x + (${a}) = ${sum}`,
      answer: `x = ${x}`,
      checkValue: x,
    };
  },
  () => {
    const x = randInt(2, 18);
    const a = randInt(2, 12);
    const rhs = a * x;
    return {
      text: `Solve for x: ${a}x = ${rhs}`,
      answer: `x = ${x}`,
      checkValue: x,
    };
  },
  () => {
    const x = randInt(8, 28);
    const k = randInt(1, 12);
    const m = x - k;
    return {
      text: `Solve for x: x − ${k} = ${m}`,
      answer: `x = ${x}`,
      checkValue: x,
    };
  },
];

const twoStep: GenFn[] = [
  () => {
    const x = randInt(-10, 10);
    const a = randInt(2, 8);
    const b = randInt(-15, 15);
    const rhs = a * x + b;
    return {
      text: `Solve for x: ${a}x + (${b}) = ${rhs}`,
      answer: `x = ${x}`,
      checkValue: x,
    };
  },
  () => {
    const x = randInt(2, 12);
    const m = randInt(2, 9);
    const b = randInt(1, 20);
    const rhs = m * x - b;
    return {
      text: `Solve for x: ${m}x − ${b} = ${rhs}`,
      answer: `x = ${x}`,
      checkValue: x,
    };
  },
];

const inequalities: GenFn[] = [
  () => {
    const x = randInt(-8, 8);
    const a = randInt(2, 6);
    const b = randInt(-12, 12);
    const rhs = a * x + b;
    return {
      text: `Solve for x: ${a}x + (${b}) < ${rhs}`,
      answer: `x < ${x}`,
      checkValue: x,
    };
  },
  () => {
    const x = randInt(3, 14);
    const m = randInt(2, 5);
    const b = randInt(1, 12);
    const rhs = m * x + b;
    return {
      text: `Solve for x: ${m}x + ${b} ≤ ${rhs}`,
      answer: `x ≤ ${x}`,
      checkValue: x,
    };
  },
  () => {
    const x = randInt(3, 14);
    const d = randInt(2, 5);
    const b = randInt(1, 10);
    const rhs = d * x - b;
    return {
      text: `Solve for x: ${d}x − ${b} ≥ ${rhs}`,
      answer: `x ≥ ${x}`,
      checkValue: x,
    };
  },
];

const probabilityFns: GenFn[] = [
  () => {
    const g = randInt(2, 7);
    const r = randInt(2, 7);
    const t = g + r;
    return {
      text: `A jar has ${g} green marbles and ${r} red marbles (only these colors). If one marble is chosen at random, what is the probability it is green?`,
      answer: fracStr(g, t),
      checkFraction: simplifyFrac(g, t),
    };
  },
  () => {
    const sides = 6;
    const targets = pick([2, 3, 4, 5, 6]);
    return {
      text: `You roll a fair number cube labeled 1–${sides}. What is the probability you roll a ${targets}?`,
      answer: fracStr(1, sides),
      checkFraction: { num: 1, den: sides },
    };
  },
  () => {
    const yes = randInt(3, 10);
    const no = randInt(3, 10);
    const tot = yes + no;
    return {
      text: `Students were asked if they walk or bike to school. ${yes} said yes and ${no} said no. If a student is picked at random, what is the probability they said yes?`,
      answer: fracStr(yes, tot),
      checkFraction: simplifyFrac(yes, tot),
    };
  },
];

const areaPerimeter: GenFn[] = [
  (d) => {
    const L = randInt(4, d === "hard" ? 24 : 16);
    const W = randInt(3, d === "hard" ? 20 : 14);
    const ask = pick(["area", "perimeter"] as const);
    if (ask === "area") {
      const a = L * W;
      return {
        text: `A rectangle has length ${L} cm and width ${W} cm. Find its area in cm².`,
        answer: `${a} cm²`,
        checkValue: a,
      };
    }
    const p = 2 * (L + W);
    return {
      text: `A rectangle has length ${L} cm and width ${W} cm. Find its perimeter in cm.`,
      answer: `${p} cm`,
      checkValue: p,
    };
  },
  (d) => {
    const b = randInt(5, d === "hard" ? 20 : 14);
    const h = randInt(4, d === "hard" ? 18 : 12);
    const a = (b * h) / 2;
    return {
      text: `A triangle has base ${b} in and height ${h} in. Find its area in in².`,
      answer: `${a} in²`,
      checkValue: a,
    };
  },
  (d) => {
    const s = randInt(4, d === "hard" ? 14 : 10);
    const ask = pick(["area", "perimeter"] as const);
    if (ask === "area") {
      const a = s * s;
      return {
        text: `A square has side length ${s} m. Find its area in m².`,
        answer: `${a} m²`,
        checkValue: a,
      };
    }
    return {
      text: `A square has side length ${s} m. Find its perimeter in m.`,
      answer: `${4 * s} m`,
      checkValue: 4 * s,
    };
  },
];

const geometryWord: GenFn[] = [
  (d) => {
    const L = randInt(6, d === "hard" ? 22 : 16);
    const W = randInt(4, d === "hard" ? 18 : 12);
    const path = 2 * L + 2 * W;
    return {
      text: `Jada is edging a rectangular garden that measures ${L} ft by ${W} ft with plastic strip. How many feet of edging does she need?`,
      answer: `${path} ft`,
      checkValue: path,
    };
  },
  (d) => {
    const s = randInt(8, d === "hard" ? 24 : 18);
    const tiles = s * s;
    return {
      text: `A square patio has side length ${s} ft. How many square feet is the patio?`,
      answer: `${tiles} ft²`,
      checkValue: tiles,
    };
  },
  (d) => {
    const rate = randInt(12, d === "hard" ? 28 : 22);
    const hours = pick([2, 2.5, 3, 4]);
    const dist = rate * hours;
    return {
      text: `A cyclist rides at an average speed of ${rate} miles per hour for ${hours} hours. How far does the cyclist travel?`,
      answer: `${dist} miles`,
      checkValue: dist,
    };
  },
];

const REGISTRY: Record<TopicId, GenFn[]> = {
  ratios_proportions: ratios,
  scaled_copies: scaled,
  percent: percentFns,
  fraction_operations: fractionFns,
  decimal_operations: decimalFns,
  integer_operations: integerFns,
  one_step_equations: oneStep,
  two_step_equations: twoStep,
  inequalities: inequalities,
  probability: probabilityFns,
  area_perimeter: areaPerimeter,
  geometry_word_problems: geometryWord,
};

export function generateProblemsForTopic(
  topic: TopicId,
  count: number,
  difficulty: Difficulty,
): RawProblem[] {
  const fns = REGISTRY[topic];
  const out: RawProblem[] = [];
  for (let i = 0; i < count; i++) {
    const fn = pick(fns);
    let p = fn(difficulty);
    let guard = 0;
    while (guard++ < 12) {
      const ok = sanityCheck(p);
      if (ok) break;
      p = fn(difficulty);
    }
    out.push(p);
  }
  return out;
}

function sanityCheck(p: RawProblem): boolean {
  if (!p.text?.trim() || !p.answer?.trim()) return false;
  if (p.checkValue !== undefined && !Number.isFinite(p.checkValue)) return false;
  if (p.checkFraction) {
    const { num, den } = p.checkFraction;
    if (!den || !Number.isFinite(num) || !Number.isFinite(den)) return false;
  }
  return true;
}
