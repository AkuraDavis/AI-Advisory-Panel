// The report data as the panel-report script leaves it, shared by the screen and the PDF.
export type Category = 'problem' | 'market' | 'model' | 'moat' | 'gtm' | 'execution';
export const CATS: [Category, string][] = [
  ['problem', 'Problem'], ['market', 'Market'], ['model', 'Business model'], ['moat', 'Moat'], ['gtm', 'Go-to-market'], ['execution', 'Execution'],
];
export interface Score { score: number; before: number; reviewed: number; why: string; changed_because?: string }
export interface Sourced { source: string; url: string }
export interface AdvisorReport {
  name: string; verdict: string; verdict_before: string; verdict_reviewed: string; confidence: string; assessment: string;
  overall: number; overall_before: number; overall_reviewed: number;
  weights: Record<Category, number>; scores: Record<Category, Score>;
  likes: string[]; worries: string[]; deal_breakers: string[]; changes: string[]; would_change_verdict: string[];
  track_record?: ({ text: string } & Sourced)[]; first_step: string;
  solutions?: { concern: string; solution: string; based_on: string }[];
}
export interface Followup {
  number: number; date: string; asked: string;
  findings?: ({ finding: string; status: string } & Sourced)[]; not_found?: string[];
  responses: {
    advisor: string; answer: string; verdict_from: string; verdict_to: string;
    revisions?: { category: Category; from: number; to: number; why: string }[]; solutions?: string[]; still_open?: string[];
  }[];
  takeaways?: string[];
}
export interface Report {
  name: string; one_liner: string; date: string; mode: string;
  decision: { verdict: string; basis: string; dissent: string };
  summary: string[]; action_plan: string[]; assumptions?: string[];
  advisors: AdvisorReport[];
  /** Brought in after the panel reported; not counted in the decision. */
  guests?: AdvisorReport[];
  challenge?: { advisor: string; consensus: string; case: string; points: string[]; would_prove_it: string; conviction: string };
  cross_review: { topic: string; raised_by: string; point: string; takeaway: string; responses: { advisor: string; stance: string; comment: string }[] }[];
  qa?: { asker: string; question: string; answer: string }[];
  followups?: Followup[];
  research: {
    key_findings: string[];
    claims: ({ claim: string; finding: string; status: string } & Sourced)[];
    competitors: ({ name: string; offer: string; price: string } & Sourced)[];
    unknowns: string[];
    sources: { title: string; url: string }[];
  };
  cited: Record<string, Record<string, { title: string; url: string }>>;
  checks: { figures: string[]; sources: string[] };
}

export const DISCLAIMER = 'AI simulation. The advisors named here have not seen this idea, and nothing below is their actual opinion, words or investment interest.';
export const isLink = (url: string | undefined): url is string => /^https?:\/\//.test(url ?? '');
export const site = (url: string) => (URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : '');
/** Splits advisor text into plain parts (even positions) and citation tag groups (odd positions). */
export const citeParts = (text: string) =>
  String(text ?? '').split(/\[((?:S\d{3}|research|profile|judgment)(?:\s*,\s*(?:S\d{3}|research|profile|judgment))*)\]/);
