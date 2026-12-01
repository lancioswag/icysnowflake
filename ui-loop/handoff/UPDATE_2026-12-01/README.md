# BEV Navigator – update of 1 Dec 2026

This is an update to the handoff of **25 Nov 2026** (`BEV_Navigator_Final_363b16b.zip`). The handoff still applies, so it is not repeated here.

**What changed:** `CHANGES_since_2026-11-25.md`, also as Word (`CHANGES_since_2026-11-25.docx`).

**Technical files (`technical/`):**

| Folder | Contents |
|---|---|
| `site/` | The whole new site as served by Cloudflare (`public/`: live app, preview, car list, map, icons, headers), `wrangler.jsonc`, the build scripts and the list of commits. See `site/README.md`. |
| `n8n/` | All workflows of the app, one JSON file each, ready to import: **D – Demo** (live, 12), **T – Preview sandbox** (13) and the two **LIVE** workflows (AI summary, feedback). No credentials in them, only references. See `n8n/INDEX.md`. |
| `supabase/` | All 15 tables the live workflows read: structure (`schema.sql`), data as CSV (`data_csv/`), a one-file restore (`restore_all.sql`, tested on PostgreSQL 16), and the new table `vehicle_classes_v2` with the query that built it. See `supabase/README.md`. |
| `checks/` | What was checked on 1 Dec and the result. |

**Live site:** https://bev-navigator.zurich-hsg.workers.dev/ (n8n folder **D – Demo**)
**Preview:** https://bev-navigator.zurich-hsg.workers.dev/preview/ (n8n folder **T – Preview sandbox**)
**Git:** `lancioswag/icysnowflake`, branch `main`

The frozen release of 25 Nov (`/release/2026-11-25/`) is unchanged and is not repeated here.
