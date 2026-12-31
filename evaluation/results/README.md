# ExpenseIQ invoice extraction results

30 real GST invoices · 17 distinct seller names · 150 checks per completed method

| Field | Local OCR + rules | Groq vision |
| --- | ---: | ---: |
| Vendor name | 0/30 (0.0%) | 28/30 (93.3%) |
| Invoice number | 1/30 (3.3%) | 24/30 (80.0%) |
| Invoice date | 10/30 (33.3%) | 25/30 (83.3%) |
| Tax amount | 0/30 (0.0%) | 15/30 (50.0%) |
| Total amount | 1/30 (3.3%) | 28/30 (93.3%) |
| All fields | 12/150 (8.0%) | 120/150 (80.0%) |

Each cell shows correct predictions divided by all expected values. Blank fields count as misses. The last row pools field checks across invoices.

- Local extraction using `tesseract 5.5.0` matched all five fields on 0 of 30 invoices.
- Groq extraction using `qwen/qwen3.8-27b` matched all five fields on 9 of 30 invoices.

These results cover a small pharmacy sample with repeated layouts. The five reference fields were transcribed with AI and await independent human review.

[Missing and wrong counts](accuracy.csv) · [Per-invoice checks](by-invoice.csv) · [Data, scoring and reproduction](../README.md)
