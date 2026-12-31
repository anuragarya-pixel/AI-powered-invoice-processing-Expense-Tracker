# How accurately does ExpenseIQ fill an invoice draft?

[Results](results/README.md) · [Counts by field](results/accuracy.csv) · [Checks by invoice](results/by-invoice.csv) · [Reference values](references.json)

Both paths use the app's [extract function](../server/ai.js) and [document reader](../server/reader.py). The local path runs Tesseract and JavaScript rules. Groq receives a rendered page image and the app's existing prompt. Neither path sees the reference answers. This measures end-to-end draft quality before a person edits the form.

## What the first local run found

Of 150 expected values, **12 matched, 129 were blank and 9 were wrong**. No invoice had all five fields correct. These numbers describe the original local extractor on this sample. They measure neither raw OCR character recognition nor Groq performance.

- **Vendor** was blank on all 30 invoices. The rule expects text such as `Supplier:`. Many of these sellers put their names in a letterhead without a label.
- **Tax** was wrong on three invoices and blank on the rest. For example, on `hold-04` the draft picked ₹1,102 as tax. That was the taxable amount. The tax was ₹132.24.
- **Date** matched on 10 invoices. No incorrect date reached the draft. The other 20 dates were blank.

The first change worth testing is a fallback for unlabeled seller names. Track the wrong count alongside accuracy so a new rule cannot hide extra false guesses. Keep a fresh set of vendors for a future test if these examples guide development.

## Run it on Windows

Use PowerShell in the top-level project folder containing `server`, `evaluation` and `requirements.txt`. The existing Windows launcher prepares the Python environment and bundled Node runtime. If it has already run here, skip the setup commands.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

### Check the reference answers

```powershell
.\.venv\Scripts\python.exe evaluation\run.py --review
```

Open the printed path to `uploads/expenseiq-eval/review.html` in a browser. It pairs each scan with its five reference values. Click the full-size link for fine print. This step downloads public scans from Hugging Face and checks their SHA-256 digests. No AI requests are made.

The five fields were visually transcribed by an AI assistant. Independent human verification is pending. Check all 30 before claiming human verification. Record any corrections in `references.json` with amounts and IDs as strings. After corrections, move the old results folder outside the project, rerun both methods and document who reviewed the labels and when.

### Complete the Groq column

The supplied local baseline is ready to compare. You can run Groq without installing Tesseract. A local terminal cannot read your hosted Streamlit secrets. Add the following line with your own [Groq key](https://console.groq.com/keys) to the project's private `.env` file. Keep any existing settings.

```dotenv
GROQ_API_KEY=replace_with_your_key
```

Only use the following commands if you agree to send the selected public scans to Groq. They contain business contact and payment information. Requests consume quota and may cost money. The first command tries one invoice. Check that it succeeds before running the second.

```powershell
.\.venv\Scripts\python.exe evaluation\run.py --groq --one
.\.venv\Scripts\python.exe evaluation\run.py --groq
```

The default model matches ExpenseIQ (`qwen/qwen3.8-27b`). If needed, set `GROQ_MODEL` to an available model supporting image input and JSON responses. Each new invoice uses one API call. Successful responses are cached, including the first test. To resume after a quota error, wait for quota and rerun the same command. For a fresh model run, remove only the corresponding cached `groq-*.json` drafts under `uploads/expenseiq-eval/`.

### Reproduce local OCR

Install [Tesseract](https://tesseract-ocr.github.io/tessdoc/Installation.html) with English language data. Ensure its installation folder is on PATH and reopen PowerShell. Check that `eng` appears, then run the batch.

```powershell
tesseract --list-langs
.\.venv\Scripts\python.exe evaluation\run.py
```

If local OCR stops on a scan, run `.\.venv\Scripts\python.exe evaluation\run.py --resume` to reuse completed local drafts. A normal local run processes every invoice again.

The packaged baseline used Linux, Tesseract 5.5.0 with English data, Python 3.12, Pillow 13.0.0 and pypdfium2 5.13.0. OCR results can vary by platform and language data. On macOS or Linux, use `.venv/bin/python evaluation/run.py` with the same flags. For a standalone Node 24 setup with the Python environment activated, use `node --env-file-if-exists=.env evaluation/run.cjs` and optionally `--groq`. Run scoring tests with `node --test evaluation/check.cjs`.

## How the scores work

- The seller is the invoicing business. Use the bill number with its prefix, punctuation and leading zeros. Ignore letter case and normalize whitespace. Dates use the issue date in YYYY-MM-DD format.
- Use the printed combined GST or sum the invoice-level CGST and SGST. On `hold-07` the printed combined figure differs by one paisa from the sum of the rounded components. Use the printed figure. Total means the final rounded amount payable on this bill, excluding previous balances. Compare money in paise.
- Each field has 30 checks. Missing values and wrong values both reduce accuracy. Overall field accuracy divides all matches by 150. An invoice passes only if all five fields match.
- A failed download or API call stops the run. The previous complete report stays in place. A one-invoice test never replaces it. Each complete run checks that the two methods use the same references, scoring code and extractor source.
- Publish only the project README and `evaluation/`. The results folder contains the Markdown report, two CSVs and method JSON files with statuses in reference order. The JSON column order is vendor, invoice number, date, tax and total. A full Groq run adds `groq.json`. Keep `.env`, `.streamlit/secrets.toml` and `uploads/` private. No database or app rebuild is required.

## Sample and attribution

The [Real Indian Pharmacy Invoices dataset](https://huggingface.co/datasets/rajdeepsingh67/indian-pharmacy-invoices/tree/f839f1440dbc4ac688d93730a81c1d4d27494c78) by rajdeepsingh67 provides upright images and medicine-line annotations. It credits the [Medical Bills Dataset](https://www.kaggle.com/datasets/dhruvasingh/medical-bills-dataset) by dhruvasingh, from the [Roboflow docparse project](https://universe.roboflow.com/otb-lu8tk/docparse-ewrjc). The source images and this derived reference file are shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project adds five fields per scan and standardizes dates and monetary values. The original images are downloaded on demand.

The sample contains 25 holdout and five development images. From the 33 holdout images, we excluded ambiguous IDs (`10`, `21`, `28`), partial purchase records (`13`, `14`), a patient receipt (`17`) and delivery slips (`30`, `42`). We added the first five development images in ID order. Selection preceded scoring. Natural variations include handwritten marks, faded print and slightly blurred scans such as `hold-48` and `hold-52`. There are no generated images or added distortions.

This small sample includes repeated layouts and one regional pharmacy context. It cannot establish accuracy for other industries, currencies, digital PDFs or all invoices. The upstream medicine-line scores use a different task and cannot be compared with these results.
