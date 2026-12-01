# 06_Changes_and_checks

| File | What it is |
|---|---|
| `CHANGES_since_2026-11-25.md` / `.docx` | Everything that changed between the handoff of 25 Nov and 1 Dec 2026: names (C → D, T), app, n8n, Supabase (`vehicle_classes_v2`, SUV) |
| `CHECKS_2026-12-01.md` | The checks done on 1 Dec 2026 after the changes (live site, preview, D vs T, database, stress test, restore test) |
| `T_vs_D_workflows.txt` | Node-by-node comparison of the T and D workflows: the calculation nodes are identical |

Checks added when this complete package was built (1 Dec 2026, evening):
- `05_Database/04_restore_all.sql` on an empty PostgreSQL 16: 21 of 21 tables with the expected rows.
- `05_Database/r12_core_raw/`: 229 of 229 tables with the exact row counts of the demo (303'581 rows, same as the import record in `app.dataset_releases`), 88 of 88 views created and readable.
- `03_how_vehicle_classes_v2_was_built.sql` re-run on the restored raw data gives the same classes as `vehicle_classes_v2` (M1–M4, U2–U4: medians and price ranges).
- The frozen release in `04_Website/site/release/2026-11-25/` has the same sha256 as in the package of 25 Nov.
