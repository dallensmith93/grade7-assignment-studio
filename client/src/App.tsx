import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchFavorites,
  fetchRecent,
  fetchTemplates,
  generateAssignment,
  saveFavorite,
  saveTemplate,
} from "./api";
import type { AssignmentPayload, AssignmentType, Difficulty, TemplateConfig, TopicId } from "./types";

const TOPICS: { id: TopicId; label: string }[] = [
  { id: "ratios_proportions", label: "Ratios and proportions" },
  { id: "scaled_copies", label: "Scaled copies" },
  { id: "percent", label: "Percent problems" },
  { id: "fraction_operations", label: "Fraction operations" },
  { id: "decimal_operations", label: "Decimal operations" },
  { id: "integer_operations", label: "Integer operations" },
  { id: "one_step_equations", label: "One-step equations" },
  { id: "two_step_equations", label: "Two-step equations" },
  { id: "inequalities", label: "Inequalities" },
  { id: "probability", label: "Probability" },
  { id: "area_perimeter", label: "Area and perimeter" },
  { id: "geometry_word_problems", label: "Geometry word problems" },
];

function ensureTeacherId(): void {
  if (!localStorage.getItem("teacherId")) {
    localStorage.setItem("teacherId", crypto.randomUUID());
  }
}

function configFromForm(
  topic: TopicId,
  difficulty: Difficulty,
  numProblems: number,
  assignmentType: AssignmentType,
  objective: string,
  instructions: string,
): TemplateConfig {
  return {
    topic,
    difficulty,
    numProblems,
    assignmentType,
    objective: objective.trim() || undefined,
    instructions: instructions.trim() || undefined,
  };
}

function assignmentToCopyText(a: AssignmentPayload, includeKey: boolean): string {
  const head = [
    a.title,
    a.topic,
    "",
    `Objective: ${a.objective}`,
    "",
    `Instructions: ${a.instructions}`,
    "",
  ];
  if (a.studentName) head.push(`Name: ${a.studentName}`, "");
  if (a.className) head.push(`Class: ${a.className}`, "");
  const body = a.problems.map((p) => `${p.number}. ${p.text}`).join("\n");
  let out = [...head, body].join("\n");
  if (includeKey) {
    out += "\n\n--- Answer key ---\n";
    out += a.problems.map((p) => `${p.number}. ${p.answer}`).join("\n");
  }
  return out;
}

