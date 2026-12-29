"""Build report.html from report.json: compute overall scores and the panel decision, then fill the template.

Usage: python build_report.py <run_dir>
"""
import html
import json
import re
import sys
from collections import Counter
from pathlib import Path

CATS = ["problem", "market", "model", "moat", "gtm", "execution"]
VERDICTS = ["Ready to build", "Test first", "Rework first", "Not advised"]
SPLIT = "Rework first"
KNOWLEDGE = Path(__file__).resolve().parents[3] / "knowledge"
TAG = r"(?:S\d{3}|research|profile|judgment)"
CITE = re.compile(r"\[(" + TAG + r"(?:\s*,\s*" + TAG + r")*)\]")
LISTS = ("likes", "worries", "deal_breakers", "changes", "would_change_verdict")


def source_index(name):
    """ID -> title and link for every entry in an advisor's sources.md."""
    f = KNOWLEDGE / name.lower().replace(" ", "-") / "sources.md"
    index, current = {}, None
    for line in f.read_text(encoding="utf-8").splitlines() if f.exists() else []:
        head = re.match(r"## (S\d{3}):\s*(.*)", line)
        if head:
            current = index[head[1]] = {"title": head[2], "url": ""}
        elif current is not None and line.startswith("- Link:"):
            current["url"] = line[len("- Link:"):].strip()
    return index


def advisor_text(data):
    """(writer, text) for every piece of advisor writing that may carry citations."""
    for a in data["advisors"]:
        for k in ("assessment", "first_step") + LISTS:
            for text in strings(a.get(k)):
                yield a["name"], text
        for s in a["scores"].values():
            for text in strings([s.get("why"), s.get("changed_because")]):
                yield a["name"], text
        for text in strings([[s.get("solution"), s.get("based_on")] for s in a.get("solutions", [])]):
            yield a["name"], text
    for c in data.get("cross_review", []):
        for r in c.get("responses", []):
            yield r["advisor"], r["comment"]
    for u in data.get("followups", []):
        for r in u.get("responses", []):
            for text in strings([r.get("answer"), [v.get("why") for v in r.get("revisions", [])], r.get("solutions")]):
                yield r["advisor"], text
    x = data.get("challenge") or {}
    for text in strings([x.get("case"), x.get("points"), x.get("would_prove_it")]):
        yield x.get("advisor", ""), text


def cited_sources(data):
    """Look up every cited ID. Returns the sources used per advisor and any unknown IDs."""
    used, unknown, indexes = {}, [], {}
    for name, text in advisor_text(data):
        index = indexes.setdefault(name, source_index(name))
        for group in CITE.findall(text):
            for tag in re.findall(r"S\d{3}", group):
                if tag in index:
                    used.setdefault(name, {})[tag] = index[tag]
                else:
                    unknown.append(f"{name} cites {tag}, which is not in their sources.md: {text}")
    return used, unknown


def untagged(data):
    for a in data["advisors"]:
        points = [a.get("first_step")] + [p for k in LISTS for p in a.get(k, [])]
        points += [s.get("why") for s in a["scores"].values()]
        for text in points:
            if text and not CITE.search(text):
                yield f"{a['name']}: {text}"
    for u in data.get("followups", []):
        for r in u.get("responses", []):
            for text in [r.get("answer")] + [v.get("why") for v in r.get("revisions", [])] + r.get("solutions", []):
                if text and not CITE.search(text):
                    yield f"{r['advisor']}: {text}"


def overall(advisor, key):
    total = sum(advisor["scores"][c][key] * advisor["weights"][c] for c in CATS)
    return int(total / 10 + 0.5) / 10  # round halves up, one decimal


NUMBER = re.compile(r"\$?\d+(?:,\d{3})*(?:\.\d+)?%?")


def panel_verdict(verdicts):
    verdict, votes = Counter(verdicts).most_common(1)[0]
    if votes == 3:
        return verdict, "All three agree.", votes
    if votes == 2:
        return verdict, "Two of three agree.", votes
    return SPLIT, "The panel split three ways, which counts as Rework first.", votes


