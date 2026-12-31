"""Use the Node and Python runtimes already installed by Start-ExpenseIQ.cmd."""
import html
import json
import os
from pathlib import Path
import subprocess
import sys

import nodejs_wheel

ROOT = Path(__file__).resolve().parents[1]
NODE = Path(nodejs_wheel.__file__).parent / ("node.exe" if os.name == "nt" else "bin/node")


def review():
    """Show source scans beside the reference fields without hosting them."""
    refs = json.loads((ROOT / "evaluation/references.json").read_text(encoding="utf-8"))
    page = ROOT / "uploads/expenseiq-eval/review.html"
    cards = []
    for row in refs:
        doc = html.escape(row["id"])
        fields = "".join(
            f"<dt>{html.escape(k)}</dt><dd>{html.escape(v)}</dd>"
            for k, v in row.items() if k not in {"id", "sha256"}
        )
        cards.append(f'<article><aside><h2>{doc}</h2><dl>{fields}</dl>'
                     f'<a href="{doc}.jpg" target="_blank">View full size</a></aside>'
                     f'<img loading="lazy" alt="{doc}" src="{doc}.jpg"></article>')
    page.write_text("""<!doctype html><html lang="en"><meta charset="utf-8">
<title>ExpenseIQ | Reference review</title><style>
body{font:16px/1.45 system-ui;background:#eef2f5;color:#142941;margin:3%}
article{display:grid;grid-template-columns:22% 78%;background:white;margin:24px 0}
aside{padding:0 16px;position:sticky;top:0;align-self:start}img{width:100%}
dt{color:#326479;font-size:14px}dd{margin:0 0 16px;font-weight:600}
@media(max-width:760px){article{display:block}aside{position:static}}
</style><h1>ExpenseIQ · Check the reference fields</h1>
<p>Compare the seller, bill number, issue date, combined GST and final payable total.
Record any corrections in evaluation/references.json. Keep this page and the scans private.</p>
""" + "".join(cards) + "</html>", encoding="utf-8")
    print("Open this local file in your browser", page)


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["--review"]:
        args = ["--download"]
    command = [str(NODE), "--env-file-if-exists=.env", "evaluation/run.cjs", *args]
    status = subprocess.run(command, cwd=ROOT, env={**os.environ, "EXPENSE_PYTHON": sys.executable})
    if status.returncode == 0 and sys.argv[1:] == ["--review"]:
        review()
    sys.exit(status.returncode)
