---
name: cross-review
description: Passes each advisor's assessment to the other two, who agree, partly agree or dispute its main points from their own viewpoint and may revise their scores. Fourth stage of the business advisory panel. Use after advisor-review has produced three separate assessments, or when the user wants one advisor's point checked by the others.
---

# Cross-review

One structured pass of peer feedback. It tests each advisor's points and shows the founder where advice is solid and where it depends on priorities. It is not a debate: no replies to replies, and no pressure to agree.

## Inputs
`runs/<run>/brief.md`, `research.md`, `qa.md` if present, and the three files in `reviews/`.

## Steps
1. From each assessment take the one or two points that most affect the founder's direction. Merge duplicates.
2. Give each advisor the other two assessments and that list. Resume the agent that wrote their assessment, otherwise start the same agent again and point it to its own assessment. Run them separately and in parallel. Advisors only read: they reply with their responses, revisions and solutions, and you save the files.
3. For every point raised by someone else, each advisor answers **Agrees**, **Partly agrees** or **Disputes**, with a short reason from their own priorities.
4. Each may revise a score or verdict only because of evidence or reasoning they had not weighed, and says which point moved them. How readily an advisor moves follows the pliability rating in its `voice.md`, where there is one. Original assessments stay unchanged.
5. For each point write a takeaway for the founder: what to do, or what to find out.
6. **Solutions, last.** Each advisor proposes how to fix each of their own concerns, plus any point from the others they now share. A solution is a concrete change the founder can make, drawing on the research: a competitor to match or avoid, a channel, a pricing structure, a partner type, a narrower customer. Each says what it is based on. Where nothing in the brief or research supports a fix, say what the founder needs to find out first.

The writing, number and citing rules in the advisor-review skill apply. Each response, revision reason, solution and dissent point ends with a tag, using only the writer's own source IDs.

## Dissent when all three agree
If the three final verdicts are identical, after solutions:
1. Start `panel-chair` to write `dissent-brief.md`.
2. Start the reserve advisor from `panel.md` with that brief, the research and the three assessments. It argues the assigned direction as a stress test.
3. It replies with the following, which you save as `reviews/dissent.json`: `{"advisor":"","consensus":"","case":"","points":["..."],"would_prove_it":"","conviction":"how far the advisor itself believes this case: low | medium | high"}` under the same writing and number rules.

The dissent is not scored and does not change the recommendation. If the three differ, skip this: the disagreement is already there.

## Output
Save `runs/<run>/cross-review.md`:

```markdown
# Cross-review: <working name> (simulated)

## <Topic>
**Raised by <advisor>:** <point>
- **<Advisor>, agrees / partly agrees / disputes:** <reason>
- **<Advisor>, agrees / partly agrees / disputes:** <reason>
**Takeaway:** <what the founder should do or find out>

## Suggested solutions
### <Advisor>
- **Concern:** <concern> **Solution:** <what to do> **Based on:** <research finding, competitor or claim>

## Revisions
| Advisor | Overall before → after | Verdict before → after | What moved them |
```
