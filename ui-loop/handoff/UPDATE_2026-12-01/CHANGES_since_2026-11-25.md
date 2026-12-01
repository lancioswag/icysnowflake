# What changed since the handoff of 25 Nov 2026

State on **1 Dec 2026, 21:00**. The live site, the preview, n8n and Supabase were all checked after these changes (see `technical/checks/`).

## 1. Names and places

| Before (25 Nov) | Now |
|---|---|
| n8n folder `C – Demo` | **`D – Demo`**: the live backend, 14 active workflows |
| Workflows `C – …` | **`D – …`**. `C – Assist (AI chat, /assist-claude)` is now **`D – Assist`** |
| n8n folder `T – Test` | **`T – Preview sandbox`**: the backend of the preview |
| Folder `BEV Navigator – Claude (versione isolata)` | **`BEV Navigator`** |
| Folder `zz Archive – not used by the demo (25.11.2026)` | **`Archive`** |
| `LIVE – … – do not delete` | `LIVE – AI summary v3 (UI calls /summary)` and `LIVE – Feedback (UI calls /feedback)` |

- **Unchanged:**
  - webhook paths (`/navigator-claude`, `/assist-claude`, `/summary`, `/feedback`);
  - workflow ids;
  - credentials;
  - the n8n data table `ui_feedback`.
- The sub-workflow calls in D now show `D – …` as their label. Before they showed `C – …`; that was only the display name.
- `T – Train fares (OJP Fare)` is still **inactive**, on purpose.

## 2. The app (live site = preview since 1 Dec)

The live page is built from the preview with `technical/site/mkmain.py`. The only differences are:
- the server (`/navigator-claude` = D, instead of `/navigator-test` = T);
- the browser storage key;
- the title;
- the `noindex` tag.

**Start and navigation**
- Start page: the "BEV Navigator" name moves letter by letter into the top bar, then the topic page comes in. The animation is slow on the first visit and fast after the home button.
- Home actions are four square tiles:
  - Check topics;
  - Keep it short;
  - Tell us in your own words;
  - Your answers.
- No number bubble on the list icon. The "Delete your answers" buttons are at the bottom of the screen.
- The page no longer scrolls past the footer. Footer links are stacked and centred.

**Keep it short**
- Shorter questions, with no Skip and no Back button (the arrow goes back one question).
- The last question asks for the postal code, with an explanation.

**Topics**
- **Range:**
  - asks for your trips;
  - the result is titled "The right range for you";
  - "Real range" is explained in a popup;
  - the warranty is in the full analysis.
- **Charging:**
  - starts with "Let's talk charging" and topic choice;
  - the map comes first, with the station counts coloured;
  - long trips and abroad are based on your own trips;
  - one "Cost per 100 km" section;
  - asking your employer is a next step.
- **Costs:**
  - one short key text with the payoff year;
  - a slider for the years you keep the car;
  - the full analysis is grouped by theme, with one table for "Today" and "Over N years";
  - the "Good to know" block is removed;
  - the value chart starts at "new = 100 %";
  - what-ifs on the page no longer leak into the Summary or the PDF.
- **Lifestyle ("What car fits you?"):**
  - the budget line is an info popup;
  - the **other types you picked** are shown as cards under your choice.
- **Climate:**
  - says clearly what is compared, with units (t CO2e over the life of the car);
  - info blocks are a title, a subtitle and an arrow;
  - switching the electricity mix or the range does not recalculate;
  - SUV is one of the types.

**Questions and Summary**
- **Car questions:**
  - shorter titles;
  - the registration info is a popup;
  - no type-approval field;
  - the brand search finds full names (Volkswagen → VW, Morris Garages → MG, …).
- **"Compare with": four types, and you can pick several.** The types are City car, Sedan or estate, **SUV** and Minivan, with new icons. You can also pick new, used or both.
- **Summary:**
  - your car vs the electric car(s), side by side with "vs";
  - with three or more cars, each card shows the type and, below, electric / new or used / price;
  - the order is verdict → next step → topics → save/share → "What would you like to check";
  - when Costs is missing, the cost questions are asked directly.
