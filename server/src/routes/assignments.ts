import { randomUUID } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { buildAssignment, validateGeneratedProblems } from "../generators/engine.js";
import { generateProblemsForTopic } from "../generators/topics.js";
import {
  listFavorites,
  listRecentAssignments,
  listTemplates,
  saveAssignmentRun,
  saveGeneratedAssignment,
  upsertFavorite,
  upsertTemplate,
} from "../db/sqlite.js";
import {
  TOPIC_IDS,
  type AssignmentPayload,
  type GenerateAssignmentBody,
  type TemplateConfig,
} from "../types.js";

const router = Router();

function teacherId(req: Request): string {
  const h = req.get("x-teacher-id")?.trim();
  if (h && h.length <= 128) return h;
  return "anonymous";
}

router.post("/generate", (req: Request, res: Response) => {
  const body = req.body as Partial<GenerateAssignmentBody>;
  if (!body.topic || !TOPIC_IDS.includes(body.topic as (typeof TOPIC_IDS)[number])) {
    res.status(400).json({ error: "Invalid or missing topic" });
    return;
  }
  if (!body.difficulty || !["easy", "medium", "hard"].includes(body.difficulty)) {
    res.status(400).json({ error: "Invalid or missing difficulty" });
    return;
  }
  if (!body.assignmentType || !["worksheet", "quiz", "homework", "practice"].includes(body.assignmentType)) {
    res.status(400).json({ error: "Invalid or missing assignmentType" });
    return;
  }
  const num = Number(body.numProblems);
  if (!Number.isFinite(num) || num < 1) {
    res.status(400).json({ error: "numProblems must be at least 1" });
    return;
  }

  const { payload, raw } = buildAssignment({
    topic: body.topic as GenerateAssignmentBody["topic"],
    difficulty: body.difficulty as GenerateAssignmentBody["difficulty"],
    numProblems: num,
    assignmentType: body.assignmentType as GenerateAssignmentBody["assignmentType"],
    objective: body.objective,
    instructions: body.instructions,
    studentName: body.studentName,
    className: body.className,
  });

  const validation = validateGeneratedProblems(raw);
  if (!validation.ok) {
    res.status(500).json({ error: "Validation failed", details: validation.errors });
    return;
  }

  const tid = body.externalTeacherId?.trim() || teacherId(req);
  const assignmentId = randomUUID();

  try {
    saveGeneratedAssignment(assignmentId, tid, payload);
    saveAssignmentRun(randomUUID(), tid, assignmentId, payload.topicId);
  } catch (err) {
    console.error("SQLite save assignment:", err);
  }

  res.json({
    assignment: payload,
    meta: {
      id: assignmentId,
      savedLocally: true,
      teacherId: tid,
    },
  });
});

router.get("/recent", (req: Request, res: Response) => {
  try {
    const tid = teacherId(req);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
    const items = listRecentAssignments(tid, limit);
    res.json({ items });
  } catch (err) {
    console.error("SQLite recent:", err);
    res.status(500).json({ error: "Could not load recent assignments" });
  }
});

router.get("/templates", (req: Request, res: Response) => {
  try {
    const items = listTemplates(teacherId(req));
    res.json({ items });
  } catch (err) {
    console.error("SQLite templates:", err);
    res.status(500).json({ error: "Could not load templates" });
  }
});

router.post("/save-template", (req: Request, res: Response) => {
  try {
    const name = String(req.body?.name ?? "").trim();
    const config = req.body?.config as TemplateConfig | undefined;
    if (!name || !config?.topic || !TOPIC_IDS.includes(config.topic)) {
      res.status(400).json({ error: "name and valid config.topic required" });
      return;
    }
    const template = upsertTemplate(teacherId(req), name, config);
    res.json({ template });
  } catch (err) {
    console.error("SQLite save-template:", err);
    res.status(500).json({ error: "Could not save template" });
  }
});

router.post("/favorite", (req: Request, res: Response) => {
  try {
    const name = String(req.body?.name ?? "").trim() || "Default";
    const config = req.body?.config as TemplateConfig | undefined;
    if (!config?.topic || !TOPIC_IDS.includes(config.topic)) {
      res.status(400).json({ error: "Valid config.topic required" });
      return;
    }
    const favorite = upsertFavorite(teacherId(req), name, config);
    res.json({ favorite });
  } catch (err) {
    console.error("SQLite favorite:", err);
    res.status(500).json({ error: "Could not save favorite" });
  }
});

router.get("/favorites", (req: Request, res: Response) => {
  try {
    const items = listFavorites(teacherId(req));
    res.json({ items });
  } catch (err) {
    console.error("SQLite favorites:", err);
    res.status(500).json({ error: "Could not load favorites" });
  }
});

router.get("/health-generators", (_req: Request, res: Response) => {
  const report: Record<string, boolean> = {};
  for (const topic of TOPIC_IDS) {
    const raw = generateProblemsForTopic(topic, 3, "medium");
    report[topic] = validateGeneratedProblems(raw).ok;
  }
  res.json(report);
});

export default router;

export type { AssignmentPayload };
