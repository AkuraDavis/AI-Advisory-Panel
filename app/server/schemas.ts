import { CATEGORIES } from './bench';

const str = { type: 'string' };
const list = (items: object, extra: object = {}) => ({ type: 'array', items, ...extra });
const obj = (properties: Record<string, object>) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const score = { type: 'integer', minimum: 1, maximum: 10 };
export const VERDICTS = ['Ready to build', 'Test first', 'Rework first', 'Not advised'];
export const STANCES = ['Agrees', 'Partly agrees', 'Disputes'];

export const INTAKE = obj({
  name: str,
  needs_clarification: { type: 'boolean' },
  questions: list(str, { maxItems: 3 }),
  brief_markdown: str,
});

export const panel = (agents: string[]) => {
  const seat = obj({ agent: { enum: agents }, why: str });
  return obj({ seats: list(seat, { minItems: 3, maxItems: 3 }), reserve: seat, not_well_covered: str });
};

export const RESEARCH = obj({
  markdown: str,
  key_findings: list(str),
  claims: list(obj({ claim: str, finding: str, status: { enum: ['Supported', 'Contradicted', 'Unverified'] }, source: str, url: str })),
  competitors: list(obj({ name: str, offer: str, price: str, source: str, url: str })),
  unknowns: list(str),
  sources: list(obj({ title: str, url: str })),
});

export const REVIEW = obj({
  verdict: { enum: VERDICTS },
  confidence: { enum: ['low', 'medium', 'high'] },
  assessment: str,
  scores: obj(Object.fromEntries(CATEGORIES.map((c) => [c, obj({ score, why: str })]))),
  likes: list(str),
  worries: list(str),
  deal_breakers: list(str),
  changes: list(str),
  would_change_verdict: list(str),
  track_record: list(obj({ text: str, source: str, url: str })),
  first_step: str,
  questions: list(str, { maxItems: 3 }),
});

export const REPORT = obj({
  one_liner: str,
  summary: list(str, { minItems: 1, maxItems: 3 }),
  dissent: str,
  action_plan: list(str, { minItems: 1 }),
  assumptions: list(str),
});

export const POINTS = obj({ points: list(obj({ topic: str, raised_by: str, point: str }), { minItems: 1, maxItems: 6 }) });

export const CROSS = obj({
  responses: list(obj({ topic: str, stance: { enum: STANCES }, comment: str })),
  revisions: list(obj({ category: { enum: [...CATEGORIES] }, score, changed_because: str })),
  verdict: { enum: VERDICTS },
  solutions: list(obj({ concern: str, solution: str, based_on: str })),
});

export const TAKEAWAYS = obj({ takeaways: list(obj({ topic: str, takeaway: str })) });
export const DISSENT_BRIEF = obj({ brief_markdown: str });
export const DISSENT = obj({ consensus: str, case: str, points: list(str), would_prove_it: str, conviction: { enum: ['low', 'medium', 'high'] } });

export const direction = (agents: string[]) => obj({
  markdown: str,
  research_tasks: list(str, { maxItems: 8 }),
  responders: list({ enum: agents }, { maxItems: agents.length }),
});

export const FOLLOWUP_RESEARCH = obj({
  findings: list(obj({ task: str, finding: str, status: { enum: ['Supported', 'Contradicted', 'Unverified', 'New'] }, source: str, url: str }), { minItems: 1 }),
  not_found: list(str),
});

export const FOLLOWUP = obj({
  answer: str,
  revisions: list(obj({ category: { enum: [...CATEGORIES] }, to: score, why: str })),
  verdict_to: { enum: VERDICTS },
  solutions: list(str),
  still_open: list(str),
  questions: list(str, { maxItems: 2 }),
});

export const ROUND_SUMMARY = obj({ takeaways: list(str, { minItems: 1, maxItems: 5 }), views_differ: str });
export const QUESTIONS = obj({ questions: list(str, { maxItems: 3 }) });
