---
name: panel-report
description: Builds the business advisory report as an artifact page with the panel recommendation, side-by-side advisor scores, next steps, cross-review and research. Last stage of the business advisory panel. Use after the assessments and cross-review exist, or when the user wants the report rebuilt or updated.
---

# Panel report

Assemble what the earlier stages produced. Don't add new judgments, facts or figures here.

## Inputs
From `runs/<run>/`: `brief.md`, `research.md`, `qa.md` (if present), `reviews/`, `cross-review.md`. Take weights from each advisor's file in `.claude/agents/`, and `reviews/dissent.json` if it exists.

## Steps
1. Write `runs/<run>/report.json` in the shape below.
2. Run `python <this skill>/scripts/build_report.py <full path to run folder>`. It computes overall scores and the recommendation (majority; a three-way split is Rework first), rejects figures in advisor text that are not in the brief or research, and writes `report.html`. Fix a rejected figure by removing it, not by adding it to the research without a source. It can't catch numbers written as words, so check those yourself.
   Keep the `[S004]`, `[research]`, `[profile]` and `[judgment]` tags in advisor text, including when you copy a point into `cross_review`. The script turns source IDs into links from that advisor's `sources.md`, rejects IDs that don't exist there, and lists points with no tag. Ask the advisor for a missing tag; don't pick one for them.
3. Publish `report.html` as a private artifact, following the artifact tool's page guidance. Republish to the same artifact when rebuilding. Without an artifact tool, give the founder the file.
4. In chat, give the recommendation, the main difference of view, the top three actions and the link. Remind the founder that the advisors are simulated if they plan to share it.

The page names real people, so keep its "AI simulation" notice and "(simulated)" labels, and never make it public yourself.

Write every text field as advice to the founder ("you"), with no dialogue or TV-show language.

## report.json

```json
{
  "name": "", "one_liner": "", "date": "YYYY-MM-DD", "mode": "with questions | without questions",
  "summary": ["2 or 3 short paragraphs: the idea, what holds up and what does not, the deciding issue"],
  "dissent": "how the views differ when not unanimous",
  "action_plan": ["most important first, merged across advisors; say who differs"],
  "assumptions": [""],
  "advisors": [{
    "name": "", "verdict_before": "", "verdict": "", "confidence": "low | medium | high", "assessment": "",
    "weights": {"problem": 0, "market": 0, "model": 0, "moat": 0, "gtm": 0, "execution": 0},
    "scores": {"problem": {"before": 0, "score": 0, "why": "original reason", "changed_because": "only if revised"}, "market": {}, "model": {}, "moat": {}, "gtm": {}, "execution": {}},
    "likes": [], "worries": [], "deal_breakers": [], "changes": [], "would_change_verdict": [],
    "track_record": [{"text": "", "source": "", "url": ""}],
    "first_step": "",
    "solutions": [{"concern": "", "solution": "", "based_on": ""}]
  }],
  "challenge": {"advisor": "", "consensus": "", "case": "", "points": [""], "would_prove_it": "", "conviction": ""},
  "cross_review": [{"topic": "", "raised_by": "", "point": "", "responses": [{"advisor": "", "stance": "Agrees | Partly agrees | Disputes", "comment": ""}], "takeaway": ""}],
  "qa": [{"asker": "", "question": "", "answer": ""}],
  "followups": ["added by the follow-up skill, which gives the shape"],
  "research": {
    "key_findings": [],
    "claims": [{"claim": "", "finding": "", "status": "Supported | Contradicted | Unverified", "source": "", "url": ""}],
    "competitors": [{"name": "", "offer": "", "price": "", "source": "", "url": ""}],
    "unknowns": [],
    "sources": [{"title": "", "url": ""}]
  }
}
```

`score` and `verdict` are after cross-review; `before` and `verdict_before` are from the original assessments. Follow-up revisions live only in `followups`; the script applies them in order.
