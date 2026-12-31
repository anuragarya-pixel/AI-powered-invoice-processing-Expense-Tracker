# ExpenseIQ

ExpenseIQ turns a PDF or receipt photo into an editable INR expense. Review the draft, check the spending limit and save it for approval. Explore six months of spending and open the invoices behind each chart.

**Built with** React, JavaScript, Chart.js, Node.js, Express, PostgreSQL, node-postgres, Multer and Streamlit. Groq is the default AI provider. Gemini is also supported.

## Invoice extraction accuracy

[View the latest results](evaluation/results/README.md) · [Run the evaluation](evaluation/README.md)

The benchmark checks vendor name, invoice number, invoice date, combined GST and payable total on 30 public Indian pharmacy invoices. It measures what appears in the editable draft before corrections. The [field breakdown](evaluation/results/accuracy.csv) separates blanks from incorrect values. Groq runs only when explicitly requested. The reference labels still need independent human review.

## Run the demo

### Windows

1. Extract the entire ZIP into a normal folder, e.g. `C:\Projects\expenseiq`. Install [64-bit Python 3.12](https://www.python.org/downloads/) with the Python launcher if needed.
2. Double-click **Start-ExpenseIQ.cmd**. On the first run, allow time for the dependencies to download. The launcher creates a virtual environment inside the project.
3. Open [localhost on port 8501](http://localhost:8501) if the browser does not open automatically. Leave the terminal open. Press **Ctrl+C** there to stop the app.

To start manually in PowerShell from the folder containing `streamlit_app.py`, run these commands.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m streamlit run streamlit_app.py --server.address=127.0.0.1
```

### macOS or Linux

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m streamlit run streamlit_app.py --server.address=127.0.0.1
```

The demo requires no account, API key, external database or npm install. The Python dependencies include the Node runtime. A prebuilt copy of the app lives in `dist/`.

## Try the complete workflow

1. On the dashboard, toggle the trend between line and bar charts. Click a chart point, category, vendor, status or metric to open its matching invoices.
2. Open **Add invoice → Try a sample invoice → Extract details**. Compare the PDF preview to the draft. The fictional Copper Kettle invoice has ₹90 in tax and a ₹1,890 total. Food has a ₹1,500 limit, so the excess is ₹390.
3. Click **Save expense**. The row starts as Pending. Open the vendor name to approve, reject or edit it. An edit returns the invoice to Pending. Try saving the sample again to see the duplicate warning.
4. Under **Expense policies**, change Food to ₹2,000. The flag clears immediately. Select December 2026 on the dashboard to see the sample in that month. The sample PDF has a fixed date, while the demo dashboard rolls forward with the calendar.
5. Search records by vendor or invoice number, filter or sort them, and download the filtered CSV. **Ask ExpenseIQ** includes quick answers in demo mode.

## Choose your workspace

| Access | Storage | Extraction and questions |
| --- | --- | --- |
| Visitor | Separate, temporary SQLite database per session with six months of synthetic data | Local document reader and computed answers |
| Owner with password and AI key | Separate temporary dataset when DATABASE_URL is absent | Local reader, AI extraction and custom questions |
| Owner with password and DATABASE_URL | Persistent PostgreSQL tables, initially empty | Local reader plus AI features when a key is configured |

Open **Demo workspace** at the bottom of the sidebar to sign in. On a small screen open the menu first. A visitor cannot call the configured AI providers or read the owner's PostgreSQL data. Signing out returns you to the original demo. Owner demo changes are discarded on sign-out. Inactive sessions expire after one hour, on access. A Streamlit browser refresh can start a new session. Only PostgreSQL data persists across restarts.

## Enable PostgreSQL and Groq

For Streamlit, copy `.streamlit/secrets.example.toml` to `.streamlit/secrets.toml` and set the values below. On Community Cloud use **Advanced settings → Secrets** instead. Replace the example values before starting the app. Do not add the real file to Git or share credentials in a screenshot, chat or README.

```toml
OWNER_PASSWORD = "<unique random password of at least 12 characters>"
DATABASE_URL = "postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=verify-full"
GROQ_API_KEY = "<your Groq key>"
```

1. Create an empty PostgreSQL database using a provider such as [Neon](https://console.neon.tech/) or use a local PostgreSQL installation. Use a dedicated database and a login permitted to create tables and indexes. Copy the provider's connection URI, including its TLS options. For a local development database use `postgresql://USER:PASSWORD@127.0.0.1:5432/expenseiq`. URL-encode special characters in manually composed credentials.
2. Create a key in the [Groq console](https://console.groq.com/keys). Check your account's [limits](https://console.groq.com/settings/limits). The app uses `qwen/qwen3.8-27b` for vision and text. Change `GROQ_MODEL` only to a model that supports images and JSON mode. One extraction makes one provider request. There are no automatic paid retries or automatic cross-provider retries.
3. Restart Streamlit, open **Demo workspace** and sign in. Check the sidebar says **PostgreSQL** before entering data you need to keep. Tables and default policy limits are initialized on first owner login. If you only want to test Groq, omit DATABASE_URL and use the owner's temporary sample workspace.
4. Select **Upload invoice**, choose a file, select **Groq AI** and extract. The sample button selects the local reader by default. You can switch it to AI. Always check the fields before saving. For custom questions, enter a question in **Ask ExpenseIQ**.

To use Gemini, set `AI_PROVIDER = "gemini"` and `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey). The default `GEMINI_MODEL` is `gemini-3.1-flash-lite`. A provider key is used only in the owner session. The provider receives rendered page images when you explicitly run AI extraction. Free-form questions send your prompt and aggregate monthly figures without vendor names or invoice numbers. Quick answers do not call a model.

## Publish and develop

- [GitHub and Streamlit Community Cloud instructions](docs/DEPLOY.md) cover the initial push, deployment settings, verification and updates.
- [Architecture and API reference](docs/API.md) describes individual routes, validation, money handling and error codes.
- [Postman collection](docs/ExpenseIQ.postman_collection.json) targets the standalone Express server. Keep cookies enabled. Select `samples/example-invoice.pdf` for the final multipart request.
- Use **Node.js 24** and npm to change the frontend or backend, run Jest or expose the REST API locally. From a terminal with the Python virtual environment activated, run the following.

```bash
npm ci
npm test
npm run build
npm start
```

Open [the Express app on port 3000](http://127.0.0.1:3000). For standalone configuration, copy `.env.example` to `.env`. You can set `EXPENSE_PYTHON` to the virtual environment's full Python executable path. The Node server serves the compiled frontend, uses the backend in `server/` and binds only to loopback. Streamlit uses the compiled backend and frontend in `dist/`. Rebuild and restart after changes. Include regenerated files when committing.

By default Jest runs the offline suite, including simulated provider replies. The PostgreSQL integration test runs if `TEST_DATABASE_URL` points to a **dedicated disposable test database**. It initializes the schema and removes its own test invoice. It does not need real provider keys. In PowerShell use `$env:TEST_DATABASE_URL = "postgresql://..."` before `npm test`. For the test run of this release, all 23 tests passed against PostgreSQL 18 and a Node.js 24 runtime with Tesseract installed.

## Practical limits

- One PDF, JPG or PNG per upload, up to 5 MiB. PDFs can contain 1–3 pages for one invoice. Maximum input image size is 25 megapixels. For long documents export just the relevant invoice pages. Scans need horizontal, legible text.
- The local reader uses embedded PDF text, optional English Tesseract OCR and label matching. It can leave fields blank. Install the Tesseract command with English language data and make `tesseract --version` work in the same terminal for local image OCR. Streamlit Cloud reads the included `packages.txt`. An AI key or manual entry works without local OCR.
- INR only. For a recognized foreign currency, enter converted amounts manually. Money is stored as integer paise. Approved and pending amounts contribute to spending. All statuses contribute to counts and policy flags.
- A flag is a warning. Reviewers can still approve an over-limit expense. Limits are per invoice, and changing one re-evaluates all matching records. Vendor plus invoice number is unique after Unicode normalization, case folding to lowercase and removal of whitespace.
- This is a portfolio app with a single owner, in-process sessions and small-dataset analytics. The UI loads the workspace records into the browser for filtering. There is no role hierarchy, immutable audit trail or currency conversion. Use synthetic or redacted documents for public demos. Original uploads are processed in memory and excluded from database records. Browser and Streamlit session memory can retain the latest preview. Review provider data terms before using real invoices.

## Troubleshooting

| Symptom | Next step |
| --- | --- |
| Empty owner dashboard | PostgreSQL starts empty. Add an invoice and select the month printed on it. |
| Only the local reader appears | Configure the owner password and a key, restart, then sign in from the sidebar. |
| Cloud login fails after adding the database | Check the URI, TLS requirements, network access and table creation permissions. Use an externally reachable host. |
| Model unavailable or quota reached | Check the provider's model list and your account limits. Choose the local reader or manual entry in the meantime. |
| Port 8501 already in use | Stop the earlier process or append `--server.port=8502` to the manual command. |
| Frontend changes are missing | Run `npm run build`, include `dist/` and restart Streamlit. |
| Jest cannot find SQLite or Python | Use Node 24 and activate the Python environment, or set EXPENSE_PYTHON. |

