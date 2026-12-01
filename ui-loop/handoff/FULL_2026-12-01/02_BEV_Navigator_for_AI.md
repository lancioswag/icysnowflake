# BEV Navigator – handoff for an AI assistant

This file is written for an AI assistant that helps a person (Christian or someone in the team) rebuild BEV Navigator in their own accounts. It is self-contained: it holds the product context, the accounts and costs, the data sources and the set-up steps. Paths are relative to the root of the ZIP (`BEV_Navigator_Handoff/`). The PDF and Word file `01_BEV_Navigator_Handoff` have the same content for people.

This package (state of **1 December 2026**) replaces the earlier packages `BEV_Navigator_Handoff.zip` and `BEV_Navigator_Final_363b16b.zip` of 25 November 2026. Everything in them is either here or replaced by a newer version.

---

## Prompt to paste into the assistant

> I am setting up my own copy of the BEV Navigator web app from a handoff ZIP. Read the attached file `02_BEV_Navigator_for_AI.md` completely before answering, then guide me through its section "Set-up steps", one step at a time.
> Ask me only what the file does not tell you, one question at a time.
> I will tell you what I see on my screen: adapt the clicks to the current version of each website.
> Never ask me to paste passwords or API keys into this chat: tell me which panel and which field they go into, and I will type them myself.
> At the end of each step, tell me what I should have now and wait for my confirmation before going on.

## Rules for the assistant

1. **Order.** Follow steps 1 → 5. Each step needs a value from the one before.
2. **Secrets.** The person types every password and secret key directly into the service's own panel. Do not ask for them, repeat them or write them into files. The only values that go into a file are the n8n webhook base and, optionally, the Supabase *publishable* key; both are public.
3. **Files are the reference.** Use the files of the ZIP as they are. Do not rewrite workflows, tables or the website code beyond the two lines named in step 4.
4. **Screens change.** If a menu differs from this file, find the equivalent setting by its name.
5. **Done means checked.** The set-up is finished when step 5 passes.

---

## 1. Facts

| Item | Value |
|---|---|
| Product | BEV Navigator, HSG consultancy project for Zurich Insurance |
| Live demo | https://bev-navigator.zurich-hsg.workers.dev/ |
| Version in this ZIP | State of 1 December 2026: website code of commit `395e632` (repository `lancioswag/icysnowflake`). Same as the live demo. The release of 25 Nov 2026 stays available, frozen, at `/release/2026-11-25/`. |
| Website | Static single page, `04_Website/site/` |
| Backend | n8n, folder `BEV Navigator › D – Demo`, 14 workflows (`03_n8n/workflows/`) |
| Webhooks | `POST /webhook/navigator-claude` (calculations), `/assist-claude` (chat), `/summary` (AI summary), `/feedback` |
| Database used by the app | Supabase (PostgreSQL), 14 tables in schema `public` read by the workflows, 27'967 rows (`05_Database/`) |
| Complete database | All 21 tables of `public` (50'822 rows) and the 229 raw research tables of `r12_core` with 88 views (303'581 rows) (`05_Database/`) |
| AI model | OpenAI `gpt-6-luna`, only for chat and the wording of the summary |

## 2. What the product does

- A free, neutral web check for private car owners in Switzerland: keep your current car or switch to an electric one?
- It sells nothing and shows a source or "our assumption" next to every figure.
- It combines the user's answers with Swiss public data: the electricity tariff of the municipality (ElCom), charging points near home and work (BFE), the type approval of the current car (ASTRA), the cantonal vehicle tax, and Swiss prices for fuel, insurance, train and car sharing.
- The user picks one or more of five topics:

| Topic | Workflow | Question |
|---|---|---|
| Range & battery life | `D – Page – B1 Range` (+ `B6 Battery & resale`) | Will it get me where I go, and for how long? |
| Charging access | `D – Page – B2 Charging` | Where could I charge: home, work, nearby? |
| Costs & resale value | `D – Page – B3 Costs` (+ B6) | What does buying and running it cost compared with my car? |
| Lifestyle match | `D – Page – B4 Choosing the car` | Which car type fits my trips and budget? |
| Climate impact | `D – Page – B7 Ecology` | Is it really better for the climate? |

