# Advisory Panel

![The Advisory Panel app with a business idea typed in, ready to send to the panel chair](docs/banner.png)

A local web app that puts a business idea in front of a panel of AI advisors. A panel chair picks three, a researcher gathers evidence, each advisor reviews the plan on their own, they respond to each other, and you get a report with a recommendation and next steps.

It runs on your own PC and drives the [Claude Code](https://code.claude.com) you have installed.

## Read this first

- **The advisors are simulations.** Each is an AI modelled on a real person's published work. None of them has seen your idea, written anything here, endorsed this project or has any connection with it. Nothing in a report is their opinion, words or investment interest. See the full [disclaimer](DISCLAIMER.md).
- **It is not professional advice.** Scores, research and recommendations can be wrong. Check anything important at its source, and get legal, financial or tax advice from a qualified person.
- **Your plan leaves your PC.** It is sent to Anthropic through your Claude Code sign-in, and research sends web searches. The working name and your pitch text are withheld from the research step, but do not enter anything you cannot share.
- **It uses your plan's limits.** A full run starts many agents. In testing, one run used roughly a tenth of a 5-hour window, and yours may differ. The app shows your current usage.
- **Terms are your responsibility.** Check that the way you use it fits [Anthropic's terms for Claude Code](https://code.claude.com/docs/en/legal-and-compliance). This project is independent and is not made or endorsed by Anthropic.

## What you get

- A panel of three advisors from a bench of fifteen, which you can change before the run starts
- Independent reviews with scores for problem, market, business model, moat, go-to-market and execution
- A cross-review where advisors agree with or dispute each other's points
- A report with a panel recommendation and action plan, and a separate research report with sources, both exportable to PDF
- Follow-ups: ask the panel or a named advisor, bring in another advisor, send the researcher to check something, and answer the advisors' questions

## The advisors

Each persona is modelled on the published work of the person named. None of them is involved in or endorses this project.

| Advisor | Specialty | Rely on for |
|---|---|---|
| Bill Gates (simulated) | Software platforms and technical strategy | Platform risk, technical architecture and defensibility, standards, switching costs, building versus buying |
| Jason Lemkin (simulated) | B2B SaaS sales and recurring revenue | First customers, founder-led sales, sales hiring, churn, recurring revenue |
| April Dunford (simulated) | Product positioning | Who the best-fit customer is, competitive alternatives, market category, how to describe the product |
| Patrick Campbell (simulated) | Subscription pricing and retention | Pricing models, value metrics, willingness to pay, packaging, churn and expansion |
| Rand Fishkin (simulated) | Audience research and marketing | Finding where buyers pay attention, marketing channels, search and social dependence, growing without venture money |
| Melanie Perkins (simulated) | Product-led growth and product simplicity | Self-serve onboarding, ease of use, narrow first market, freemium-style growth |
| Aileen Lee (simulated) | Seed-stage venture readiness | Whether the idea suits venture funding, evidence expected at each stage, team building |
| Reid Hoffman (simulated) | Network effects and scaling | Marketplaces, network effects, distribution advantage, when speed is worth its cost |
| Paul Graham (simulated) | Early-stage demand and founding | Whether anyone really wants it, finding first users, what to build first |
| Mark Cuban (simulated) | Sales and bootstrapping | Selling without outside money, competing with incumbents, founder preparation |
| Warren Buffett (simulated) | Durable advantage and business economics | Moats, pricing power, cash generation, downside and liability |
| Barbara Corcoran (simulated) | Founder capability and sales culture | Founder resilience, team roles, hiring, service businesses and real estate |
| Daymond John (simulated) | Brand building on a small budget | Branding, community, lean marketing, distribution partnerships |
| Lori Greiner (simulated) | Consumer products and retail | Physical products, demonstration, retail, manufacturing margin, patents |
| Arlan Hamilton (simulated) | Underserved markets | Overlooked customers, founder fit with the community served, getting by without big rounds |

A **panel chair** picks the three and the reserve, and directs follow-ups. A neutral **researcher** gathers the evidence they all work from.

## Add your own advisor

The easiest way is to open the project folder in Claude Code and ask:

> Add a new advisor to the panel modelled on [their name]. Create their agent file and roster row following the existing ones, then build their knowledge.

To do it by hand:

1. Pick an ID of two or more lowercase words joined by hyphens, such as `jane-doe`. The app shows it as "Jane Doe".
2. Copy a file in `.claude/agents/` to `.claude/agents/jane-doe.md`. Change the name, description, specialty, profile and published advice. Under `## Weights`, give all six categories a number, totalling 100.
3. Add a row for `jane-doe` to the table in `.claude/skills/advisor-review/roster.md`.
4. In Claude Code, say "Build knowledge for Jane Doe". This runs the **advisor-knowledge** skill.
5. Reload the app.

The **advisor-knowledge** skill (`.claude/skills/advisor-knowledge/`) researches the person's public work and writes three files in `.claude/knowledge/jane-doe/`: `sources.md` (summaries with links), `positions.md` (where they stand and whether it changed) and `voice.md` (how they write and what persuades them). It writes summaries only, with no copied passages or quotations, and checks the files with a script. Use it again to add a link or document you have, or to refresh an advisor. It uses your plan's limits.

Model advisors only on public figures' public business work, and read the [disclaimer](DISCLAIMER.md) first.

## Requirements

- Windows 10 or 11
- [Node.js](https://nodejs.org) 22 or newer is recommended
- [Python](https://www.python.org) 3, available as `python`
- Microsoft Edge, used to make the PDFs
- Claude Code, installed with the native installer and signed in to your own account

No API key is needed, and the app never reads your sign-in token.

## Run it

```powershell
git clone <this repository>
```

```powershell
cd <folder>/app
```

```powershell
npm install
```

```powershell
npm start
```

Open the address printed in the terminal. It carries a one-time token, so use that full link. Press Ctrl+C to stop.

## Settings

All are optional environment variables.

| Variable | Purpose | Default |
|---|---|---|
| `PANEL_PORT` | Port to listen on | `4317` |
| `PANEL_CLAUDE_PATH` | Path to the Claude Code program | found automatically |
| `PANEL_PYTHON` | Python program to use | `python` |
| `PANEL_EDGE` | Path to Microsoft Edge | found automatically |

## Security

- The server listens on `127.0.0.1` only, checks the Host and Origin of every request and requires a new token each launch.
- Advisors and the chair can only read files. The researcher can only search and read the web. The app writes every file itself.
- The page loads no outside scripts, fonts or images.

## Where things are

| Path | Contents |
|---|---|
| `app/` | The server, the web screen and the tests |
| `.claude/agents/` | The advisors and the panel chair |
| `.claude/knowledge/` | Summaries of each advisor's public material, with links |
| `.claude/skills/` | The rules for each stage of a panel |
| `runs/` | Created on first use. Your pitches and reports. Ignored by git |

You can also use the panel inside Claude Code without the app: open the project folder and ask it to run the panel on your idea.

## Development

```powershell
npm test
```

```powershell
npm run check
```

Run these from `app/`. The tests use a stand-in for Claude Code, so they use none of your plan. They still need Python and Edge.

## Advisors and removal requests

The advisor summaries are written in this project's own words and link to the original public sources. If you are one of the people an advisor is modelled on, or represent one, and have a concern or want them changed or removed, please open an issue. See the [disclaimer](DISCLAIMER.md).

## Licence

[MIT](LICENSE). The licence covers this project's code and text. It grants no rights to any person's name or likeness, or to the material linked as sources.
