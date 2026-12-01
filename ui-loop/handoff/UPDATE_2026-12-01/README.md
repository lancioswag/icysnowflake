# BEV Navigator – update of 1 Dec 2026

This is an update to the handoff of **25 Nov 2026** (`BEV_Navigator_Final_363b16b.zip`). The handoff still applies, so it is not repeated here. This package contains only:

- **`CHANGES_since_2026-11-25.md`**: what changed in the app, n8n and Supabase since the handoff (snapshot).
- **`technical/`**: the files behind those changes.
  - `site/`: the live page (`index.html`), the preview (`preview/index.html`), `_headers`, the scripts that build one from the other, and the list of commits.
  - `n8n/`: export of every workflow the app uses, as JSON files you can import. There are no credentials in them, only references. `INDEX.md` lists them.
  - `supabase/`: the new table `vehicle_classes_v2` as SQL, JSON and CSV, plus the query that built it.
  - `checks/`: what was checked on 1 Dec and the result.

**Live site:** https://bev-navigator.zurich-hsg.workers.dev/ (n8n folder **D – Demo**)
**Preview:** https://bev-navigator.zurich-hsg.workers.dev/preview/ (n8n folder **T – Preview sandbox**)
**Git:** `lancioswag/icysnowflake`, branch `main`, commit `395e632`

The frozen release of 25 Nov (`/release/2026-11-25/`) is unchanged.
