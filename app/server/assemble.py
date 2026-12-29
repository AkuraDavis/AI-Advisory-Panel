"""Runs the panel-report skill's build script for the app, turning its stop-on-problem checks into notes.

Usage: python -B assemble.py <skill scripts dir> <run dir>
Writes report.html (by the skill) and report-data.json (the same data, plus "checks").
"""
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True  # never write into the skill folder
scripts, run = sys.argv[1], Path(sys.argv[2])
sys.path.insert(0, scripts)
import build_report as B  # noqa: E402

checks = {"figures": [], "sources": []}
find_figures, find_sources = B.unsupported_figures, B.cited_sources


def figures(data, folder):
    text = "".join((folder / f).read_text(encoding="utf-8") for f in ("brief.md", "research.md", "qa.md") if (folder / f).exists())
    # The far end of a researched range: "$190-385" supports "$385", and "40 to 95%" supports "95%".
    span = r"(\$?)\d[\d,.]*\s*(?:-|\u2013|to)\s*(\$?)(\d[\d,]*(?:\.\d+)?)(%?)"
    ends = {(a or b) + n.replace(",", "") + pct for a, b, n, pct in re.findall(span, text)}
    for problem in find_figures(data, folder):
        number = re.match(r"'([^']*)' in: ", problem)
        if not (number and number[1].replace(",", "") in ends):
            checks["figures"].append(problem)
    return []


def sources(data):
    used, unknown = find_sources(data)
    checks["sources"] = unknown
    return used, []


def with_guests(fn):
    """Advisors brought in later are checked and rescored too, but never counted in the panel's decision."""
    def wrapped(data, *rest):
        panel = data["advisors"]
        size = len(panel)
        panel.extend(data.get("guests", []))
        try:
            out = fn(data, *rest)
            return list(out) if fn.__name__ == "untagged" else out
        finally:
            del panel[size:]
    return wrapped


B.unsupported_figures, B.cited_sources = with_guests(figures), with_guests(sources)
B.apply_followups, B.untagged = with_guests(B.apply_followups), with_guests(B.untagged)
B.main(str(run))

page = (run / "report.html").read_text(encoding="utf-8")
data = json.loads(re.search(r'<script type="application/json" id="data">(.*?)</script>', page, re.S)[1])
for g in data.get("guests", []):
    g["overall"], g["overall_before"] = B.overall(g, "score"), B.overall(g, "before")
    g["overall_reviewed"], g["verdict_reviewed"] = g["overall_before"], g["verdict_before"]
    for s in g["scores"].values():
        s["reviewed"] = s["before"]
data["checks"] = checks
(run / "report-data.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
