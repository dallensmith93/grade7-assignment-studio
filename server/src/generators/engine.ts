import { equal, fraction } from "mathjs";
import type { AssignmentPayload, AssignmentType, Difficulty, ProblemItem, TopicId } from "../types.js";
import { generateProblemsForTopic, type RawProblem } from "./topics.js";

const TOPIC_LABEL: Record<TopicId, string> = {
  ratios_proportions: "Ratios and proportions",
  scaled_copies: "Scaled copies and similar figures",
  percent: "Percent problems",
  fraction_operations: "Fraction operations",
  decimal_operations: "Decimal operations",
  integer_operations: "Integer operations",
  one_step_equations: "One-step equations",
  two_step_equations: "Two-step equations",
  inequalities: "Inequalities",
  probability: "Probability",
  area_perimeter: "Area and perimeter",
  geometry_word_problems: "Geometry word problems",
};

const TYPE_LABEL: Record<AssignmentType, string> = {
  worksheet: "Worksheet",
  quiz: "Quiz",
  homework: "Homework",
  practice: "Practice set",
};

function titleFor(topicLabel: string, assignmentType: AssignmentType): string {
  return `${TYPE_LABEL[assignmentType]} — ${topicLabel}`;
}

function defaultObjective(topic: TopicId, difficulty: Difficulty): string {
  const d =
    difficulty === "easy"
      ? "Build fluency with foundational skills."
      : difficulty === "medium"
        ? "Apply concepts in standard 7th-grade contexts."
        : "Extend reasoning with slightly more challenging numbers.";
  switch (topic) {
    case "ratios_proportions":
      return `Represent and solve ratio and proportion relationships. ${d}`;
    case "scaled_copies":
      return `Use scale factors with similar figures and dimensions. ${d}`;
    case "percent":
      return `Solve realistic percent problems involving parts, wholes, and discounts. ${d}`;
    case "fraction_operations":
      return `Compute with fractions and express answers in simplest form. ${d}`;
    case "decimal_operations":
      return `Add, subtract, and multiply decimals carefully. ${d}`;
    case "integer_operations":
      return `Operate with positive and negative integers, including exponents as appropriate. ${d}`;
    case "one_step_equations":
      return `Solve one-step linear equations in one variable. ${d}`;
    case "two_step_equations":
      return `Solve two-step linear equations in one variable. ${d}`;
    case "inequalities":
      return `Solve simple linear inequalities and interpret the solution. ${d}`;
    case "probability":
      return `Compute theoretical probability as a fraction in simplest form. ${d}`;
    case "area_perimeter":
      return `Find area and perimeter for rectangles, squares, and triangles. ${d}`;
    case "geometry_word_problems":
      return `Use perimeter, area, and distance in short real-world settings. ${d}`;
    default:
      return d;
  }
}

function extractNumbers(s: string): number[] {
  const cleaned = s.replace(/[$,%]/g, " ");
  const matches = cleaned.match(/-?\d+(\.\d+)?/g);
  if (!matches) return [];
  return matches.map(Number);
}

function parseSlashFraction(s: string): { num: number; den: number } | null {
  const m = s.trim().match(/(-?\d+)\s*\/\s*(-?\d+)/);
  if (!m) return null;
  const num = Number(m[1]);
  const den = Number(m[2]);
  if (!den) return null;
  return { num, den };
}

function validateAnswer(raw: RawProblem, answer: string): boolean {
  if (raw.checkFraction) {
    const { num: en, den: ed } = raw.checkFraction;
    const parsed = parseSlashFraction(answer);
    if (parsed) {
      try {
        return Boolean(equal(fraction(parsed.num, parsed.den), fraction(en, ed)));
      } catch {
        return false;
      }
    }
    if (ed === 1) {
      const nums = extractNumbers(answer);
      if (nums.length === 1 && Math.abs(nums[0]! - en) < 1e-9) return true;
    }
    return false;
  }
  if (raw.checkValue !== undefined) {
    const nums = extractNumbers(answer);
    if (!nums.length) return false;
    const target = raw.checkValue;
    if (answer.includes("by") && nums.length >= 2) {
      return (
        Math.abs(nums[0]! - target) < 1e-4 ||
        Math.abs(nums[1]! - target) < 1e-4 ||
        Math.abs(nums[0]! * nums[1]! - target) < 1e-2
      );
    }
    if (nums.some((n) => Math.abs(n - target) < 1e-4)) return true;
    return false;
  }
  return answer.trim().length > 0;
}

export function validateGeneratedProblems(raw: RawProblem[]): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  raw.forEach((p, i) => {
    if (!validateAnswer(p, p.answer)) {
      errors.push(`Problem ${i + 1}: answer failed validation`);
    }
  });
  return { ok: errors.length === 0, errors };
}

export function buildAssignment(input: {
  topic: TopicId;
  difficulty: Difficulty;
  numProblems: number;
  assignmentType: AssignmentType;
  objective?: string;
  instructions?: string;
  studentName?: string;
  className?: string;
}): { payload: AssignmentPayload; raw: RawProblem[] } {
  const topicLabel = TOPIC_LABEL[input.topic];
  const count = Math.min(40, Math.max(1, Math.floor(input.numProblems)));
  let raw = generateProblemsForTopic(input.topic, count, input.difficulty);
  let attempts = 0;
  while (attempts++ < 5) {
    const v = validateGeneratedProblems(raw);
    if (v.ok) break;
    raw = generateProblemsForTopic(input.topic, count, input.difficulty);
  }
  const problems: ProblemItem[] = raw.map((p, idx) => ({
    number: idx + 1,
    text: p.text,
    answer: p.answer,
  }));
  const payload: AssignmentPayload = {
    title: titleFor(topicLabel, input.assignmentType),
    topic: topicLabel,
    topicId: input.topic,
    objective: input.objective?.trim() || defaultObjective(input.topic, input.difficulty),
    instructions:
      input.instructions?.trim() ||
      "Show your work neatly. Check answers when you finish.",
    assignmentType: input.assignmentType,
    difficulty: input.difficulty,
    studentName: input.studentName?.trim() || undefined,
    className: input.className?.trim() || undefined,
    problems,
    generatedAt: new Date().toISOString(),
  };
  return { payload, raw };
}

export { TOPIC_LABEL };
