# Supabase export, 1 Dec 2026

The 15 tables the live workflows (D – Demo) read, schema `public`. The preview (T – Preview sandbox) reads the same tables in schema `bevtest`; on 1 Dec both schemas were identical.
Not included: tables the app does not read (e.g. b3_tas_vehicles, r12_* reference tables other than the two below, r12_core raw data); the n8n data table `ui_feedback` (free-text comments of users).

| Table | Rows | Columns | Used by |
|---|---|---|---|
| b2_charging_abroad | 32 | 12 | B1, B2 (abroad) |
| b2_city_programmes | 7 | 7 | B2 |
| b2_stations | 17969 | 12 | B2, Module Charging (map, stations) |
| b2_subsidies | 20 | 14 | B2 |
| b2_tariffs | 16 | 21 | B2, Module Charging |
| b3_constants | 2 | 7 | B3, Module Alternatives |
| b3_insurance | 15 | 11 | B3 |
| b3_vehicle_tax | 390 | 15 | B3 |
| b4_alternative_prices | 17 | 7 | Module Alternatives |
| b4_train_fares | 13 | 11 | Module Alternatives |
| b7_ice_reference | 6 | 15 | B7, Module Alternatives |
| r12_el_tariff_h4 | 4507 | 11 | B2, Module Charging (home tariff) |
| r12_postcode_municipality | 4958 | 4 | B2, Module Charging |
| vehicle_classes | 12 | 38 | not used any more by D (kept for Prototype 2) |
| vehicle_classes_v2 | 15 | 40 | Module Vehicle choice, API (B4), B7 – NEW 1 Dec |

Files: `schema.sql` (structure), `restore_all.sql` (structure + data, one transaction), `data_csv/` (one CSV per table, UTF-8, header row), `vehicle_classes_v2.*` and `how_the_classes_were_built.sql` (the new table).
