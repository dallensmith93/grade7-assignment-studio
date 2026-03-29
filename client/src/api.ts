import type { AssignmentPayload, TemplateConfig, TopicId } from "./types";

const base = () => (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

function headers(opts?: { json?: boolean; extra?: Record<string, string> }): HeadersInit {
  const h: Record<string, string> = { ...opts?.extra };
  if (opts?.json !== false) h["Content-Type"] = "application/json";
  const tid = localStorage.getItem("teacherId");
  if (tid) h["X-Teacher-Id"] = tid;
  return h;
}

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = JSON.parse(text) as { error?: string };
      if (j.error) msg = j.error;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  return JSON.parse(text) as T;
}

export async function generateAssignment(body: {
  topic: TopicId;
  difficulty: string;
  numProblems: number;
  assignmentType: string;
  objective?: string;
  instructions?: string;
  studentName?: string;
  className?: string;
}): Promise<{ assignment: AssignmentPayload }> {
  const res = await fetch(`${base()}/api/assignments/generate`, {
    method: "POST",
    headers: headers({ json: true }),
    body: JSON.stringify(body),
  });
  return parseJson(res);
}

export async function fetchRecent(): Promise<{
  items: Array<{
    id: string;
    title: string;
    topic: string;
    problems: AssignmentPayload["problems"];
    config?: { topicId?: TopicId };
    created_at: string;
    objective?: string;
    instructions?: string;
    student_name?: string | null;
    class_name?: string | null;
    difficulty?: string;
    assignment_type?: string;
  }>;
}> {
  const res = await fetch(`${base()}/api/assignments/recent?limit=12`, {
    headers: headers({ json: false }),
  });
  return parseJson(res);
}

export async function fetchTemplates(): Promise<{
  items: Array<{ id: string; name: string; config: TemplateConfig }>;
}> {
  const res = await fetch(`${base()}/api/assignments/templates`, {
    headers: headers({ json: false }),
  });
  return parseJson(res);
}

export async function fetchFavorites(): Promise<{
  items: Array<{ id: string; name: string; config: TemplateConfig }>;
}> {
  const res = await fetch(`${base()}/api/assignments/favorites`, {
    headers: headers({ json: false }),
  });
  return parseJson(res);
}

export async function saveTemplate(name: string, config: TemplateConfig): Promise<void> {
  const res = await fetch(`${base()}/api/assignments/save-template`, {
    method: "POST",
    headers: headers({ json: true }),
    body: JSON.stringify({ name, config }),
  });
  await parseJson(res);
}

export async function saveFavorite(name: string, config: TemplateConfig): Promise<void> {
  const res = await fetch(`${base()}/api/assignments/favorite`, {
    method: "POST",
    headers: headers({ json: true }),
    body: JSON.stringify({ name, config }),
  });
  await parseJson(res);
}
