# BEV Navigator – complete handoff (state of 1 December 2026)

**This package replaces all earlier packages** (`BEV_Navigator_Handoff.zip` and `BEV_Navigator_Final_363b16b.zip` of 25 Nov 2026, `BEV_Navigator_Update_2026-12-01.zip`). Everything they contained is here, in the current version or kept as history in `07_Reports_and_examples/`. They can be deleted.

Live demo: https://bev-navigator.zurich-hsg.workers.dev/ · frozen release of 25 Nov: …/release/2026-11-25/

| In the ZIP | What it is for |
|---|---|
| `01_BEV_Navigator_Handoff.pdf` / `.docx` | For people: what we built, how it works, how to rebuild it |
| `02_BEV_Navigator_for_AI.md` | The same content for an AI assistant, with a prompt to paste |
| `03_n8n/` | The 14 workflows of `D – Demo`, the links to reconnect, the feedback table (structure and rows), and the 13 test workflows of `T – Preview sandbox` |
| `04_Website/` | The whole website (app, preview, frozen release of 25 Nov, map, gallery) and the build tools |
| `05_Database/` | The complete database: 21 tables of `public` (the 14 the app reads + 7 more), the raw research data `r12_core` (229 tables, 88 views), restore scripts tested on 1 Dec 2026 |
| `06_Changes_and_checks/` | What changed since 25 Nov (Markdown and Word) and the checks of 1 Dec |
| `07_Reports_and_examples/` | Christian's example as PDF, final test and clean-up of 25 Nov, Supabase inventory, and the backend of the release of 25 Nov (history) |

Not included, on purpose: passwords, API keys and tokens; login users of Supabase (personal data); Supabase system schemas. See `05_Database/README.md`.