def apply_followups(data):
    """Apply each follow-up's revisions in order, keeping what came before visible."""
    by_name = {a["name"]: a for a in data["advisors"]}
    for u in data.get("followups", []):
        for r in u.get("responses", []):
            where = f"follow-up {u.get('number')}, {r.get('advisor')}"
            a = by_name.get(r.get("advisor"))
            if a is None:
                sys.exit(f"{where}: not one of the three advisors")
            for v in r.get("revisions", []):
                s = a["scores"].get(v.get("category"))
                if s is None or v.get("from") != s["score"] or not 1 <= v.get("to", 0) <= 10:
                    sys.exit(f"{where}: bad revision {v} (from must be the current score, to 1 to 10)")
                s["score"] = v["to"]
            new = r.get("verdict_to") or a["verdict"]
            if (r.get("verdict_from") or a["verdict"]) != a["verdict"] or new not in VERDICTS:
                sys.exit(f"{where}: verdict_from must be the current verdict, verdict_to one of {VERDICTS}")
            r["verdict_from"], r["verdict_to"] = a["verdict"], new
            a["verdict"] = new
        if u.get("views_differ"):
            data["dissent"] = u["views_differ"]


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for v in value.values():
            yield from strings(v)
    elif isinstance(value, list):
        for v in value:
            yield from strings(v)


def unsupported_figures(data, run):
    """Figures in advisor-written text that appear in neither the brief nor the research."""
    known = set()
    for name in ("brief.md", "research.md", "qa.md"):
        f = run / name
        if f.exists():
            known.update(n.replace(",", "") for n in NUMBER.findall(f.read_text(encoding="utf-8")))
    written = [data.get(k) for k in ("summary", "dissent", "action_plan", "cross_review", "challenge")]
    for a in data["advisors"]:
        written += [a.get(k) for k in ("assessment", "likes", "worries", "deal_breakers", "changes", "would_change_verdict", "first_step", "track_record", "solutions")]
        written += [[s.get("why"), s.get("changed_because")] for s in a["scores"].values()]
    for u in data.get("followups", []):
        written += [u.get("takeaways"), u.get("views_differ")]
        for r in u.get("responses", []):
            written += [r.get("answer"), [v.get("why") for v in r.get("revisions", [])], r.get("solutions"), r.get("still_open")]
    for item in written:
        for text in strings(item):
            if text.startswith("http"):
                continue
            for n in NUMBER.findall(CITE.sub("", text)):
                if n.replace(",", "") not in known:
                    yield f"{n!r} in: {text}"


def main(run_dir):
    run = Path(run_dir)
    data = json.loads((run / "report.json").read_text(encoding="utf-8"))
    advisors = data["advisors"]
    if len(advisors) != 3:
        sys.exit("report.json needs exactly three advisors")
    for a in advisors:
        if sum(a["weights"][c] for c in CATS) != 100:
            sys.exit(f"{a['name']}: weights must total 100")
        for c in CATS:
            s = a["scores"][c]
            s.setdefault("before", s["score"])
            if not all(1 <= s[k] <= 10 for k in ("score", "before")):
                sys.exit(f"{a['name']}: {c} score must be 1 to 10")
        a.setdefault("verdict_before", a["verdict"])
        if a["verdict"] not in VERDICTS or a["verdict_before"] not in VERDICTS:
            sys.exit(f"{a['name']}: verdict must be one of {VERDICTS}")
        a["overall_before"] = overall(a, "before")
        a["overall_reviewed"] = overall(a, "score")
        a["verdict_reviewed"] = a["verdict"]
        for c in CATS:
            a["scores"][c]["reviewed"] = a["scores"][c]["score"]

    first_verdict = panel_verdict([a["verdict"] for a in advisors])[0]
    apply_followups(data)
    for a in advisors:
        a["overall"] = overall(a, "score")

    bad = list(unsupported_figures(data, run))
    if bad:
        sys.exit("Figures not found in the brief or research:\n" + "\n".join(bad))

    used, unknown = cited_sources(data)
    if unknown:
        sys.exit("Unknown source IDs:\n" + "\n".join(unknown))
    data["cited"] = used
    missing = list(untagged(data))
    if missing:
        print(f"Warning: {len(missing)} points have no citation tag:\n" + "\n".join(missing))

    verdict, basis, votes = panel_verdict([a["verdict"] for a in advisors])
    if verdict != first_verdict:
        basis += f" Before the follow-ups it was {first_verdict}."
    data["decision"] = {
        "verdict": verdict,
        "basis": basis,
        "dissent": data.get("dissent", "") if votes < 3 else "",
    }

    template = (Path(__file__).parent.parent / "assets" / "report-template.html").read_text(encoding="utf-8")
    # "<" is escaped so no text in the data can close the script tag
    payload = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    page = template.replace("__TITLE__", html.escape(f"{data['name']} panel report"))
    page = page.replace("__REPORT_DATA__", payload)
    (run / "report.html").write_text(page, encoding="utf-8")
    print(f"Decision: {verdict} ({basis}) -> {run / 'report.html'}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
