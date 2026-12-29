---
name: pitch-panel
description: Runs a business advisory panel on a business, product or software idea - intake, neutral market research, three simulated advisors, their cross-review, and a report artifact. Use whenever the user pitches an idea, asks whether a business plan or product is viable, wants planning advice, advisor or investor-style feedback before doing the groundwork, or says "run the panel", even if they don't name this skill.
---

# Advisory panel

Help a founder decide what to do before doing the groundwork. This is business advice, not a simulated show. Each stage is its own skill. Invoke them in order with the Skill tool and let each one's instructions govern its stage.

## Before starting
Settle these together, in one message, skipping anything the founder already said:
- **Questions:** whether the advisors may ask them questions before assessing.
- **Panel:** any advisors they already want. Otherwise `panel-chair` chooses after intake.
- **Research depth:** standard unless they want a screen or deep diligence.

If they said to just run it, choose for them and say what you chose.

## Stages
After stage 1, start the `panel-chair` agent. It writes `panel.md` with three advisors and a reserve. Show the founder and let them swap before stage 2, because research covers each advisor's track record. If the three final verdicts match, the reserve argues the other side during stage 4.

| # | Skill | Produces in `runs/<run>/` |
|---|---|---|
| 1 | `pitch-intake` | `brief.md` |
| 2 | `market-research` | `research.md` |
| 3 | `advisor-review` | `qa.md` (with questions), `reviews/` |
| 4 | `cross-review` | `cross-review.md`, and `reviews/dissent.json` if unanimous |
| 5 | `panel-report` | `report.json`, `report.html`, the artifact |

Say in a line when each stage finishes, with anything the founder should know, such as a claim the research contradicted. Don't pause for approval between stages; stop only where a stage needs the founder (unclear product or customer, advisor questions).

## After the report
Invite follow-ups: a topic, number, company or claim to research, a concern to dig into, or an advisor's point to push back on. Use the `follow-up` skill for each.

## Continuing a run
- If a run folder already has some outputs, resume at the first missing one.
- For a revised pitch, start a new run folder so the two reports can be compared, and tell the panel what changed.
- For a different panel on the same pitch, reuse the brief and research.
