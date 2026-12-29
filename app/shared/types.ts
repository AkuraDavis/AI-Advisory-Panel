export type TaskStatus = 'waiting' | 'working' | 'done' | 'failed' | 'stopped';
export type RunStatus = 'working' | 'needs_input' | 'awaiting_panel' | 'failed' | 'stopped' | 'done';
export type Depth = 'screen' | 'standard' | 'deep';

export interface Task { id: string; label: string; status: TaskStatus; detail: string; error?: string }
export interface Seat { agent: string; why: string }
export interface Panel { seats: Seat[]; reserve: Seat; notCovered: string }
export interface Verdict { agent: string; verdict: string; verdictBefore: string; overall: number; assessment: string }

/** Who a follow-up goes to: the whole panel, the chair to decide, or named advisors. */
export type Target = 'panel' | 'chair' | string[];
export interface Question { id: string; agent: string; text: string }
export interface Round {
  kind: 'followup' | 'questions';
  number: number;
  asked: string;
  to: Target;
  bring?: string;
  answered: string[];
  status: 'working' | 'failed' | 'stopped';
  tasks: Task[];
}

export interface Run {
  id: string;
  name: string;
  createdAt: string;
  status: RunStatus;
  pitch: string;
  depth: Depth;
  requested: string[];
  questions: string[];
  answers: string;
  panel?: Panel;
  panelApproved: boolean;
  tasks: Task[];
  results: Verdict[];
  hasReport?: boolean;
  round?: Round;
  guests?: string[];
  open?: Question[];
  /** Goes up each time the report is rebuilt, so the screen knows to reload it. */
  revision?: number;
}

export interface Limit { percent: number; resetsAt: string | null }
export interface Usage { fiveHour: Limit | null; week: Limit | null; updatedAt: string | null }
export interface Advisor { agent: string; name: string; vertical: string }
export interface Snapshot { run: Run | null; usage: Usage }