- The electric car can be one of four types: **City car, Sedan or estate, SUV, Minivan** (new, used or both). The user can pick several types and compare them.
- Journey: choose topics (or "Keep it short") → short questions or free text in the chat → one result page per topic → summary with "Our verdict" → PDF (one page or full report). No account needed.
- Example used in presentations (Christian's BMW 530xd 2015 vs a used 2022 Renault Mégane E-Tech, 10'000 km a year, 5 years, 3 % cost of capital, inputs agreed with Christian): CHF 5'000 cash needed today; 5-year total CHF 41'090 vs CHF 29'950, i.e. CHF 11'140 in favour of the Mégane. These are results of that scenario, not a general rule. The PDFs of this example are in `07_Reports_and_examples/`.

## 3. What changed since 25 November 2026

The full list is in `06_Changes_and_checks/CHANGES_since_2026-11-25.md` (also as Word). In short:

| Change | Where it shows |
|---|---|
| Names: n8n folder `C – Demo` → **`D – Demo`**, workflows `C – …` → **`D – …`**, test folder **`T – Preview sandbox`**. Webhook paths, credentials and the data table did not change. | n8n |
| **SUV as its own type.** New table `vehicle_classes_v2` (15 classes: S0–S3, M1–M4, **U2–U4 = SUV**, L1–L4). The old `vehicle_classes` stays, unchanged. | Lifestyle, Climate, Costs, Summary |
| **Several types at once.** "Compare with" accepts several types; the Summary shows your car vs each electric car side by side. | Questions, Lifestyle, Summary |
| New start page and home tiles (Check topics, Keep it short, Tell us in your own words, Your answers); shorter questions; Costs with a slider for the years of ownership; Charging with the map first. | Whole app |
| Bug fixed: after editing an answer, "Try again" sent a request without a topic. Every calculation now names its topic. When answers are missing, the server returns `incomplete` with the missing fields and the app asks them. | App and `D – API Navigator` |

## 4. How it works

```
Browser (04_Website/site/index.html on Cloudflare)
  │ POST {profile, session.barrier}                 POST {message, history, context}
  ▼                                                  ▼
n8n /webhook/navigator-claude → D – API Navigator    /webhook/assist-claude → D – Assist → OpenAI
      1. geocode home/work (swisstopo), trips (openrouteservice)
      2. Execute Workflow → D – Page – B1/B2/B3/B4/B6/B7
         pages call modules: Trips · Vehicle choice · Charging · Alternatives
         modules read Supabase tables (incl. vehicle_classes_v2) and live APIs
      3. one answer format → Respond
    /webhook/summary  → LIVE – AI summary v3 (code builds facts → OpenAI words them → code checks numbers)
    /webhook/feedback → LIVE – Feedback (one row in n8n data table ui_feedback)
  ▼
Browser shows results, "Our verdict" (fixed rules) and builds the PDF on the device (pdfmake)
```

- Every number comes from fixed formulas in n8n Code nodes, the Supabase tables and the live APIs. The AI never calculates or decides; the app keeps working without it (only chat and AI wording stop).
- n8n folders of the demo: `BEV Navigator › D – Demo` (live) and `BEV Navigator › T – Preview sandbox` (the preview at `/preview/`, which reads the copy of the tables in schema `bevtest`). Old prototypes and copies are in `Archive`.
- The live page is built from the preview with `04_Website/tools/mkmain.py`; only the server path, the browser storage key, the title and the `noindex` tag differ.

## 5. Accounts and costs (checked 25 Nov 2026)

