import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import type { AssignmentPayload } from "../types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function defaultDataDir(): string {
  return path.join(__dirname, "..", "..", "data");
}

export function resolveDbPath(): string {
  const explicit = process.env.SQLITE_PATH?.trim();
  if (explicit) {
    return path.isAbsolute(explicit) ? explicit : path.join(process.cwd(), explicit);
  }
  return path.join(defaultDataDir(), "studio.db");
}

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;
  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  migrate(db);
  return db;
}

function migrate(d: Database.Database): void {
  d.exec(`
    CREATE TABLE IF NOT EXISTS generated_assignments (
      id TEXT PRIMARY KEY,
      external_teacher_id TEXT NOT NULL,
      title TEXT NOT NULL,
      topic TEXT NOT NULL,
      difficulty TEXT,
      assignment_type TEXT,
      objective TEXT,
      instructions TEXT,
      student_name TEXT,
      class_name TEXT,
      config TEXT NOT NULL,
      problems TEXT NOT NULL,
      answer_key TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_gen_teacher_created
      ON generated_assignments (external_teacher_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS assignment_runs (
      id TEXT PRIMARY KEY,
      external_teacher_id TEXT,
      assignment_id TEXT,
      topic TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (assignment_id) REFERENCES generated_assignments (id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS assignment_templates (
      id TEXT PRIMARY KEY,
      external_teacher_id TEXT NOT NULL,
      name TEXT NOT NULL,
      config TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (external_teacher_id, name)
    );

    CREATE TABLE IF NOT EXISTS favorite_configs (
      id TEXT PRIMARY KEY,
      external_teacher_id TEXT NOT NULL,
      name TEXT NOT NULL,
      config TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (external_teacher_id, name)
    );
  `);
}

export function saveGeneratedAssignment(
  id: string,
  teacherId: string,
  payload: AssignmentPayload,
): void {
  const d = getDb();
  const config = JSON.stringify({
    topicId: payload.topicId,
    numProblems: payload.problems.length,
  });
  const problems = JSON.stringify(payload.problems);
  const answerKey = JSON.stringify(
    payload.problems.map((p) => ({ number: p.number, answer: p.answer })),
  );
  d.prepare(
    `INSERT INTO generated_assignments (
      id, external_teacher_id, title, topic, difficulty, assignment_type,
      objective, instructions, student_name, class_name, config, problems, answer_key
    ) VALUES (
      @id, @tid, @title, @topic, @difficulty, @atype,
      @objective, @instructions, @sname, @cname, @config, @problems, @answer_key
    )`,
  ).run({
    id,
    tid: teacherId,
    title: payload.title,
    topic: payload.topic,
    difficulty: payload.difficulty,
    atype: payload.assignmentType,
    objective: payload.objective ?? null,
    instructions: payload.instructions ?? null,
    sname: payload.studentName ?? null,
    cname: payload.className ?? null,
    config,
    problems,
    answer_key: answerKey,
  });
}

export function saveAssignmentRun(
  runId: string,
  teacherId: string,
  assignmentId: string,
  topicId: string,
): void {
  getDb()
    .prepare(
      `INSERT INTO assignment_runs (id, external_teacher_id, assignment_id, topic)
       VALUES (@id, @tid, @aid, @topic)`,
    )
    .run({ id: runId, tid: teacherId, aid: assignmentId, topic: topicId });
}

export function listRecentAssignments(
  teacherId: string,
  limit: number,
): Record<string, unknown>[] {
  const rows = getDb()
    .prepare(
      `SELECT id, title, topic, difficulty, assignment_type, objective, instructions,
              student_name, class_name, problems, config, created_at
       FROM generated_assignments
       WHERE external_teacher_id = @tid
       ORDER BY datetime(created_at) DESC
       LIMIT @lim`,
    )
    .all({ tid: teacherId, lim: limit }) as Array<{
    id: string;
    title: string;
    topic: string;
    difficulty: string;
    assignment_type: string;
    objective: string | null;
    instructions: string | null;
    student_name: string | null;
    class_name: string | null;
    problems: string;
    config: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    topic: r.topic,
    difficulty: r.difficulty,
    assignment_type: r.assignment_type,
    objective: r.objective,
    instructions: r.instructions,
    student_name: r.student_name,
    class_name: r.class_name,
    problems: JSON.parse(r.problems),
    config: JSON.parse(r.config),
    created_at: r.created_at,
  }));
}

export function listTemplates(teacherId: string): Record<string, unknown>[] {
  const rows = getDb()
    .prepare(
      `SELECT id, name, config, created_at FROM assignment_templates
       WHERE external_teacher_id = @tid ORDER BY datetime(created_at) DESC`,
    )
    .all({ tid: teacherId }) as Array<{ id: string; name: string; config: string; created_at: string }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    config: JSON.parse(r.config),
    created_at: r.created_at,
  }));
}

export function upsertTemplate(
  teacherId: string,
  name: string,
  config: object,
): { id: string; name: string; config: unknown } {
  const d = getDb();
  const id = randomUUID();
  const configStr = JSON.stringify(config);
  d.prepare(
    `INSERT INTO assignment_templates (id, external_teacher_id, name, config, created_at)
     VALUES (@id, @tid, @name, @config, datetime('now'))
     ON CONFLICT (external_teacher_id, name) DO UPDATE SET
       config = excluded.config,
       created_at = datetime('now')`,
  ).run({ id, tid: teacherId, name, config: configStr });

  const row = d
    .prepare(
      `SELECT id, name, config FROM assignment_templates
       WHERE external_teacher_id = ? AND name = ?`,
    )
    .get(teacherId, name) as { id: string; name: string; config: string };
  return { id: row.id, name: row.name, config: JSON.parse(row.config) };
}

export function listFavorites(teacherId: string): Record<string, unknown>[] {
  const rows = getDb()
    .prepare(
      `SELECT id, name, config, created_at FROM favorite_configs
       WHERE external_teacher_id = @tid ORDER BY datetime(created_at) DESC`,
    )
    .all({ tid: teacherId }) as Array<{ id: string; name: string; config: string; created_at: string }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    config: JSON.parse(r.config),
    created_at: r.created_at,
  }));
}

export function upsertFavorite(
  teacherId: string,
  name: string,
  config: object,
): { id: string; name: string; config: unknown } {
  const d = getDb();
  const id = randomUUID();
  const configStr = JSON.stringify(config);
  d.prepare(
    `INSERT INTO favorite_configs (id, external_teacher_id, name, config, created_at)
     VALUES (@id, @tid, @name, @config, datetime('now'))
     ON CONFLICT (external_teacher_id, name) DO UPDATE SET
       config = excluded.config,
       created_at = datetime('now')`,
  ).run({ id, tid: teacherId, name, config: configStr });

  const row = d
    .prepare(
      `SELECT id, name, config FROM favorite_configs WHERE external_teacher_id = ? AND name = ?`,
    )
    .get(teacherId, name) as { id: string; name: string; config: string };
  return { id: row.id, name: row.name, config: JSON.parse(row.config) };
}
