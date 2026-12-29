---
name: pitch-intake
description: Turns a founder's free-form business, product or software pitch into a structured brief that separates claims, assumptions and gaps. First stage of the business advisory panel. Use when a pitch needs to be captured before research or advisor review, including when the user just describes an idea and asks whether it is viable.
---

# Pitch intake

Turn the founder's pitch into a brief that the researcher and three advisors can all work from. They only see this brief, so anything lost or embellished here distorts every later judgment.

## Steps

1. Read the whole pitch, plus any files or links the founder supplied.
2. Sort what you find into three kinds, and keep them apart:
   - **Claimed**: the founder said it. Keep numbers and wording as given.
   - **Assumed**: you filled it in so the panel has something to work with. Say why.
   - **Missing**: an advisor would need it and it isn't there.
3. Check the essentials: who has the problem, what is being sold, who pays and how, what stage it is at, and what the founder wants (funding direction, an MVP decision, or feedback).
4. If who has the problem or what is being sold is unclear, ask before going on, at most three questions. Research on the wrong product is wasted. For other gaps, record them as missing and continue, because advisors finding holes is part of the exercise.
5. Don't judge, improve or sell the idea. That is the panel's job.
6. Save the brief to `runs/<YYYY-MM-DD>-<short-slug>/brief.md` and show the founder a short summary so they can correct it.

## Brief format

```markdown
# <Working name>
**In one sentence:** <product> for <customer> who <problem>.
**Type:** <software / physical product / service / marketplace / other> | **Stage:** <idea / prototype / revenue>
**The ask:** <what the founder wants from the panel>

## Original pitch
<verbatim>

## Problem and customer
## Solution
## Business model
## Go-to-market
## Competition and advantage
## Team and resources

## Assumptions
- <assumption>: <why>

## Missing
- <gap>: <why an advisor would care>

## Research questions
- <specific, checkable question for market-research>
```

Under each topic heading, mark every line **Claimed** or **Assumed**. Write "Not stated" rather than leaving a heading empty.

Research questions should test the founder's claims, not just describe the industry. "Do independent gyms pay more than $50 a month for scheduling software?" is useful; "What is the fitness market?" is not.