| Service | Needed for | Plan to choose | Cost |
|---|---|---|---|
| n8n Cloud (https://n8n.io/pricing) | All workflows | Starter, start with the free trial (no card) | EUR 20/month billed yearly, about EUR 24 billed monthly. 2'500 executions/month; only webhook calls count (about 7–10 per complete check, so 250–350 checks a month); sub-workflows are free |
| Supabase (https://supabase.com/dashboard) | Database; optional login | Free | 0. 500 MB per project (the app tables need about 7 MB; with `r12_core` about 170 MB). **Pauses after 1 week without activity**: resume it in the dashboard, or Pro USD 25/month |
| Cloudflare (https://dash.cloudflare.com) | Website | Free | 0. Static files free and unlimited |
| OpenAI API (https://platform.openai.com) | Chat and AI summary | Prepaid credit, minimum USD 5 | `gpt-6-luna` USD 0.10 / 0.50 per 1M input/output tokens: well below USD 0.01 per message |
| openrouteservice (https://account.heigit.org) | Trip destinations and distances | Free Standard | 0. 2'000 routes and 1'000 geocodes per day |

- Fixed cost: only n8n. Variable cost: only OpenAI tokens (cents per month at demo volume).
- Self-hosting n8n (Community Edition) is free software but needs a server and maintenance; suggest it only if someone can run a server.
- A personal assistant subscription (e.g. Perplexity) gives no API key the workflows can use. Do not buy Groq, Gemini or Anthropic: they are optional alternatives already wired into `D – Assist`.
- Price sources: https://n8n.io/pricing, https://docs.n8n.io/build/understand-workflows/understand-executions, https://supabase.com/pricing, https://developers.cloudflare.com/workers/platform/pricing/, https://developers.openai.com/api/docs/pricing, https://openrouteservice.org/plans/

## 6. Data sources

**Called live during a calculation (no key unless stated):**

| Source | Gives | Used in |
|---|---|---|
| swisstopo GeoAdmin (api3.geo.admin.ch) | Coordinates of home and work | D – API Navigator |
| openrouteservice geocoding and directions (key) | Trip destinations, driving distance and time | D – API Navigator |
| ASTRA type approvals (opendata.astra.admin.ch) | Fuel type and consumption of the current car | D – Module – Vehicle choice |
| sharedmobility.ch | Car sharing near home | D – Module – Alternatives |
| transport.opendata.ch | Train connections | D – Module – Alternatives |
| OpenAI API (key) | Wording of chat and summary, no numbers | D – Assist, LIVE – AI summary v3 |

**Tables read by the workflows (updated by hand; last check 23 Nov 2026, `vehicle_classes_v2` built 1 Dec 2026):**

| Table | Rows | Source, state | Read by |
|---|---:|---|---|
| `b2_stations` | 17'969 | BFE ich-tanke-strom, 14 Nov 2026 | Module Charging, Page B2 |
| `b2_tariffs` | 16 | Operators' price lists, 3 Nov 2026 | Module Charging, Page B2 |
| `r12_el_tariff_h4` | 4'507 | ElCom household tariffs 2026 and 2027 | Module Charging, Page B2 |
| `r12_postcode_municipality` | 4'958 | BFS postal code directory | Module Charging, Page B2 |
| `b2_subsidies` | 20 | energiefranken.ch, 6 Nov 2026 | Page B2 |
| `b2_city_programmes` | 7 | City and canton websites, 5 Nov 2026 | Page B2 |
| `b2_charging_abroad` | 32 | EAFO and Eurostat, Sep 2026 | Pages B1, B2 |
| `b3_constants` | 2 | BFS fuel prices, mean Nov 2025–Oct 2026 | Page B3, Module Alternatives |
| `b3_vehicle_tax` | 390 | TCS cantonal tax comparison 2026 | Page B3 |
| `b3_insurance` | 15 | comparis.ch quotes for one reference driver, 7 Nov 2026 | Page B3 |
| `b4_alternative_prices` | 17 | KAYAK, Mobility, SBB, 8 Nov 2026 | Module Alternatives |
| `b4_train_fares` | 13 | sbb.ch, 8 Nov 2026 | Module Alternatives |
| `b7_ice_reference` | 6 | PSI carculator 1.9.6, 3 Nov 2026 | Page B7, Module Alternatives |
| `vehicle_classes_v2` | 15 | ASTRA, PSI carculator; built from `r12_core.app_vehicle_variants` on 1 Dec 2026 | API Navigator, Module Vehicle choice, Page B7 |

The other 7 tables of `public` (`vehicle_classes`, `r12_b2_station_tariffs`, `r12_b2_tariff_energy`, `r12_ev_programmes`, `r12_lca_electricity_factors`, `r12_programme_postcodes`, `r12_vehicle_tax_examples`) are not read by the app; they are included so that the database is complete. `r12_core` holds the raw research data from which the tables were built.

**Fixed in the workflow code:** resale value curves, battery ageing and real-world consumption factors (BFE/EBP 2023, Geotab, AVILOO, ICCT, TCS); the app shows their source.

**Loaded by the website:** `cars.json` (ASTRA car list, bundled), supabase-js 2.45.4, pdfmake 0.2.20, Leaflet 1.9.4, Google Fonts, swisstopo and OpenStreetMap map tiles. No account needed.

## 7. Open points (not needed for the set-up)

- Automatic valuation of the current car (e.g. AutoScout24) needs partner access; today the user enters the sale price or gets a labelled estimate.
- Real insurance premiums, operator charging prices, train fares (`T – Train fares (OJP Fare)` exists but is inactive on purpose) and route analysis for long trips.
- No scheduled data refresh yet; tables are updated by hand.
- Climate values of the mid-size cars and SUVs are interpolated from carculator by battery size; tax and insurance of an SUV class use the mid-size class with the same range. Both are shown as estimates.
- Charging cost assumptions still to decide: charging losses (10–15 %), blended home and public price.
- Christian's strategic feedback (20–24 Nov): trust first, choose the primary audience, the switch as one decision with social and emotional sides, bounded AI, internal Zurich pilot before a launch around Zurich Climate Week in May.

---

## Set-up steps

### Step 1 – Accounts and keys

Create five accounts as in section 5: n8n Cloud (Starter trial, choose an instance name), Supabase (Free), Cloudflare (Free), OpenAI **API** (prepaid credit, then API keys › Create new secret key) and openrouteservice (free Standard key at account.heigit.org).

Keep for later: the n8n address `https://<instance>.app.n8n.cloud`, the OpenAI key and the openrouteservice key.

### Step 2 – Database (Supabase)

Files: `05_Database/01_schema.sql`, `05_Database/data/*.csv`, `05_Database/02_check.sql` (or `05_Database/04_restore_all.sql` with psql).

1. New project: name e.g. `bev-navigator`, region Central EU, a strong database password that the person keeps.
2. SQL Editor › New query › paste the whole `01_schema.sql` › Run. Result: 21 empty tables, Row Level Security on.
3. Table Editor › each table › Insert › Import data from CSV › the file in `data/` with the same name. All 21; the largest are `r12_programme_postcodes` and `b2_stations`. (Only the 14 tables of section 6 are needed for the app to run.)
   - With psql instead: `psql "<connection string>" -v ON_ERROR_STOP=1 -f 04_restore_all.sql` creates and fills all 21 tables in one go.
4. SQL Editor › paste `02_check.sql` › Run. All 21 lines must show `ok = true`, and the second query must list U2, U3, U4.
5. Optional: the raw research data, `05_Database/r12_core_raw/` (needs psql, see its README). The app does not need it.
6. Connect › **Session pooler** (IPv4, needed by n8n Cloud). Note host, port `5432`, database `postgres`, user `postgres.<project-ref>`; the password is the one from point 1.
7. Optional login: Project Settings › API Keys › Project URL and **publishable** key (never the secret key). Without login, skip this.

End: 21 tables with the expected rows, and the session pooler values.

### Step 3 – Backend (n8n)

Files: `03_n8n/workflows/01…14_*.json`, `03_n8n/workflow_links.csv`, `03_n8n/data_table_ui_feedback.json`, `03_n8n/README.md`.

1. Create three credentials with exactly these names:
   - `Supabase BEV Navigator`, type Postgres: the session pooler values, SSL Require ("Ignore SSL issues" off);
   - `openrouteservice`, type Header Auth: name `Authorization`, value = the ORS key;
   - `OpenAI API`, type Bearer Auth: token = the OpenAI key.
2. Create the folder `D – Demo` and the data table `ui_feedback` with 9 text columns: `kind`, `helpful`, `comment`, `choices`, `version`, `topics`, `theme`, `voter`, `received_at`.
3. Import the 14 files in number order into `D – Demo` (Create workflow › ⋯ › Import from File › Save).
4. Open each workflow; every node with a warning needs its credential selected (same name). The Postgres credential appears in 23 nodes.
5. Re-link the 20 references of `workflow_links.csv`: in each Execute Workflow node choose the target workflow "From list" by its name; in `LIVE – Feedback` › "Save feedback" choose the data table `ui_feedback`. Save.
6. Publish all 14: modules (01–04), pages (05–10), then 11–14.
7. In `D – API Navigator`, the webhook node shows the Production URL `https://<instance>.app.n8n.cloud/webhook/navigator-claude`. The website needs the part before the last slash: `https://<instance>.app.n8n.cloud/webhook`.

End: 14 published workflows, no credential warnings, the webhook base noted. The T workflows in `03_n8n/extra_T_preview_sandbox/` are not needed.

### Step 4 – Website (Cloudflare)

Files: `04_Website/site/`, `04_Website/README.md`.

1. Open `04_Website/site/index.html` in a text editor, search `apiBase:` (about line 2156) and replace the address with the webhook base from step 3.
2. A few lines below (about line 2165), the `supabase:` line: write `supabase: { url: '', key: '' },` to hide the login, or put the Project URL and publishable key from step 2.7.
3. Optional: delete the folder `site/preview/` (it calls the test workflows, which are not set up) and `site/gallery/` (design gallery used during the project).
4. Cloudflare › Workers & Pages › Create application › Pages › Drag and drop your files › name it › drop the folder `site` › Deploy.
5. Only with login: Supabase › Authentication › URL Configuration › Site URL = the new address.

End: the new site opens with the BEV Navigator start page and the topic choice.

### Step 5 – Check the results against the web

The check uses information anyone can find online, worked out independently of the app by ChatGPT or Perplexity. Do not compare with fixed numbers.

1. On the new site, run one check with a real situation: home address, work place, one or two regular trips, current car (brand, model, year, mileage, expected selling price), all five topics, and under "Compare with" two types (e.g. Sedan or estate and SUV). Note the figures the app shows.
2. In a separate chat with ChatGPT or Perplexity (web search on), paste this prompt with the data:

> I live at <address>, work at <work place> and regularly drive <trips>. My car is a <brand, model, year> with <km> km; I drive about <km> km a year and could sell it for about CHF <price>. Using current Swiss sources on the web, find and cite:
> (1) the household electricity price (ElCom, profile H4) of my municipality, on strompreis.elcom.admin.ch;
> (2) the public charging points within 1 km of my address, on ich-tanke-strom.ch;
> (3) the official consumption of my car and its realistic real-world consumption;
> (4) the driving distance of my regular trips;
> (5) the current average fuel price in Switzerland and the vehicle tax of my canton for my car and for a mid-size used electric car.
> Then estimate the five-year cost of keeping my car versus switching to a used mid-size electric car of about CHF 20'000, and the cash I would need today. Show the calculation step by step.

3. Compare:
   - official values (electricity price, charging points nearby, distances, official consumption) should match the app closely;
   - the five-year totals will not be identical, because the app uses its own assumptions for insurance, maintenance and loss of value (shown next to each figure), but they should point in the same direction and be of the same size;
   - the Summary must show your car and both electric types side by side.
4. On the new site, write one sentence in the chat ("Tell us in your own words"), e.g. about the car and its selling price. It must answer "Noted: …" with those values, and the summary page must show a worded summary.

If a figure is missing or clearly wrong, open n8n › Executions: the failed run shows the workflow and the node. Usual causes: a credential not selected, a link still pointing to an old workflow, a workflow not published. Missing electricity prices or charging points point to the Supabase import (run `02_check.sql` again); a missing SUV points to `vehicle_classes_v2`. A missing chat or summary points to the OpenAI key or credit; calculations, verdict and PDF work without it.

Differences that are expected: new IDs and addresses; login users are not transferred (see `05_Database/README.md`).
