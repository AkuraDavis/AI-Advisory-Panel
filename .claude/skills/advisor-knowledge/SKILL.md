---
name: advisor-knowledge
description: Researches and adds knowledge to a business panel advisor - summarised public sources, dated positions and a voice profile. Use when the user wants to build, expand, update or check an advisor's knowledge, hands over an article, talk, book or link for an advisor, or asks what an advisor's files contain.
---

# Advisor knowledge

Fill `.claude/knowledge/<agent>/` following `.claude/knowledge/SPEC.md`. Read the spec first. Run this in the main session: advisor subagents can't write.

## Choose the job
- **Build:** an advisor with empty files.
- **Add:** the user supplies a link, file or text. Add it to `sources.md`, then revise any position or voice line it affects.
- **Refresh:** look for material newer than the latest entry, and for changed stances.

Name the advisor and job before starting. One advisor at a time unless the user asks for several.

## Build
1. Search for their own writing, books, talks and long interviews, then deals and company announcements. Cover the topics in the spec, and search each thin topic by name.
2. Open the pages rather than relying on search snippets, and set `Read:` honestly. For a book you can't read, record a publisher or author summary as `secondhand summary`.
3. Write `sources.md`. Aim for 12 to 20 good entries spread across topics and years; fewer good ones beat many thin ones.
4. Derive `positions.md`. For each topic, check whether older and newer sources disagree before calling the stance settled. Record a change only when the sources show one.
5. Derive `voice.md` from interviews and their own writing. A temperament rating needs at least two sources; otherwise write `unrated`.
6. Run `python <this skill>/scripts/check_knowledge.py <agent>` and fix what it reports.

## Report
Tell the user how many sources were added and how they were read, which topics have no position, any change of stance found, and any conflict between sources. Ask them to fill gaps: they may have books or talks you couldn't reach.

## Limits
Summaries only: no copied passages or quotations. Don't add paywalled text the user hasn't supplied. Don't record anything about private life or politics. If research suggests an advisor conflicts with the bench's political exclusion, tell the user instead of deciding.