- **Bug fixed:** after you changed an answer under "Your answers", the app sent a request without a topic. The server answered with an error, and **Try again** repeated the same request. Every calculation now always says which topic it is for.

## 3. n8n (same logic in T and D)

| Workflow | Change |
|---|---|
| Module – Vehicle choice | Reads **`vehicle_classes_v2`**. `target_ev.body` (`car` / `suv`) picks the body type for 5-seat cars. `target_ev.types` = every type picked (S / M / U / L): for each extra type, its smallest class that covers the must-be-EV trips is added to `class_options`. The everyday EV and the selected class do not change. |
| API Navigator | Reads `vehicle_classes_v2`. Lifestyle returns `type`, `body` and the type label (City car / Sedan or estate / SUV / Minivan). Climate returns the types S / M / U / L. When a page stops because answers are missing, the API now answers **`incomplete` with the missing fields** (the app asks the questions) instead of `error`. |
| Page – B7 Ecology | Reads `vehicle_classes_v2`; the SUV classes are type U. |
| Page – B3 Costs | Tax and insurance of the SUV classes U2–U4 use the rows of M2–M4 (mapped in the two queries). |
| T – Tool – SQL | New, test folder only. It runs one SQL query by hand; the saved query only reads. |

Request contract (additive, old requests still work):
- `profile.target_ev.body`: `car` or `suv`;
- `profile.target_ev.types`: array of `S`, `M`, `U`, `L`, the first one being the main choice.

## 4. Supabase

- **New table `vehicle_classes_v2`, in two schemas:**
  - `public` is read by D (live);
  - `bevtest` is read by T (preview).
- The two copies have the same content.
- Constraints:
  - primary key on `class_id`;
  - `size` must be S / M / L, and `body` must be small / car / suv / van_or_large_suv;
  - an SUV is always size M.
- The table and its columns have comments explaining them, and RLS is on, as on the other tables.
- **Nothing existing was changed or deleted.** `vehicle_classes` stays for Prototype 2.
- **Classes:**
  - S0–S3 and L1–L4: copied unchanged.
  - The old mid-size classes are split into **M1–M4** and **U2–U4**:
    - M1–M4 are hatchback, sedan and estate, also the small 5-seat vans;
    - U2–U4 are the SUVs;
    - there is no U1: only 2 models, below the 3-brand minimum.
- **How the split was built:**
  - same source and rule as the team table: `r12_core.app_vehicle_variants`;
  - range bands 250 / 350 / 450 / 550 km, medians, prices from p25 to p75;
  - towbar flags need at least 2 models, and a class needs at least 3 brands;
  - check: without the split, the query gives exactly the old M rows;
  - body type from `gaia_vehicle_models` / `v_reference_openev_specs`, plus 13 model families set by hand.
  - The query is in `technical/supabase/how_the_classes_were_built.sql`.
- **Estimates (shown as such in the app):**
  - the life-cycle values of M and U are interpolated from the carculator mid-size classes by battery size, because carculator has no separate mid-size SUV here;
  - tax and insurance of U = the M class with the same range band.

## 5. Not changed

- Release 2026-11-25 (`/release/2026-11-25/`).
- Cloudflare settings, except `/preview/`, which is no longer cached by the browser.
- The data in all other Supabase tables. On 1 Dec all 21 tables that exist in both `bevtest` and `public` were identical.
- Prototype 1 and 2 folders.
- `LIVE – Assist v2 … – do not delete`: inactive, outside D, not used by the app, not in this export.

## 6. Still open (as in the handoff, plus)

- Real insurance premiums, operator charging prices, train fares (OJP Fare inactive) and route analysis for long trips.
- If the team wants carculator values for a mid-size SUV, re-run carculator and replace the interpolated `co2_*` values of M and U.