export default function App() {
  const [topic, setTopic] = useState<TopicId>("one_step_equations");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [numProblems, setNumProblems] = useState(10);
  const [assignmentType, setAssignmentType] = useState<AssignmentType>("worksheet");
  const [objective, setObjective] = useState("");
  const [instructions, setInstructions] = useState("");
  const [studentName, setStudentName] = useState("");
  const [className, setClassName] = useState("");
  const [assignment, setAssignment] = useState<AssignmentPayload | null>(null);
  const [showAnswers, setShowAnswers] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const [recent, setRecent] = useState<Awaited<ReturnType<typeof fetchRecent>>["items"]>([]);
  const [templates, setTemplates] = useState<Awaited<ReturnType<typeof fetchTemplates>>["items"]>(
    [],
  );
  const [favorites, setFavorites] = useState<Awaited<ReturnType<typeof fetchFavorites>>["items"]>(
    [],
  );
  const [templateSaveName, setTemplateSaveName] = useState("");
  const [favoriteSaveName, setFavoriteSaveName] = useState("");

  const refreshSideData = useCallback(async () => {
    try {
      const [r, t, f] = await Promise.all([fetchRecent(), fetchTemplates(), fetchFavorites()]);
      setRecent(r.items);
      setTemplates(t.items);
      setFavorites(f.items);
    } catch {
      /* Sidebar lists optional if API unreachable */
    }
  }, []);

  useEffect(() => {
    ensureTeacherId();
    void refreshSideData();
  }, [refreshSideData]);

  const currentConfig = useMemo(
    () => configFromForm(topic, difficulty, numProblems, assignmentType, objective, instructions),
    [topic, difficulty, numProblems, assignmentType, objective, instructions],
  );

  const runGenerate = async () => {
    setLoading(true);
    setError(null);
    setStatus(null);
    try {
      const { assignment: next } = await generateAssignment({
        topic,
        difficulty,
        numProblems,
        assignmentType,
        objective: objective.trim() || undefined,
        instructions: instructions.trim() || undefined,
        studentName: studentName.trim() || undefined,
        className: className.trim() || undefined,
      });
      setAssignment(next);
      setShowAnswers(false);
      setStatus("Assignment ready.");
      void refreshSideData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate");
    } finally {
      setLoading(false);
    }
  };

  const applyTemplate = (c: TemplateConfig) => {
    setTopic(c.topic);
    setDifficulty(c.difficulty);
    setNumProblems(c.numProblems);
    setAssignmentType(c.assignmentType);
    setObjective(c.objective ?? "");
    setInstructions(c.instructions ?? "");
    setStatus("Settings loaded — click Generate when ready.");
  };

  const openRecent = (row: (typeof recent)[number]) => {
    const a: AssignmentPayload = {
      title: row.title,
      topic: row.topic,
      topicId: row.config?.topicId ?? "one_step_equations",
      objective: row.objective ?? "",
      instructions: row.instructions ?? "",
      assignmentType: (row.assignment_type as AssignmentType) ?? "worksheet",
      difficulty: (row.difficulty as Difficulty) ?? "medium",
      studentName: row.student_name ?? undefined,
      className: row.class_name ?? undefined,
      problems: row.problems,
      generatedAt: row.created_at,
    };
    setAssignment(a);
    setShowAnswers(false);
    setStatus("Opened from recent history.");
  };

  const handlePrint = () => window.print();

  const handleCopy = async (withKey: boolean) => {
    if (!assignment) return;
    const text = assignmentToCopyText(assignment, withKey);
    await navigator.clipboard.writeText(text);
    setStatus(withKey ? "Copied with answer key." : "Copied (problems only).");
  };

  const handleSaveTemplate = async () => {
    const name = templateSaveName.trim();
    if (!name) {
      setError("Enter a template name.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await saveTemplate(name, currentConfig);
      setTemplateSaveName("");
      setStatus("Template saved.");
      void refreshSideData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveFavorite = async () => {
    const name = favoriteSaveName.trim() || "Favorite";
    setLoading(true);
    setError(null);
    try {
      await saveFavorite(name, currentConfig);
      setFavoriteSaveName("");
      setStatus("Favorite saved.");
      void refreshSideData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <header className="topbar no-print">
        <div>
          <h1>Grade 7 Assignment Studio</h1>
          <p className="tagline">One-click assignments with a verified answer key</p>
        </div>
      </header>

      <div className="layout">
        <aside className="panel no-print">
          <section className="section">
            <h2>Generate</h2>
            <label className="field">
              <span>Topic</span>
              <select value={topic} onChange={(e) => setTopic(e.target.value as TopicId)}>
                {TOPICS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Difficulty</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>
            <label className="field">
              <span>Number of problems</span>
              <input
                type="number"
                min={1}
                max={40}
                value={numProblems}
                onChange={(e) => setNumProblems(Number(e.target.value))}
              />
            </label>
            <label className="field">
              <span>Assignment type</span>
              <select
                value={assignmentType}
                onChange={(e) => setAssignmentType(e.target.value as AssignmentType)}
              >
                <option value="worksheet">Worksheet</option>
                <option value="quiz">Quiz</option>
                <option value="homework">Homework</option>
                <option value="practice">Practice</option>
              </select>
            </label>
            <label className="field">
              <span>Standard / objective (optional)</span>
              <textarea
                rows={2}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="e.g. 7.RP.A.2 — Recognize proportional relationships"
              />
            </label>
            <label className="field">
              <span>Instructions (optional)</span>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Show work on notebook paper…"
              />
            </label>
            <label className="field">
              <span>Student name (optional)</span>
              <input value={studentName} onChange={(e) => setStudentName(e.target.value)} />
            </label>
            <label className="field">
              <span>Class (optional)</span>
              <input value={className} onChange={(e) => setClassName(e.target.value)} />
            </label>
            <button
              type="button"
              className="btn primary large"
              disabled={loading}
              onClick={() => void runGenerate()}
            >
              {loading ? "Working…" : "Generate assignment"}
            </button>
            <button
              type="button"
              className="btn secondary"
              disabled={loading}
              onClick={() => void runGenerate()}
            >
              Regenerate (new random values)
            </button>
          </section>

          <section className="section">
            <h3>Save for reuse</h3>
            <div className="row">
              <input
                placeholder="Template name"
                value={templateSaveName}
                onChange={(e) => setTemplateSaveName(e.target.value)}
              />
              <button type="button" className="btn small" onClick={() => void handleSaveTemplate()}>
                Save template
              </button>
            </div>
            <div className="row">
              <input
                placeholder="Favorite name"
                value={favoriteSaveName}
                onChange={(e) => setFavoriteSaveName(e.target.value)}
              />
              <button type="button" className="btn small" onClick={() => void handleSaveFavorite()}>
                Save favorite
              </button>
            </div>
          </section>

          <section className="section">
            <h3>Favorites</h3>
            <ul className="link-list">
              {favorites.length === 0 && <li className="empty">No favorites yet</li>}
              {favorites.map((f) => (
                <li key={f.id}>
                  <button type="button" className="linkish" onClick={() => applyTemplate(f.config)}>
                    {f.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="section">
            <h3>Saved templates</h3>
            <ul className="link-list">
              {templates.length === 0 && <li className="empty">No templates yet</li>}
              {templates.map((t) => (
                <li key={t.id}>
                  <button type="button" className="linkish" onClick={() => applyTemplate(t.config)}>
                    {t.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="section">
            <h3>Recent</h3>
            <ul className="link-list">
              {recent.length === 0 && <li className="empty">No recent items yet</li>}
              {recent.map((r) => (
                <li key={r.id}>
                  <button type="button" className="linkish" onClick={() => openRecent(r)}>
                    {r.title}
                  </button>
                  <span className="subtle">
                    {" "}
                    · {new Date(r.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>

        <main className="main">
          {error && (
            <div className="banner error no-print" role="alert">
              {error}
            </div>
          )}
          {status && !error && (
            <div className="banner ok no-print" role="status">
              {status}
            </div>
          )}

          {!assignment && (
            <div className="placeholder no-print">
              <p>
                Choose options on the left, then press <strong>Generate assignment</strong>. The
                sheet appears here, ready to print or copy.
              </p>
            </div>
          )}

          {assignment && (
            <article className="sheet" id="print-area">
              <div className="sheet-toolbar no-print">
                <button type="button" className="btn" onClick={() => setShowAnswers((s) => !s)}>
                  {showAnswers ? "Hide answer key" : "Show answer key"}
                </button>
                <button type="button" className="btn" onClick={() => void handleCopy(false)}>
                  Copy problems
                </button>
                <button type="button" className="btn" onClick={() => void handleCopy(true)}>
                  Copy with key
                </button>
                <button type="button" className="btn primary" onClick={handlePrint}>
                  Print / Save as PDF
                </button>
              </div>

              <header className="sheet-head">
                <h2 className="sheet-title">{assignment.title}</h2>
                <p className="sheet-meta">
                  Topic: {assignment.topic} · {assignment.difficulty} ·{" "}
                  {assignment.assignmentType}
                </p>
                {(assignment.studentName || assignment.className) && (
                  <p className="sheet-meta">
                    {assignment.studentName && <span>Name: {assignment.studentName} </span>}
                    {assignment.className && <span>Class: {assignment.className}</span>}
                  </p>
                )}
              </header>

              <section className="block">
                <h3>Objective</h3>
                <p>{assignment.objective}</p>
              </section>
              <section className="block">
                <h3>Instructions</h3>
                <p>{assignment.instructions}</p>
              </section>

              <section className="block problems">
                <h3>Problems</h3>
                <ol className="problem-list">
                  {assignment.problems.map((p) => (
                    <li key={p.number} className="problem-item">
                      <span className="prob-text">{p.text}</span>
                    </li>
                  ))}
                </ol>
              </section>

              <section
                className={`block answers ${showAnswers ? "answers-visible" : "answers-hidden"}`}
                aria-hidden={!showAnswers}
              >
                <h3>Answer key</h3>
                <ol className="answer-list">
                  {assignment.problems.map((p) => (
                    <li key={p.number}>
                      <span className="ans-num">{p.number}.</span>{" "}
                      <span className="mono">{p.answer}</span>
                    </li>
                  ))}
                </ol>
              </section>

              <footer className="sheet-foot">
                <span>Generated {new Date(assignment.generatedAt).toLocaleString()}</span>
              </footer>
            </article>
          )}
        </main>
      </div>
    </div>
  );
}
