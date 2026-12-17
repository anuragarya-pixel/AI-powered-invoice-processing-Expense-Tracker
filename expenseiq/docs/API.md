# Architecture and REST reference

## Request flow

The React UI is compiled with esbuild. Streamlit mounts it as a bidirectional v2 component. A session-specific relay in `streamlit_app.py` forwards allowlisted actions to an Express process listening on a random loopback port. Streamlit supplies the browser session ID and a server-only bridge token. External clients cannot call the internal port through the public Streamlit URL. To demonstrate these REST endpoints in Postman, run `npm start` locally and use `http://127.0.0.1:3000/api`.

The same Node application handles the standalone and Streamlit paths. In standalone mode an HTTP-only same-site cookie tracks the workspace. Use the same cookie across requests. With Postman, keep the cookie jar enabled.

| Source file | Responsibility |
| --- | --- |
| web/main.jsx, common.jsx, style.css | Navigation, shared components, responsive layout and month picker |
| web/dashboard.jsx | Chart.js charts, drill-downs and approval counts |
| web/expenses.jsx, settings.jsx | Upload, review, editing, CSV, policy limits, sign-in and Q&A |
| web/transport.js | One React client for direct HTTP and Streamlit events |
| server/app.js, index.js | Express routes, sessions, access checks, Multer and error responses |
| server/domain.js | Input validation, currency and normalization rules |
| server/schema.sql, db.js | PostgreSQL initialization, parameterized SQL, aggregates and demo seeding |
| server/reader.py | Render PDF pages, normalize images and run optional OCR in a subprocess |
| server/ai.js | Local label matching, Groq and Gemini adapters, response normalization |
| scripts/build.mjs | Regenerates the release files in dist/ |
| tests/ | Jest and Supertest coverage, including an optional real PostgreSQL test |

## Ten core routes

All paths below begin with `/api`. Use JSON unless a multipart upload is specified.

| Method | Path | Request and result |
| --- | --- | --- |
| POST | /invoices/extract | Multipart `file` and `mode` of `local` or `ai`. Returns draft, source, notice and optional rendered PDF previews. Creates no expense. |
| POST | /expenses | Six verified fields below. Creates a pending invoice and returns 201. |
| GET | /expenses | Returns date-descending records. Filters include `search`, `month`, `from`, `to`, `category`, `status` and `flagged=true`. Dates are inclusive. |
| GET | /expenses/:id | Returns one record, including its current spending limit and flag. |
| PUT | /expenses/:id | Replace all six verified fields. Resets status to Pending. |
| DELETE | /expenses/:id | Deletes the record and returns 204. |
| PATCH | /expenses/:id/status | Body `{"status":"Approved"}`. Values are Pending, Approved and Rejected. |
| GET | /analytics | Optional `month=YYYY-MM`, defaulting to the current month in India. Returns monthly spend, counts, six-month series, categories, top five vendors and statuses. |
| GET | /policies | Returns the six current per-invoice limits. |
| PUT | /policies/:id | Body `{"limit":"2000.00"}`. Re-evaluates flags on subsequent reads. |

### Create or edit body

```json
{
  "vendor": "Copper Kettle",
  "invoiceNumber": "CK-2048",
  "date": "2026-12-14",
  "category": "Food",
  "tax": "90.00",
  "total": "1890.00"
}
```

Tax is part of the total. Numbers or plain decimal strings are accepted. The server checks the calendar date, amount precision, category and tax range before parameterized queries. The database enforces a unique normalized vendor and invoice number pair. The stored units are integer paise, while API amounts use rupees.

| Category | Starting maximum in INR |
| --- | ---: |
| Travel | 10,000 |
| Software | 6,000 |
| Food | 1,500 |
| Accommodation | 8,500 |
| Office supplies | 5,000 |
| Other | 3,000 |

## Additional routes

- `GET /api/workspace?month=2026-12` returns the UI snapshot. It includes the current session's access mode, records, policies and analytics.
- `POST /api/session` takes `{"password":"<owner password>"}` to start an owner session. `DELETE /api/session` signs out.
- `POST /api/assistant` takes `{"month":"2026-12","question":"Which category leads?"}` and returns `{"answer":"..."}`. The backend computes the summary in SQL, omits vendor details and sends it to the provider. No generated SQL is executed. The built-in quick answers run locally in React.

## Errors

Errors use `{"error":"human-readable message"}`. Common codes include 400 for invalid input, 401/403 for access errors, 404 for missing records, 409 for duplicates, 413 for upload limits, 415 for file signatures, 422 for unreadable documents, 429 for rate limits, 502 for failed model requests and 503 for unavailable services. No fallback provider receives an invoice without the owner selecting that provider through configuration.

