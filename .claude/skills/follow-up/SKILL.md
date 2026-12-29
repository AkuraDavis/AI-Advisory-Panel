---
name: follow-up
description: Runs a follow-up round after the advisory panel has assessed an idea - the panel chair directs the question, the researcher gathers evidence, the advisors it touches respond and may rescore, and the report gets a new Follow-ups section. Use whenever the founder, after the first round, asks to research a topic, number, company, competitor or claim, challenges or expands on an advisor's point, answers a concern, adds new information, or asks "what about...".
---

# Follow-up round

The first round leaves the founder with concerns and open questions. This round lets them chase one down: they ask, the chair directs, the researcher finds out, and the advisors it touches answer.

It needs a run with `reviews/` already written. Without one, use pitch-panel.

## What the founder can bring
A topic, a figure to check, a business or product to look up, a claim, a change they are considering, new information of their own, or disagreement with an advisor's point. Several at once make one follow-up. Don't ask them to restate it in a set form.

Runs go in `runs/<run>/followups/`. Number follow-ups `01`, `02`, and so on.

## 1. Direct
Start the `panel-chair` agent with the run folder, the founder's message word for word, any advisor they named, and the task "direct a follow-up". Save its reply as `followups/NN-direction.md`. Tell the founder in a line or two what will be researched and who will answer, then carry on without waiting.

## 2. Research
Follow the Follow-up research section of the market-research skill, working from the direction. If the chair found nothing to research (the message is a matter of judgment), skip this and say so.

## 3. Respond
Start only the advisors the direction lists, in parallel, each with the run folder, the follow-up number and the task "follow up: read `.claude/skills/follow-up/SKILL.md`". Each reads the direction, the new research section, its own assessment and cross-review reply, and any earlier follow-ups. It may read the other advisors' work. Advisors only read, and reply with one `json` block:

```json
{
  "advisor": "",
  "answer": "what the findings and the founder's points mean for your advice",
  "revisions": [{"category": "problem | market | model | moat | gtm | execution", "from": 0, "to": 0, "why": ""}],
  "verdict_from": "", "verdict_to": "",
  "solutions": ["concrete changes the founder can make now"],
  "still_open": ["what remains to be found out"]
}
```

The writing, number, citing and verdict rules of the advisor-review skill apply, and `answer`, each `why` and each solution end with a tag. `from` and `verdict_from` are the current values, after any earlier follow-up. Leave `revisions` empty when nothing moves a score. A score moves because of new evidence or a fact or argument not weighed before, never because the founder is unhappy or repeats themselves; the `voice.md` pliability rating says how readily an advisor gives way. What the founder states is a claim, not a finding.

Advisors use figures as the research states them and do no sums of their own; if one is missing, it goes in `still_open`.

Where the founder disputes a point, say plainly whether you still hold it and why.

Save each reply as `followups/NN-<agent>.json`.

## 4. Record and report
Add an entry to the `followups` list in `report.json`. Leave the advisors' existing scores, verdicts and text as they are: the script applies revisions on top, so the original assessment stays visible.

```json
{
  "number": 1, "date": "YYYY-MM-DD",
  "asked": "the founder's message",
  "findings": [{"finding": "", "status": "Supported | Contradicted | Unverified | New", "source": "", "url": ""}],
  "not_found": [""],
  "responses": ["the advisors' json objects, unchanged"],
  "takeaways": ["what the founder should now do or find out, most important first"],
  "views_differ": "only if the difference between advisors changed: how the views now differ"
}
```

Run `build_report.py` as the panel-report skill describes and republish to the same artifact. In chat, give what was found, what moved (scores, verdicts, recommendation) and the takeaways, and say that another follow-up is welcome.

If a follow-up leaves all three verdicts the same and the report has no case against the consensus yet, offer the dissent step from the cross-review skill. Don't run it unasked.
