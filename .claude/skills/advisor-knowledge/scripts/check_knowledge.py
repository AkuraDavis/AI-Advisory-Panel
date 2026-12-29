"""Check an advisor's knowledge files against SPEC.md.

Usage: python check_knowledge.py <agent> [--init]
--init writes the empty framework for any of the three files that doesn't exist.
"""
import re
import sys
from pathlib import Path

TOPICS = ["Pricing", "Raising money", "Equity", "Partners and co-founders", "Hiring and team", "Work policies",
          "Niche and market choice", "Product and MVP", "Sales and go-to-market", "Marketing and brand",
          "Competition and defensibility", "Growth and profitability", "Failure and pivoting", "Customer retention",
          "AI and technology", "Legal and IP", "Other"]
VOICE = ["Register", "How they open an assessment", "How they question", "What they challenge first",
         "Temperament", "What changes their mind", "Avoid"]
FIELDS = ["Type", "Relation", "Published", "Accessed", "Link", "Read", "Topics"]
ROOT = Path(__file__).resolve().parents[3] / "knowledge"


def init(folder):
    head = "Status: empty\nUpdated: never\n\n"
    bodies = {
        "sources.md": "# Sources\n\n" + head,
        "positions.md": "# Positions\n\n" + head + "".join(f"## {t}\nNo public position found.\n\n" for t in TOPICS),
        "voice.md": "# Voice\n\n" + head + "".join(f"## {s}\n\n" for s in VOICE),
    }
    folder.mkdir(parents=True, exist_ok=True)
    for name, body in bodies.items():
        if not (folder / name).exists():
            (folder / name).write_text(body, encoding="utf-8")


def sections(text, marker):
    parts = re.split(rf"^{marker} (.+)$", text, flags=re.M)
    return list(zip(parts[1::2], parts[2::2]))


def check(folder):
    problems, texts = [], {}
    for name in ("sources.md", "positions.md", "voice.md"):
        f = folder / name
        if not f.exists():
            problems.append(f"{name}: missing")
            continue
        texts[name] = f.read_text(encoding="utf-8")
        if not re.search(r"^Status: (empty|partial|complete)$", texts[name], re.M):
            problems.append(f"{name}: no 'Status: empty|partial|complete' line")
        for quoted in re.findall(r'["“]([^"“”\n]+)["”]', texts[name]):
            if len(quoted.split()) > 8:
                problems.append(f"{name}: looks like a quotation, summarise instead: {quoted[:60]}...")
    if problems:
        return problems

    ids = []
    for title, body in sections(texts["sources.md"], "##"):
        sid = title.split(":")[0]
        if not re.fullmatch(r"S\d{3}", sid):
            problems.append(f"sources.md: heading '{title}' needs an ID like S001")
            continue
        if sid in ids:
            problems.append(f"sources.md: {sid} used twice")
        ids.append(sid)
        for field in FIELDS:
            if not re.search(rf"^- {field}: \S", body, re.M):
                problems.append(f"{sid}: no {field}")
        for heading in ("Core thesis", "Key takeaways"):
            if f"### {heading}" not in body:
                problems.append(f"{sid}: no '{heading}'")

    for name in ("positions.md", "voice.md"):
        for cited in sorted(set(re.findall(r"\bS\d{3}\b", texts[name]))):
            if cited not in ids:
                problems.append(f"{name}: cites {cited}, which is not in sources.md")

    for topic, body in sections(texts["positions.md"], "##"):
        for label, stance in sections(body, "###"):
            need = ["Stance", "Sources"] + (["As of", "Basis"] if label == "Current" else ["Held until", "Changed"])
            for field in need:
                if not re.search(rf"^- {field}: \S", stance, re.M):
                    problems.append(f"positions.md {topic} / {label}: no {field}")

    if "Status: empty" not in texts["voice.md"]:
        for trait in ("Pliability", "Bullishness", "Risk appetite"):
            m = re.search(rf"^- {trait}: (unrated|[1-5])\b(.*)$", texts["voice.md"], re.M)
            if not m:
                problems.append(f"voice.md: {trait} needs 1-5 or unrated")
            elif m[1] != "unrated" and len(re.findall(r"S\d{3}", m[2])) < 2:
                problems.append(f"voice.md: {trait} needs two sources on its line")
    return problems


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    target = ROOT / sys.argv[1]
    if "--init" in sys.argv:
        init(target)
    found = check(target)
    print("\n".join(found) if found else f"{sys.argv[1]}: OK")
    sys.exit(1 if found else 0)
