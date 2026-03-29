export type Difficulty = "easy" | "medium" | "hard";

export type AssignmentType = "worksheet" | "quiz" | "homework" | "practice";

export const TOPIC_IDS = [
  "ratios_proportions",
  "scaled_copies",
  "percent",
  "fraction_operations",
  "decimal_operations",
  "integer_operations",
  "one_step_equations",
  "two_step_equations",
  "inequalities",
  "probability",
  "area_perimeter",
  "geometry_word_problems",
] as const;

export type TopicId = (typeof TOPIC_IDS)[number];

export interface GenerateAssignmentBody {
  topic: TopicId;
  difficulty: Difficulty;
  numProblems: number;
  assignmentType: AssignmentType;
  objective?: string;
  instructions?: string;
  studentName?: string;
  className?: string;
  externalTeacherId?: string;
}

export interface ProblemItem {
  number: number;
  text: string;
  answer: string;
}

export interface AssignmentPayload {
  title: string;
  topic: string;
  topicId: TopicId;
  objective: string;
  instructions: string;
  assignmentType: AssignmentType;
  difficulty: Difficulty;
  studentName?: string;
  className?: string;
  problems: ProblemItem[];
  generatedAt: string;
}

export interface TemplateConfig {
  topic: TopicId;
  difficulty: Difficulty;
  numProblems: number;
  assignmentType: AssignmentType;
  objective?: string;
  instructions?: string;
}
