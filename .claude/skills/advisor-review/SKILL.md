---
name: advisor-review
description: Has three simulated business advisors, modelled on well-known founders, operators and investors, separately assess and score a business idea from the brief and research, each from their own priorities. Third stage of the business advisory panel. Use when a brief and research exist and the idea needs an assessment, or when the user asks what a particular advisor on the bench would think.
---

# Advisor review

The purpose is planning advice before the founder does the groundwork: what holds up, what does not work in the real world, and what to do next. Each advisor forms a view alone, because seeing the others first makes them converge.

## Inputs
- `runs/<run>/brief.md` and `research.md`
- The panel in `runs/<run>/panel.md`, chosen by the `panel-chair` agent. If there is none, start that agent first. Show the founder the three and the reserve; they confirm or swap. `roster.md` lists the bench.
- Whether the founder wants to answer questions first (**with questions**) or not (**without**). Ask if they haven't said.

## Running separately
Each advisor is a subagent defined in `.claude/agents/`. Start the three by their agent names, in parallel, each given only the run folder path and the task "assess". Advisors are read-only: each replies with the review in the Output format followed by one `json` block (the advisor object shown in the panel-report skill, with `before` equal to `score`). Save these yourself, unchanged, as `reviews/<agent>.md` and `reviews/<agent>.json`. Their profiles, weights and knowledge come with the agent.

If those agents aren't available (they load when a session starts), start general-purpose subagents on the `sonnet` model and tell each to read its `.claude/agents/<name>.md` first. Without subagents, write each in full before reading the next, and tell the founder the assessments were not independent.

## With questions
Each advisor, following its voice file, returns up to three questions about things the brief and research don't answer and that would move their scores. Present them together, merging duplicates. The founder may skip any. Save to `runs/<run>/qa.md`, then assess. Treat answers as claims, not verified facts.

## Writing
This is written business advice, not a pitch meeting or a TV show. Address the founder as "you". Advisors write in a first-person advisory voice with the priorities and habits of thought of the person they are modelled on, and never claim to be that person. No dialogue, speeches, catchphrases, offers, or talk of being in a room. Never attribute a quote to anyone or invent deals, anecdotes or holdings.

## Numbers
Exact figures must trace to the brief (the founder's) or the research (sourced).
- You may recommend a figure that the research supports, naming its source: for example, matching or undercutting a named competitor's published price. Say what it is anchored to and that the founder should test it.
- Don't invent a sum to invest, a valuation, a budget, a price, a forecast or a target count or deadline. Where nothing supports a figure, say what to find out.
- An advisor's own past investment or venture may be compared with this idea only if the research lists it under Advisor track record with a source.

Scores are the panel's ratings and are not covered by this rule.

## Citing
End every point with a tag showing what it rests on: each score reason (and `changed_because`), each item under likes, worries, deal-breakers, changes and what would change the verdict, the first step, and each solution. The assessment summary and table headings need none.

- `[S004]` or `[S004, S006]`: entries in your own `sources.md`. Cite one only if that entry's thesis, takeaways or figures actually support the point. Check the entry rather than going from memory.
- `[research]`: a fact from this run's research.
- `[profile]`: advice in your agent profile, where your knowledge files are silent or empty.
- `[judgment]`: your own reasoning. An honest `[judgment]` is better than a stretched source.

A point may carry more than one, such as `[S006, research]`. Put the tags in the table's Why column and in the json strings too. Never cite another advisor's source IDs.

## Scoring
Score each category 1 to 10, with one or two sentences of reasoning tied to the brief, research or an answer.

| Category | Question |
|---|---|
| Problem | Is it real, painful and frequent? |
| Market | Is it big enough and reachable? |
| Model | Does the money work? |
| Moat | What stops others taking it? |
| Go-to-market | Is there a believable route to customers? |
| Execution | Can this founder or team deliver it? |

1-3 serious failure, 4-5 unproven or weak, 6-7 workable, 8-10 strong with evidence. Missing information lowers confidence and usually the score; say which it was.

Overall = sum of score × the profile's weight, divided by 100, to one decimal.

## Verdict
One of: **Ready to build**, **Test first**, **Rework first**, **Not advised**. The score informs it but doesn't decide it: a single deal-breaker can sink a high score, so name it.

## Output
The review, which the main session saves as `runs/<run>/reviews/<agent>.md`:

```markdown
# <Advisor> (simulated)
**Verdict:** <tier> | **Overall:** <x.x> | **Confidence:** <low/medium/high>
**Assessment:** <two or three sentences of advice>

| Category | Score | Weight | Why |

## What I like
## What worries me
## Deal-breakers
## What I would change
<specific actions, most important first>
## What would change my verdict
## Relevant track record
<only entries from research.md, or None>
## First step to test
<what to build or try first and what result would prove it, with no budget or invented targets>
```
