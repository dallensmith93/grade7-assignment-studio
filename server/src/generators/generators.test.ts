import { describe, expect, it } from "vitest";
import { generateProblemsForTopic } from "./topics.js";
import { validateGeneratedProblems, buildAssignment } from "./engine.js";
import { TOPIC_IDS } from "../types.js";

describe("topic generators", () => {
  it.each(TOPIC_IDS)("generates non-empty validated problems for %s", (topic) => {
    const raw = generateProblemsForTopic(topic, 8, "medium");
    expect(raw.length).toBe(8);
    expect(raw.every((p) => p.text.trim().length > 0 && p.answer.trim().length > 0)).toBe(true);
    const v = validateGeneratedProblems(raw);
    expect(v.ok, v.errors.join("; ")).toBe(true);
  });

  it("buildAssignment returns problems matching answer key length", () => {
    const { payload, raw } = buildAssignment({
      topic: "one_step_equations",
      difficulty: "easy",
      numProblems: 5,
      assignmentType: "worksheet",
    });
    expect(payload.problems).toHaveLength(5);
    expect(raw).toHaveLength(5);
    payload.problems.forEach((p, i) => {
      expect(p.answer).toBe(raw[i]!.answer);
    });
  });

  it("answers align with validation metadata across samples", () => {
    for (let i = 0; i < 20; i++) {
      const raw = generateProblemsForTopic("fraction_operations", 4, "hard");
      const v = validateGeneratedProblems(raw);
      expect(v.ok, v.errors.join("; ")).toBe(true);
    }
  });
});
