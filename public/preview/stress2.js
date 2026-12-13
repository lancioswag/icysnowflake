/* 6 Dec 2026 – stress test round 2 for the preview (/preview/, n8n TEST copy /navigator-test).
   Run inside the page (built-in browser): const m = await import('/preview/stress2.js'); await m.run('N1');
   Synthetic profiles only. Results in window.STRESS2 and sessionStorage 'stress2.log'. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const txt = () => (document.querySelector('main')?.innerText || '').replace(/[  ]/g, ' ');
const res = (c) => store.results[c]?.response?.result || null;
const noNaN = (t) => !/NaN|undefined|\[object Object\]|null null/.test(t);
const overflow = () => document.documentElement.scrollWidth - innerWidth;
const log = (name, checks, info = {}) => {
  const rec = { name, at: new Date().toISOString(), viewport: `${innerWidth}x${innerHeight}`, pass: checks.filter((c) => c[1]).length, total: checks.length,
    fail: checks.filter((c) => !c[1]).map((c) => c[0] + (c[2] !== undefined ? ` → ${JSON.stringify(c[2]).slice(0, 400)}` : '')), info };
  const all = JSON.parse(sessionStorage.getItem('stress2.log') || '[]'); all.push(rec); sessionStorage.setItem('stress2.log', JSON.stringify(all));
  (window.STRESS2 = window.STRESS2 || {})[name] = rec; return rec;
};
const fresh = () => { resetAll(); try { localStorage.removeItem(CONFIG.storageKey); localStorage.removeItem(CONFIG.storageKey + '.results'); } catch { } go('home'); };
const show = async (c) => { showResult(c); await sleep(800); document.querySelectorAll('main details').forEach((d) => { d.open = true; }); await sleep(300); return txt(); };
const summaryText = async () => { go('summary'); await sleep(1500); return txt(); };
const pdfText = () => JSON.stringify(Report.doc(Summary.codes())).replace(/\\u00a0| | /g, ' ');
const num = (s) => (s == null ? null : Number(String(s).replace(/[’'\s]/g, '')));
const firstCHF = (t, re) => { const m = t.match(re); return m ? num(m[1]) : null; };
const loadCars = async () => { await CARS.loadAll(); return CARS.data; };
const carId = (keyRe, yearWanted) => {
  const k = Object.keys(CARS.data).find((x) => keyRe.test(x)); if (!k) return null;
  const vs = CARS.data[k]; const y = (l) => Number((String(l).match(/approved (\d{4})/) || [])[1] || 0);
  const best = vs.slice().sort((a, b) => Math.abs(y(a[0]) - yearWanted) - Math.abs(y(b[0]) - yearWanted))[0];
  return { key: k, id: best[1], label: best[0] };
};
const everyday = (kmYear, label = 'Everyday driving') => ({ trip_type: 'other', label, dest_km: Math.round((kmYear / (2 * 5 * 52)) * 100) / 100, freq_n: 5, freq_unit: 'week', seats_needed: 2, trailer: 'none', coverage: 'must_ev' });
// Christian's real case from the 6.12 walk: Wetzikon, no home charging, no commute, a day trip and a holiday
const christianReal = () => {
  const p = emptyProfile();
  Object.assign(p, { postal_code: '8620', home_address: 'Weiherstrasse 2', charging_at_work: 'no_car_commute', home_charging_status: 'no', fixed_parking: 'no', trips_source: 'user' });
  p.current_car = { ...p.current_car, targa_id: '1BB439', first_registration: '2015-06', odometer_km: 150000, value_today_chf: 15000, approval_year: 2007 };
  p.target_ev = { size: 'M', purchase: 'used', price_chf: 20000 };
  p.trips = [presetTrip(TRIP_PRESETS.find((x) => x[0] === 'day')), presetTrip(TRIP_PRESETS.find((x) => x[0] === 'holiday'))];
  return p;
};
const seed = (p, label = 'BMW 530xd', id = '1BB439') => { fresh(); store.profile = sanitizeProfile(p); store.carLabels[id] = label; store.yearsKept = 6; saveStore(); };

export const SCEN = {
  // 1 – Verdict on the edge: no "Tell us … decides", own title; km note and "add everyday driving" button work
  async N1() {
    seed(christianReal());
    const b = await runAll(['B4', 'B3', 'B2'], { quiet: true });
    const M = b3Model(res('B3')); const V = overallVerdict();
    const sum1 = await summaryText(); const costs1 = await show('B3');
    const kmBefore = res('B3')?.lines?.find((l) => l.kind === 'current_car')?.energy_detail?.km_per_year;
    // 7 Dec: the km from the odometer are used in the background (no yellow box, no button, trips on screen unchanged)
    const hasBtn = [...document.querySelectorAll('main button')].find((x) => /Add .*km a year of everyday driving/.test(x.textContent));
    const info = { flips: !!M.scen?.flips, saving: M.saving, kind: V.kind, title: V.title, why: V.why, kmBefore, trips: (store.profile.trips || []).map((t) => t.label) };
    return log('N1 Verdetto sul filo, km dal contachilometri, fine vita', [
      ['n8n ok', b && !b.need?.length, b?.need],
      ['no broken sentence in Summary', !/Tell us what the two cars/.test(sum1) && !/One more figure and we can decide/.test(sum1) || !M.scen?.flips, sum1.slice(0, 400)],
      ['on the edge → "About the same cost"', !M.scen?.flips || V.title === 'About the same cost', V.title],
      ['km from the odometer counted without a button (≥ 11’000 km a year)', kmBefore >= 11000, kmBefore],
      ['no yellow km box and no extra button', !hasBtn && !/We count about [\d’ ]+ km a year/.test(costs1)],
      ['trips on screen unchanged (2 trips, no odometer trip)', (store.profile.trips || []).length === 2 && !(store.profile.trips || []).some((t) => /odometer/i.test(t.label)), info.trips],
      ['end of life: BMW 2015 with 150’000 km lasts about 4 more years', /would probably last only about [34] more years|will probably last only about [34] more years/.test(costs1), (costs1.match(/[^\n]*last only about[^\n]*/) || [])[0]],
      ['no NaN in Summary or Costs', noNaN(sum1) && noNaN(costs1)],
    ], info);
  },
  // 2 – Climate: Summary line = Climate page, right fuel, no "0.0 t"; diesel and petrol at 3'000 / 8'000 / 15'000 km
  async N2() {
    await loadCars();
    const golf = carId(/^VW\|GOLF \(petrol\)$|^VOLKSWAGEN\|GOLF \(petrol\)$|GOLF \(petrol\)/i, 2016);
    const cars = [['diesel', '1BB439', 'BMW 530xd', 2015], ['petrol', golf?.id, golf?.label || 'VW Golf', 2016]];
    const rows = [], checks = [];
    for (const [fuel, id, label, yr] of cars) {
      if (!id) { checks.push([`${fuel} car found in cars.json`, false]); continue; }
      for (const km of [3000, 8000, 15000]) {
        const p = emptyProfile();
        Object.assign(p, { postal_code: '8001', charging_at_work: 'no_car_commute', home_charging_status: 'yes', fixed_parking: 'yes', trips_source: 'user' });
        p.current_car = { ...p.current_car, targa_id: id, first_registration: `${yr}-06`, odometer_km: km * (2026 - yr), value_today_chf: 12000 };
        p.target_ev = { size: 'M', purchase: 'new', price_chf: null }; p.trips = [everyday(km)];
        seed(p, label, id);
        await runAll(['B7'], { quiet: true });
        const r = res('B7'); const f = renderB7(r)?.facts || {}; const ks = f.keep_vs_switch || {};
        const page = await show('B7'); let sum = await summaryText();
        // 6 Dec (night): the Summary text can arrive a moment later (twice "" in a full run, fine alone) – wait up to 5 s for the line
        const lineOf = (t) => { const ls = t.split('\n').map((l) => l.trim()); const ci = ls.indexOf('Climate impact'); return ci < 0 ? '' : (ls.slice(ci + 1, ci + 4).find((l) => l && l !== '›') || ''); };
        for (let k = 0; k < 10 && !lineOf(sum); k++) { await sleep(500); sum = txt(); }
        const line = lineOf(sum);
        rows.push({ fuel, km, kmUsed: r?.calculated_for?.annual_km, refFuel: (r?.variants || [])[0]?.reference_fuel, saving: ks.saving_t_per_year, line });
        checks.push([`${fuel} ${km} km: no "0.0 t"`, !/0\.0 t/.test(page) && !/0\.0 t/.test(sum)]);
        checks.push([`${fuel} ${km} km: page names the right fuel`, new RegExp(`new ${fuel}`, 'i').test(page), page.slice(0, 300)]);   // 13 Dec: the whole-life sentence left the key card; "New diesel …" is in the charts
        checks.push([`${fuel} ${km} km: Summary does not name the other fuel`, !new RegExp(fuel === 'diesel' ? 'petrol' : 'diesel').test(line), line]);
        checks.push([`${fuel} ${km} km: Summary line matches the page`, ks.saving_t_per_year == null || (ks.saving_t_per_year >= 0.1 ? (ks.keep_t_per_year > 0 && line.includes('−' + fmt.n(Math.round((ks.saving_t_per_year / ks.keep_t_per_year) * 100)) + ' %')) : ks.saving_t_per_year > -0.1 ? /About the same/.test(line) : /no CO2 yet/.test(line)), { line, s: ks.saving_t_per_year }]);
      }
      const s = rows.filter((x) => x.fuel === fuel).map((x) => x.saving);
      checks.push([`${fuel}: more km → more CO2 saved`, s.every((v, i) => i === 0 || v >= s[i - 1]), s]);
    }
    return log('N2 Clima coerente', checks, { rows });
  },
  // 3 – Summary = Costs = PDF, for three profiles, also after another topic has run
  async N3() {
    const profiles = [['Christian, real case', christianReal()], ['Christian, app data', Example.profile(false)], ['Low km city car', (() => { const p = Example.profile(false); p.trips = [everyday(4000)]; p.target_ev = { size: 'S', purchase: 'new', price_chf: null }; return p; })()]];
    const checks = [], info = [];
    for (const [name, p] of profiles) {
      seed(p);
      await runAll(['B4', 'B3'], { quiet: true });
      const costs = await show('B3'); const big = firstCHF(costs, /What does it cost you\?\s*CHF ([\d’]+)/);
      const sum = await summaryText(); const sv = firstCHF(sum, /costs about CHF ([\d’]+) (?:less|more)/) ?? firstCHF(sum, /keeping your [^,]+ costs about CHF ([\d’]+) less/);
      await runAll(['B2', 'B7'], { quiet: true });
      const costs2 = await show('B3'); const big2 = firstCHF(costs2, /What does it cost you\?\s*CHF ([\d’]+)/);
      const sum2 = await summaryText(); const sv2 = firstCHF(sum2, /costs about CHF ([\d’]+) (?:less|more)/) ?? firstCHF(sum2, /keeping your [^,]+ costs about CHF ([\d’]+) less/);
      const pdf = pdfText();
      info.push({ name, big, sv, big2, sv2 });
      checks.push([`${name}: Summary = Costs`, big != null && big === sv, { big, sv }]);
      checks.push([`${name}: still equal after Charging and Climate`, big2 != null && big2 === sv2, { big2, sv2 }]);
      checks.push([`${name}: PDF has the same amount`, big2 != null && pdf.includes(fmt.n(big2)), big2]);
    }
    return log('N3 Summary = Costs = PDF', checks, info);
  },
  // 4 – Depreciation: values fall every year, never negative, plausible shares
  async N4() {
    const checks = [], info = [];
    for (const [name, p] of [['BMW 2015, 150’000 km', Example.profile(false)], ['BMW 2015, low km', (() => { const x = Example.profile(false); x.current_car.odometer_km = 60000; x.trips = [everyday(5000)]; return x; })()], ['new EV', (() => { const x = Example.profile(false); x.target_ev = { size: 'M', purchase: 'new', price_chf: null }; return x; })()]]) {
      seed(p); await runAll(['B4', 'B3'], { quiet: true });
      const r = res('B3'); const cur = (r?.lines || []).find((l) => l.kind === 'current_car'); const ev = (r?.lines || []).find((l) => l.kind === 'option' && l.selected) || (r?.lines || []).find((l) => l.kind === 'option');
      const vc = (cur?.years || []).map((y) => (y.value_after.min + y.value_after.max) / 2), ve = (ev?.years || []).map((y) => (y.value_after.min + y.value_after.max) / 2);
      const pc = cur?.value_today_chf ?? p.current_car.value_today_chf, pe = ev?.price_today_chf;
      info.push({ name, cur: vc.slice(0, 8).map(Math.round), ev: ve.slice(0, 8).map(Math.round), pc, pe });
      checks.push([`${name}: current car value falls every year`, vc.every((v, i) => i === 0 || v <= vc[i - 1]), vc.slice(0, 8)]);
      checks.push([`${name}: EV value falls every year`, ve.every((v, i) => i === 0 || v <= ve[i - 1]), ve.slice(0, 8)]);
      checks.push([`${name}: no negative values`, [...vc, ...ve].every((v) => v >= 0)]);
      checks.push([`${name}: current car keeps 15–45 % after 5 years`, vc[4] / pc >= 0.15 && vc[4] / pc <= 0.45, vc[4] / pc]);
    }
    return log('N4 Deprezzamento', checks, info);
  },
  // 5 – Lifestyle suggests the chosen type, new and used
  async N5() {
    const checks = [], info = [];
    for (const size of ['S', 'M', 'U', 'L']) for (const purchase of ['new', 'used']) {
      const p = Example.profile(false); p.target_ev = { size, purchase, price_chf: null };
      seed(p); await runAll(['B4'], { quiet: true });
      const r = res('B4'); const b = Results.build('B4') || {};
      const shownSize = Object.keys(SIZE_NAME).find((k) => (b.big?.value || '').startsWith(SIZE_NAME[k])) || null;
      info.push({ size, purchase, shownSize, big: b.big?.value, no_option: r?.no_option });
      checks.push([`${size} ${purchase}: Lifestyle shows the chosen type`, r?.no_option || shownSize === size, { shownSize, big: b.big?.value }]);
    }
    return log('N5 Auto suggerita = auto scelta', checks, info);
  },
  // 6 – Question counter: the total does not jump while you answer (multi-topic queue, with and without commute)
  async N6() {
    const PATCH = {
      1: (p) => { p.postal_code = '8620'; },
      2: (p, v) => { if (v.commute) { p.charging_at_work = 'parking_no_charger'; p.work_postal_code = '8001'; const c = p.trips.find((t) => t.trip_type === 'commute'); if (c) { c.dest_km = 25; c.freq_n = 5; } } else p.charging_at_work = 'no_car_commute'; },
      3: (p, v) => { p.trips_source = 'user'; p.trips = [presetTrip(TRIP_PRESETS.find((x) => x[0] === 'day'))]; if (v.commute) p.trips.push(presetTrip(TRIP_PRESETS.find((x) => x[0] === 'commute'))); },
      4: () => { }, 5: (p) => { p.home_charging_status = 'yes'; p.fixed_parking = 'yes'; p.housing_type = 'house_owner'; },
      6: () => { store.session.charging_interest = ['everyday']; },
      // block 7 only picks the car; block 8 asks registration, mileage and value (as in the real form)
      7: (p) => { p.current_car = { ...p.current_car, targa_id: '1BB439' }; },
      8: (p) => { p.current_car.first_registration = '2015-06'; p.current_car.odometer_km = 150000; p.current_car.value_today_chf = 15000; }, 9: (p) => { p.target_ev = { size: 'M', purchase: 'used', price_chf: 20000 }; }, 10: (p) => { p.target_ev.extra_cash_chf = 0; },
      11: () => { }, 12: () => { },
    };
    const checks = [], info = [];
    for (const [queue, v] of [[['B4', 'B3'], { commute: false }], [['B4', 'B3'], { commute: true }], [['B1', 'B2', 'B3'], { commute: true }], [['B2'], { commute: false }]]) {
      fresh(); store.queue = queue.slice(); store.session = { barrier: 'MULTI' }; ui.barrier = queue.length > 1 ? 'MULTI' : queue[0];
      ui.flow = { history: [], ownTrips: false, forced: null, current: null }; const seq = [];
      for (let k = 0; k < 14; k++) {
        const nb = Questions.nextBlock(); if (nb == null) break;
        ui.flow.current = nb; ui.draft = clone(store.profile);
        const el = Questions.view(); const lab = el.querySelector?.('.lab')?.textContent || (nb === 6 ? '(topics)' : '');
        seq.push(`${nb}:${lab.replace('Question ', '')}`);
        const d = clone(store.profile); PATCH[nb]?.(d, v); commitDraft(d); ui.flow.history.push(nb);
      }
      const nums = seq.map((s) => (s.match(/(\d+) of (\d+)/) || []).slice(1).map(Number)).filter((x) => x.length);
      const totals = [...new Set(nums.map((x) => x[1]))];
      info.push({ queue: queue.join('+'), commute: v.commute, seq });
      checks.push([`${queue.join('+')} ${v.commute ? 'with' : 'without'} commute: total stays the same`, totals.length <= 1, seq]);
      checks.push([`${queue.join('+')} ${v.commute ? 'with' : 'without'} commute: counts 1, 2, 3…`, nums.every((x, i) => x[0] === i + 1), seq]);
    }
    go('home');
    return log('N6 Contatore delle domande', checks, info);
  },
  // 7 – Postal codes and addresses
  async N7() {
    const checks = [], info = [];
    for (const plz of ['8000', '8001', '8620', '1000', '1200', '3000', '4000', '6500', '6900', '7000', '9000', '3920', '1950', '2500']) {
      const n = placeName(plz); info.push([plz, n]); checks.push([`${plz} is known`, !!n, n]);
    }
    for (const bad of ['9999', '0000', '123', '80001']) checks.push([`${bad} is refused`, !placeName(bad)]);
    for (const [plz, street, town] of [['8620', 'Weiherstrasse 2', 'Wetzikon'], ['9000', 'Rorschacher Strasse 46', 'St. Gallen'], ['8001', 'Bahnhofstrasse 1', 'Zürich'], ['6900', 'Via Nassa 1', 'Lugano'], ['3920', 'Bahnhofstrasse 1', 'Zermatt']]) {
      try {
        const q = encodeURIComponent(`${street} ${plz}`);
        const j = await (await fetch(`https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${q}&type=locations&origins=address&limit=3`)).json();
        const lab = (j.results || []).map((x) => String(x.attrs?.label || '').replace(/<[^>]+>/g, '')).join(' | ');
        info.push([plz, street, lab]);
        checks.push([`${street}, ${plz} → ${town}`, new RegExp(town.split(' ')[0], 'i').test(lab) && lab.includes(plz), lab]);
      } catch (e) { checks.push([`${street}, ${plz} geocoded`, false, e.message]); }
    }
    return log('N7 CAP e indirizzi', checks, info);
  },
  // 8 – Car database: the most common cars in Switzerland are in the list
  async N8() {
    await loadCars();
    const want = [['VW', 'GOLF'], ['VW', 'TIGUAN'], ['VW', 'POLO'], ['VW', 'PASSAT'], ['VW', 'ID.3'], ['VW', 'ID.4'], ['SKODA', 'OCTAVIA'], ['SKODA', 'KODIAQ'], ['SKODA', 'KAROQ'], ['SKODA', 'FABIA'], ['SKODA', 'SUPERB'], ['SKODA', 'ENYAQ'],
      ['TESLA', 'MODEL 3'], ['TESLA', 'MODEL Y'], ['TOYOTA', 'YARIS'], ['TOYOTA', 'COROLLA'], ['TOYOTA', 'RAV4'], ['TOYOTA', 'C-HR'], ['FORD', 'KUGA'], ['FORD', 'FOCUS'], ['FORD', 'FIESTA'],
      ['BMW', '3 SERIES'], ['BMW', 'X1'], ['BMW', 'X3'], ['BMW', '5 SERIES'], ['MERCEDES', 'A-CLASS'], ['MERCEDES', 'C-CLASS'], ['MERCEDES', 'GLC'], ['AUDI', 'A3'], ['AUDI', 'A4'], ['AUDI', 'A6'], ['AUDI', 'Q3'], ['AUDI', 'Q5'],
      ['RENAULT', 'CLIO'], ['RENAULT', 'CAPTUR'], ['RENAULT', 'MEGANE'], ['RENAULT', 'ZOE'], ['PEUGEOT', '208'], ['PEUGEOT', '2008'], ['PEUGEOT', '3008'], ['OPEL', 'CORSA'], ['OPEL', 'ASTRA'], ['FIAT', '500'], ['FIAT', 'PANDA'],
      ['HYUNDAI', 'TUCSON'], ['HYUNDAI', 'KONA'], ['HYUNDAI', 'I20'], ['KIA', 'SPORTAGE'], ['KIA', 'NIRO'], ['DACIA', 'DUSTER'], ['DACIA', 'SANDERO'], ['MINI', 'COOPER'], ['SEAT', 'LEON'], ['SEAT', 'IBIZA'], ['CUPRA', 'FORMENTOR'],
      ['VOLVO', 'XC40'], ['VOLVO', 'XC60'], ['MAZDA', 'CX-5'], ['SUZUKI', 'SWIFT'], ['SUZUKI', 'VITARA'], ['SUBARU', 'FORESTER'], ['SUBARU', 'OUTBACK'], ['NISSAN', 'QASHQAI'], ['NISSAN', 'JUKE'], ['POLESTAR', '2'], ['BYD', 'ATTO']];
    const keys = Object.keys(CARS.data || {}); const brands = new Set(keys.map((k) => k.split('|')[0]));
    const alias = { VW: ['VW', 'VOLKSWAGEN'], MERCEDES: ['MERCEDES-BENZ', 'MERCEDES'] };
    const missing = [];
    for (const [b, m] of want) {
      const bs = alias[b] || [b];
      const hit = keys.some((k) => { const [kb, km] = k.split('|'); return bs.some((x) => kb.toUpperCase().startsWith(x)) && km.toUpperCase().replace(/\s+/g, ' ').includes(m); });
      if (!hit) missing.push(`${b} ${m}`);
    }
    const glued = keys.filter((k) => k.split('|')[1].replace(/ \(.*$/, '').split(' ').some((t) => /[A-Z]{2,}\d+(\.\d)?[A-Z]{2,}|[A-Z]{3,}\d\.\d/.test(t)));
    const tesla = keys.filter((k) => /^TESLA\|/.test(k));
    // 6 Dec (evening): the full TAS export – Christian's BMW is a version of the 5 Series, every version shows its consumption
    const bmw5 = CARS.data['BMW|5 SERIES (diesel)'] || [];
    const christian = bmw5.find(([, n]) => n === '1BB439');
    const allV = Object.values(CARS.data).flat(); const withCons = allV.filter(([l]) => /(l|kWh)\/100 km/.test(l)).length;
    const listOk = (window.TAS_MODELS || []).length > 2000 && (window.TAS_MODELS || []).every((x) => CARS.data[`${x[0]}|${x[1]}`]);
    return log('N8 Database auto', [
      [`${want.length - missing.length} of ${want.length} common models found`, missing.length === 0, missing],
      ['Tesla models can be told apart (Model 3 / Y / S / X)', tesla.some((k) => /MODEL [3SXY]/.test(k)), tesla],
      ['fewer than 10 model names glued to engine codes (were 150)', glued.length < 10, `${glued.length}, e.g. ${glued.slice(0, 6).join(', ')}`],
      ["Christian's BMW 530xd (1BB439) is a version of BMW 5 Series (diesel)", !!christian, christian],
      ['at least 80 % of the versions show their consumption', withCons / allV.length >= 0.8, `${withCons} of ${allV.length}`],
      ['every model in the brand/model list has its versions', listOk, (window.TAS_MODELS || []).length],
    ], { brands: brands.size, models: keys.length, versions: allV.length, with_consumption: withCons, missing, glued: glued.length });
  },
  // 9 – Texts on every page at the current width: no NaN, no missing spaces, no placeholders, no overflow
  async N9() {
    seed(Example.profile(false)); await runAll(['B4', 'B3', 'B2', 'B1', 'B7'], { quiet: true });
    const checks = [];
    for (const c of ['B4', 'B3', 'B2', 'B1', 'B7', 'summary']) {
      const t = c === 'summary' ? await summaryText() : await show(c);
      checks.push([`${c}: no NaN / undefined`, noNaN(t)]);
      checks.push([`${c}: no missing space before CHF or km`, !/[a-z]CHF|\dkm\b|CHF\d/.test(t), (t.match(/.{0,20}([a-z]CHF|\dkm\b|CHF\d).{0,20}/) || [])[0]]);
      checks.push([`${c}: no placeholder in brackets`, !/\[ ?(No price data|price per kWh)/i.test(t), (t.match(/.{0,30}\[ ?(No price data|price per kWh).{0,10}/i) || [])[0]]);
      checks.push([`${c}: no horizontal overflow`, overflow() <= 1, overflow()]);
    }
    return log('N9 Testi e layout', checks);
  },
  // 10 – Christian's Word inputs (S1 with today's wording)
  async N10() {
    fresh(); store.profile = sanitizeProfile(Example.profile(true)); store.carLabels['1BB439'] = 'BMW 530xd'; store.example = 'bmw-megane'; store.yearsKept = 5; saveStore();
    await runAll(['B4', 'B3'], { quiet: true });
    const r = res('B3'); const cur = (r?.lines || []).find((l) => l.kind === 'current_car'); const ev = (r?.lines || []).find((l) => l.kind === 'option' && l.price_source === 'user');
    const y = (l) => l?.years?.find((x) => x.n === 5); const mid = (b) => (b ? (b.min + b.max) / 2 : null);
    const costs = await show('B3'); const sum = await summaryText(); const pdf = pdfText();
    return log('N10 Christian, input del Word', [
      ['BMW 5 years 41’090', mid(y(cur)?.total_over_n) === 41090, y(cur)?.total_over_n], ['Mégane 5 years 29’950', mid(y(ev)?.total_over_n) === 29950, y(ev)?.total_over_n],
      ['difference 11’140', mid(y(ev)?.saving_vs_current) === 11140], ['cash 5’000', mid(ev?.cash_need_today_chf) === 5000],
      ['Costs shows 11’140 and cash 5’000', /11’140/.test(costs) && /Cash you need[\s\S]{0,40}5’000/.test(costs)],
      ['Summary 11’140 over 5 years', /Over 5 years[^.]*CHF 11’140 less/.test(sum), sum.slice(0, 400)],
      ['PDF same figures', pdf.includes('41’090') && pdf.includes('29’950') && pdf.includes('11’140') && pdf.includes('5’000')],
    ]);
  },
  // ===== Round 3 (6 Dec, evening): edge cases =====
  // 11 – The kind of current car: electric, plug-in, hybrid, gas, very old, brand new, none
  async N11() {
    await loadCars();
    const cases = [
      ['electric (Tesla Model 3)', /^TESLA\|MODEL 3 \(electric\)$/, 2021], ['plug-in hybrid (VW Golf)', /^VW\|GOLF \(petrol plug-in\)$/, 2020],
      ['petrol hybrid (Toyota Yaris)', /^TOYOTA\|YARIS \(petrol hybrid\)$/, 2021], ['natural gas (Skoda Octavia)', /^SKODA\|OCTAVIA \(natural gas\)$/, 2018],
      ['petrol, 1996 (VW Golf)', /^VW\|GOLF \(petrol\)$/, 1996], ['diesel, 2025 (Skoda Octavia)', /^SKODA\|OCTAVIA \(diesel\)$/, 2025], ['no car', null, null]];
    const checks = [], info = [];
    for (const [name, re, y] of cases) {
      const p = christianReal(); p.trips.push(everyday(10000));
      let car = null;
      if (re) { car = carId(re, y); if (!car) { checks.push([`${name}: in the car database`, false]); continue; }
        p.current_car = { ...p.current_car, targa_id: car.id, first_registration: `${y}-06`, odometer_km: Math.max(3000, (2026 - y) * 12000), value_today_chf: y < 2000 ? 800 : y > 2024 ? 32000 : 15000, approval_year: y }; }
      else p.current_car = { ...p.current_car, targa_id: 'skipped' };
      seed(p, car ? `${car.key.split('|')[0]} ${car.key.split('|')[1]}` : '—', car ? car.id : 'skipped');
      const b = await runAll(['B4', 'B3', 'B7'], { quiet: true });
      const r3 = res('B3'), r7 = res('B7'); const cur = r3?.lines?.find((l) => l.kind === 'current_car'); const y6 = cur?.years?.find((q) => q.n === 6);
      const v7 = (r7?.variants || []).find((x) => x.class_id === r7?.start?.class_id) || (r7?.variants || [])[0]; const b2t = r7?.block2?.type ?? v7?.block2?.type ?? null;
      const costs = await show('B3'); const clim = await show('B7'); const sum = await summaryText(); const V = overallVerdict();
      const row = { name, id: car?.id, label: car?.label, need: b?.need, noRef: r3?.no_reference ?? null, block2: b2t, v_title: V?.title, v_why: V?.why, tax6: y6?.items?.tax, energy6: y6?.items?.energy, clim: (clim.match(/About the same|No saving yet|[\d.]+ t\s*CO2 a year/) || [])[0] };
      info.push(row);
      checks.push([`${name}: Costs, Climate, Summary without NaN`, noNaN(costs) && noNaN(clim) && noNaN(sum), row]);
      checks.push([`${name}: a verdict, and no broken "Tell us your current car is…" sentence`, !!V?.title && !/Tell us (your current car is|we have no)/.test(sum), { title: V?.title, why: V?.why }]);
      if (/hybrid \(|petrol, |diesel, /.test(name) && !/plug-in/.test(name)) checks.push([`${name}: the keep-your-car line is computed`, !!cur && y6?.items?.energy > 0, row]);
      if (/plug-in/.test(name)) checks.push([`${name}: costs are compared (not "out of scope")`, !!cur, row]);
      if (/plug-in|hybrid \(/.test(name)) checks.push([`${name}: climate compares keep vs switch`, b2t === '2a', row]);
      // 6 Dec (second round): natural gas is now compared, in kg of gas at the price of Swiss CNG stations
      if (/natural gas/.test(name)) { checks.push([`${name}: costs are compared, gas counted in kg`, !!cur && y6?.items?.energy > 0 && cur.energy_detail?.unit === 'kg', { ...row, unit: cur?.energy_detail?.unit, kg100: cur?.energy_detail?.l_per_100km }]);
        checks.push([`${name}: the Costs page counts kg of gas and shows the gas price`, /kg per 100 km/.test(energyText(cur) || '') && /Gas price/.test(costs), energyText(cur)]); }
      if (/plug-in/.test(name)) checks.push([`${name}: the electricity it charges is counted`, (res('B3')?.assumptions || []).some((a) => a.key === 'current_car_consumption' && /electricity it charges: [\d.]+ kWh/.test(a.source || '')), (res('B3')?.assumptions || []).find((a) => a.key === 'current_car_consumption')?.source]);
      if (re && !/electric/.test(name)) { const tx = (res('B3')?.assumptions || []).find((a) => a.key === 'tax_current'); checks.push([`${name}: tax from the canton tariff for this car`, /tariff for your car|scaled to your car/.test(tx?.source || ''), { tax: tx?.value, src: tx?.source }]); }
      if (/electric/.test(name)) checks.push([`${name}: says you already drive an electric car`, /already drive an electric car/.test(V?.title || ''), row]);
    }
    return log('N11 Tipo di auto attuale', checks, info);
  },
  // 18 – 7 Dec: end of life of the current car (16 years or 200'000 km): sentence on Costs and in the Summary verdict
  async N18() {
    await loadCars();
    const golf = (y) => carId(/^VW\|GOLF \(petrol\)$/, y);
    const cases = [
      // name, year-month, odometer, value, km a year (trips), EV, years kept, expected
      ['old Golf, keeping cheaper', '2012-06', 170000, 4000, 8000, { size: 'M', purchase: 'new', price_chf: 55000 }, 6, /will probably last only about 2 more years/],
      ['Golf 2008 with 260’000 km', '2008-06', 260000, 1500, 9000, { size: 'M', purchase: 'new', price_chf: 55000 }, 6, /already passed the usual life of a car/],
      ['Golf 2022 with 40’000 km', '2022-06', 40000, 22000, 9000, { size: 'M', purchase: 'new', price_chf: 55000 }, 6, null],
      ['old Golf kept 1 year', '2012-06', 170000, 4000, 8000, { size: 'M', purchase: 'new', price_chf: 55000 }, 1, null],
      ['Golf 2020, 30’000 km a year', '2020-06', 180000, 9000, 30000, { size: 'M', purchase: 'used', price_chf: 25000 }, 6, /about 1 more year\b/],
    ];
    const checks = [], info = [];
    for (const [name, fr, odo, val, km, ev, keep, want] of cases) {
      const car = golf(Number(fr.slice(0, 4))); if (!car) { checks.push([`${name}: Golf in the car database`, false]); continue; }
      const p = christianReal(); p.trips = [everyday(km)];
      p.current_car = { ...p.current_car, targa_id: car.id, first_registration: fr, odometer_km: odo, value_today_chf: val, approval_year: Number(fr.slice(0, 4)) };
      p.target_ev = ev;
      seed(p, 'VW GOLF', car.id); store.yearsKept = keep; saveStore();
      const b = await runAll(['B4', 'B3'], { quiet: true });
      const M = b3Model(res('B3')); const costs = await show('B3'); const sum = await summaryText(); const V = overallVerdict();
      const line = (costs.match(/[^\n]*(last only about|usual life of a car)[^\n]*/) || [])[0] || null;
      const row = { name, need: b?.need, saving: M.saving, N: M.N, age: M.ref?.age_years, kmY: M.ref?.energy_detail?.km_per_year, left: carLifeLeft(M.ref), line, v: V.title, why: V.why };
      info.push(row);
      checks.push([`${name}: no NaN`, noNaN(costs) && noNaN(sum), row]);
      if (want) {
        checks.push([`${name}: Costs says it`, want.test(costs), row]);
        checks.push([`${name}: said once on Costs`, (costs.match(/last only about|usual life of a car/g) || []).length === 1, row]);
        if (V.kind === 'keep' || V.kind === 'close') checks.push([`${name}: Summary verdict says it too`, want.test(V.why || ''), row]);
        if (M.saving < 0) checks.push([`${name}: keeping cheaper → "then you need another car anyway" or "past its life"`, /another car anyway|usual life/.test(line || ''), row]);
      } else checks.push([`${name}: no end-of-life sentence`, !line, row]);
    }
    return log('N18 Fine vita dell’auto attuale', checks, info);
  },
  // 19 – 7 Dec: km from the odometer only in the background (charging, costs, battery, climate), never on screen
  async N19() {
    const checks = [], info = {};
    const p = christianReal(); seed(p);
    const w1 = wireProfile(store.profile, 'B1').trips.length, w4 = wireProfile(store.profile, 'B4').trips.length, w3 = wireProfile(store.profile, 'B3').trips.length, w7 = wireProfile(store.profile, 'B7').trips.length;
    checks.push(['range and car class get only your trips', w1 === 2 && w4 === 2, { w1, w4 }]);
    checks.push(['costs and climate get the odometer km as one more trip', w3 === 3 && w7 === 3, { w3, w7 }]);
    const b = await runAll(['B4', 'B1', 'B2', 'B3', 'B6', 'B7'], { quiet: true });
    checks.push(['n8n ok for all six topics', b && !b.need?.length, b?.need]);
    const pages = {};
    for (const c of ['B1', 'B2', 'B3', 'B4', 'B6', 'B7']) pages[c] = await show(c);
    pages.summary = await summaryText(); pages.pdf = pdfText();
    for (const [k, t] of Object.entries(pages)) checks.push([`${k}: no “odometer” trip on screen`, !/odometer/i.test(t) && noNaN(t), (t.match(/[^\n]*odometer[^\n]*/i) || [])[0]]);
    // 7 Dec (round 3): Summary "Charging from CHF x per 100 km" = the cheapest price on the Charging page, and the Sources there say the same consumption
    const sumB2 = (pages.summary.match(/Charging from CHF ([\d.]+) per 100 km/) || [])[1];
    checks.push(['Summary charging price is on the Charging page', !!sumB2 && pages.B2.includes(sumB2), { sumB2 }]);
    const kwhTxt = (pages.B2.match(/Consumption of (?:the example car|your electric car[^\n]*)\n([\d.]+) kWh/) || [])[1];
    checks.push(['Charging sources: the consumption of your electric car (as in Costs)', /Consumption of your electric car/.test(pages.B2), kwhTxt]);
    checks.push(['your trips are still 2 after all topics', (store.profile.trips || []).length === 2, (store.profile.trips || []).map((t) => t.label)]);
    const km7 = res('B7')?.calculated_for?.annual_km, km3 = res('B3')?.lines?.find((l) => l.kind === 'current_car')?.energy_detail?.km_per_year;
    Object.assign(info, { km7, km3, b1r90: res('B1')?.coverage?.r90_km });
    checks.push(['Climate and Costs count the same km a year (≈ 13’000)', km7 > 11000 && km3 > 11000 && Math.abs(km7 - km3) < 500, { km7, km3 }]);
    checks.push(['Range still from your trips only (r90 well above an everyday trip)', (res('B1')?.coverage?.r90_km ?? res('B1')?.coverage?.r100_km ?? 0) > 100, res('B1')?.coverage]);
    // no extra trip when the trips already explain the odometer, when there is "Other everyday driving", without odometer, or with an absurd odometer
    const q = christianReal(); q.trips.push(everyday(10000)); checks.push(['trips cover the odometer → nothing added', wireProfile(sanitizeProfile(q), 'B3').trips.length === 3]);
    const o = christianReal(); o.trips.push(presetTrip(['other', 'Other everyday driving', 15, 6, 'week', 'CH'])); checks.push(['"Other everyday driving" present → nothing added', wireProfile(sanitizeProfile(o), 'B3').trips.length === 3]);
    const n = christianReal(); n.current_car.odometer_km = null; checks.push(['no odometer → nothing added', wireProfile(sanitizeProfile(n), 'B3').trips.length === 2]);
    const a = christianReal(); a.current_car.first_registration = '2024-06'; a.current_car.odometer_km = 600000; checks.push(['600’000 km in 2.5 years (typing error) → nothing added', wireProfile(sanitizeProfile(a), 'B3').trips.length === 2]);
    const y = christianReal(); y.current_car.first_registration = '2026-06'; checks.push(['car younger than a year → nothing added', wireProfile(sanitizeProfile(y), 'B3').trips.length === 2]);
    return log('N19 Km dal contachilometri dietro le quinte', checks, info);
  },
  // 20 – 7 Dec: no "how many people" question; the trailer question still works; seats always 4 on the wire
  async N20() {
    const checks = [];
    const p = christianReal(); p.trips.forEach((t) => { t.seats_needed = 7; t.people = 6; }); seed(p);
    checks.push(['an old answer "6–7 people" is not sent any more', wireProfile(store.profile, 'B4').trips.every((t) => t.seats_needed === 4 && t.people === undefined), wireProfile(store.profile, 'B4').trips.map((t) => t.seats_needed)]);
    const html = document.documentElement.innerHTML;
    checks.push(['the question text "How many people" is gone from the app', !/How many people|people travel|Who travels/i.test(Object.values(BLOCKS).map((b) => b.title + ' ' + (b.why || '')).join(' ')), null]);
    checks.push(['the PDF has no People column', !/"People"/.test(pdfText())]);
    // trailer: caravan on the holiday → the car class needs a towbar
    const t = christianReal(); t.trips[1].trailer = 'large'; seed(t);
    await runAll(['B4'], { quiet: true }); const r4 = res('B4'); const sel = (r4?.class_options || []).find((o) => o.selected) || (r4?.class_options || [])[0];
    const pg = await show('B4');
    // the chosen type and budget are kept; the caravan trip is either covered (towbar) or done with a rental car, and the class that covers it is offered
    checks.push(['caravan → towbar on the chosen class, or a rental day plus a class with a caravan towbar', !!sel && (sel.towbar === 'large' || (/rental car/.test(pg) && (r4?.reference?.towbar === 'large' || (r4?.class_options || []).some((o) => o.towbar === 'large')))), { cls: sel?.class_id, towbar: sel?.towbar, ref: r4?.reference?.class_id, refTow: r4?.reference?.towbar }]);
    checks.push(['Lifestyle page without NaN', noNaN(pg)]);
    return log('N20 Niente domanda sulle persone, rimorchio ok', checks);
  },
  // 21 – 7 Dec: edge cases of the new parts (end of life and odometer km) with odd answers
  async N21() {
    const checks = [], info = [];
    const cases = [
      ['kept 12 years', (p) => {}, 12, /last only about 4 more years/],
      ['odometer 0', (p) => { p.current_car.odometer_km = 0; }, 6, /last only about [45] more years/],
      ['no registration date', (p) => { p.current_car.first_registration = null; }, 6, null],
      ['registered in the future', (p) => { p.current_car.first_registration = '2027-06'; }, 6, null],
      ['2 million km', (p) => { p.current_car.odometer_km = 2000000; }, 6, null],
      ['no current car', (p) => { p.current_car = { ...p.current_car, targa_id: 'skipped' }; }, 6, null],
    ];
    for (const [name, f, keep, want] of cases) {
      const p = christianReal(); f(p); seed(p); store.yearsKept = keep; saveStore();
      const b = await runAll(['B4', 'B3', 'B7'], { quiet: true });
      const costs = await show('B3'); const clim = await show('B7'); const sum = await summaryText(); const V = overallVerdict();
      const line = (costs.match(/[^\n]*(last only about|usual life of a car)[^\n]*/) || [])[0] || null;
      const row = { name, need: b?.need, line, v: V.title, why: V.why, left: (() => { try { return carLifeLeft(b3Model(res('B3')).ref); } catch (e) { return String(e); } })(), wire3: wireProfile(store.profile, 'B3').trips.length };
      info.push(row);
      checks.push([`${name}: pages without NaN or "0 more years"`, noNaN(costs) && noNaN(clim) && noNaN(sum) && !/about 0 more year|-\d+ more year/.test(costs + sum), row]);
      if (want) checks.push([`${name}: end-of-life sentence`, want.test(costs), row]);
      if (name === 'registered in the future' || name === 'no registration date') checks.push([`${name}: no odometer trip and no odd life sentence`, row.wire3 === 2 && !/usual life/.test(costs), row]);
      if (name === '2 million km') checks.push([`${name}: odometer ignored for the km a year`, row.wire3 === 2, row]);
      if (name === 'no current car') checks.push([`${name}: no end-of-life sentence and no odometer trip`, !line && row.wire3 === 2, row]);
    }
    return log('N21 Casi limite: fine vita e contachilometri', checks, info);
  },
  // 17 – Tax of the same BMW 530xd in 12 cantons (exact tariff or TCS estimate), and Charging opened before Costs
  async N17() {
    const places = [['8620', 'ZH', 668], ['3011', 'BE', 493], ['4051', 'BS', null], ['1201', 'GE', null], ['1003', 'VD', 792], ['5000', 'AG', 367], ['9000', 'SG', 632], ['6003', 'LU', null], ['6900', 'TI', null], ['7000', 'GR', null], ['2000', 'NE', null], ['8750', 'GL', 583]];
    const checks = [], info = [];
    for (const [plz, ct, expect] of places) {
      const p = christianReal(); p.postal_code = plz; p.home_address = null; p.trips.push(everyday(9400)); seed(p);
      await runAll(['B3'], { quiet: true });
      const tx = (res('B3')?.assumptions || []).find((a) => a.key === 'tax_current');
      const row = { plz, ct, tax: tx?.value, src: tx?.source };
      info.push(row);
      checks.push([`${ct} (${plz}): tax of this car, not the size average`, /tariff for your car|scaled to your car/.test(tx?.source || '') && tx?.value > 0, row]);
      if (expect) checks.push([`${ct}: CHF ${expect} as in the canton tariff`, Math.abs((tx?.value || 0) - expect) <= 2, row]);
    }
    // Charging before Costs: the consumption must become the one of Costs without opening Costs
    const p = christianReal(); p.trips.push(everyday(9400)); seed(p);
    await runAll(['B2'], { quiet: true }); delete store.results.B3; showResult('B2');
    for (let i = 0; i < 40 && !store.results.B3; i++) await new Promise((z) => setTimeout(z, 500));
    const own = (store.results.B3?.response?.result?.lines || []).find((l) => l.selected)?.energy_detail?.kwh_per_100km;
    const b2 = b2WithOwnKwh(store.results.B2?.response?.result || {});
    checks.push(['Charging opened first: Costs is fetched and Charging uses its consumption', !!own && Math.abs((b2.cost_basis?.kwh_per_100km || 0) - Math.round(own * 10) / 10) < 0.1, { own, b2: b2.cost_basis?.kwh_per_100km }]);
    return log('N17 Tassa per cantone e Charging prima di Costs', checks, info);
  },
  // 12 – Extreme yearly km: none, 500, 60'000, 150'000
  async N12() {
    const cases = [['no trips', []], ['500 km a year', [everyday(500)]], ['60’000 km a year', [everyday(60000)]], ['150’000 km a year', [everyday(150000)]]];
    const checks = [], info = [];
    for (const [name, trips] of cases) {
      const p = christianReal(); p.trips = trips; seed(p);
      const b = await runAll(['B4', 'B3', 'B7', 'B6'], { quiet: true });
      const M = b3Model(res('B3') || {}); const r7 = res('B7'); const costs = await show('B3'); const clim = await show('B7'); const bat = await show('B6'); const sum = await summaryText();
      const row = { name, need: b?.need, saving: M.saving, evTot: M.evTot, refTot: M.refTot, km: res('B3')?.lines?.find((l) => l.kind === 'current_car')?.energy_detail?.km_per_year, b7km: r7?.calculated_for?.annual_km, sav7: r7?.block2?.saving_t_per_year, st3: store.results.B3?.response?.status, st7: store.results.B7?.response?.status };
      info.push(row);
      checks.push([`${name}: no NaN on Costs, Climate, Battery, Summary`, noNaN(costs) && noNaN(clim) && noNaN(bat) && noNaN(sum), row]);
      if (trips.length) checks.push([`${name}: totals are finite and positive`, Number.isFinite(M.evTot) && M.evTot > 0 && Number.isFinite(M.refTot) && M.refTot > 0, row]);
      else checks.push([`${name}: the app asks for trips instead of showing numbers`, !Number.isFinite(M.saving) || /trip/i.test(sum), row]);
      if (trips.length) checks.push([`${name}: Costs and Climate use the same km a year`, Math.abs((row.km || 0) - (row.b7km || 0)) <= 200, row]);
    }
    const s = info.filter((x) => Number.isFinite(x.sav7)).map((x) => x.sav7);
    checks.push(['climate saving grows with km', s.every((x, i) => i === 0 || x >= s[i - 1]), s]);
    const sv = info.filter((x) => Number.isFinite(x.saving)).map((x) => x.saving);
    checks.push(['cost saving of the EV grows with km', sv.every((x, i) => i === 0 || x >= sv[i - 1]), sv]);
    return log('N12 Km estremi', checks, info);
  },
  // 13 – Extreme money: car worth 0 or 250'000, EV for 1'000 or 300'000
  async N13() {
    const cases = [['your car worth CHF 0', { value_today_chf: 0 }, null], ['your car worth CHF 250’000', { value_today_chf: 250000 }, null],
      ['EV for CHF 1’000', null, 1000], ['EV for CHF 300’000', null, 300000]];
    const checks = [], info = [];
    for (const [name, cc, price] of cases) {
      const p = christianReal(); p.trips.push(everyday(10000)); if (cc) Object.assign(p.current_car, cc); if (price) p.target_ev = { ...p.target_ev, price_chf: price };
      seed(p); await runAll(['B4', 'B3'], { quiet: true });
      const M = b3Model(res('B3') || {}); const costs = await show('B3'); const sum = await summaryText(); const V = overallVerdict();
      const evLoss = M.e?.items?.vehicle, curLoss = M.c?.items?.vehicle;
      const row = { name, saving: M.saving, net: M.net, price: M.price, sale: M.sale, evEnd: M.evEnd, refEnd: M.refEnd, evLoss, curLoss, v: V?.title };
      info.push(row);
      checks.push([`${name}: no NaN, a verdict`, noNaN(costs) && noNaN(sum) && !!V?.title, row]);
      checks.push([`${name}: value loss never negative`, !(evLoss < 0) && !(curLoss < 0), row]);
      checks.push([`${name}: value after the years not above the value today`, !(M.evEnd > (M.price || Infinity) + 1) && !((M.sale || 0) > 0 && M.refEnd > M.sale + 1), row]);
    }
    const r1 = info.find((x) => /1’000/.test(x.name)), r3 = info.find((x) => /300’000/.test(x.name));
    checks.push(['cheap EV → electric clearly cheaper; very expensive EV → keeping is cheaper', r1?.saving > 0 && r3?.saving < 0, [r1?.saving, r3?.saving]]);
    return log('N13 Soldi estremi', checks, info);
  },
  // 14 – Places all over Switzerland: tax, home electricity price, stations
  async N14() {
    const plz = [['6500', 'TI'], ['1200', 'GE'], ['3920', 'VS'], ['7000', 'GR'], ['4000', 'BS'], ['8000', 'ZH'], ['8620', 'ZH'], ['9000', 'SG']];
    const checks = [], info = [];
    for (const [pc, kt] of plz) {
      const p = christianReal(); p.postal_code = pc; p.home_address = ''; p.trips.push(everyday(10000)); seed(p);
      const b = await runAll(['B4', 'B3', 'B2'], { quiet: true });
      const r3 = res('B3'), r2 = res('B2'); const A = (k) => (r3?.assumptions || []).find((a) => a.key === k);
      const row = { pc, kt, tax: A('tax_current')?.value, taxSrc: A('tax_current')?.source, el: A('electricity_price')?.value, stations: (JSON.stringify(r2 || {}).match(/"location_name"/g) || []).length, need: b?.need };
      info.push(row);
      checks.push([`${pc} ${kt}: tax of your car known`, Number.isFinite(row.tax) && row.tax > 0, row]);
      checks.push([`${pc} ${kt}: electricity price known (0.15–0.80 CHF/kWh: this profile charges in public)`, row.el >= 0.15 && row.el <= 0.8, row]);
      if (pc !== '3920') checks.push([`${pc} ${kt}: charging stations found`, row.stations > 0, row]);   // Zermatt is car-free
    }
    const zh = info.find((x) => x.pc === '8620');
    checks.push(['Zurich: tax from engine size and weight (CHF 668 for the BMW 530xd)', zh?.tax === 668, zh]);
    return log('N14 Luoghi', checks, info);
  },
  // 15 – Strange answers: registration in the future, 0 or 2 million km, absurd consumption, fuel price 0
  async N15() {
    const cases = [['registration in the future', { first_registration: '2031-01' }, {}], ['odometer 0 km', { odometer_km: 0 }, {}], ['odometer 2’000’000 km', { odometer_km: 2000000 }, {}],
      ['consumption 0.1 l/100 km', { consumption: 0.1 }, {}], ['consumption 40 l/100 km', { consumption: 40 }, {}], ['fuel price CHF 0', {}, { fuel_price_chf_l: 0 }]];
    const checks = [], info = [];
    for (const [name, cc, ca] of cases) {
      const p = christianReal(); p.trips.push(everyday(10000)); Object.assign(p.current_car, cc); p.cost_assumptions = { ...(p.cost_assumptions || {}), ...ca }; seed(p);
      const b = await runAll(['B4', 'B3', 'B7'], { quiet: true });
      const M = b3Model(res('B3') || {}); const costs = await show('B3'); const clim = await show('B7'); const sum = await summaryText();
      const row = { name, need: b?.need, saving: M.saving, refTot: M.refTot, sav7: res('B7')?.block2?.saving_t_per_year, fuel6: M.c?.items?.energy, v: overallVerdict()?.title };
      info.push(row);
      checks.push([`${name}: no NaN and no crash`, noNaN(costs) && noNaN(clim) && noNaN(sum), row]);
      checks.push([`${name}: numbers stay finite`, [M.saving, M.refTot, row.sav7].every((x) => x == null || Number.isFinite(x)), row]);
    }
    return log('N15 Risposte strane', checks, info);
  },
  // 16 – The same figure everywhere: km a year, car name, EV class, consumption, Summary vs pages
  async N16() {
    const p = christianReal(); p.trips.push(everyday(9400, 'Other everyday driving')); seed(p);
    await runAll(['B4', 'B3', 'B2', 'B1', 'B6', 'B7'], { quiet: true });
    const r3 = res('B3'), r7 = res('B7'), r2 = res('B2'), r4 = res('B4');
    const cur = r3?.lines?.find((l) => l.kind === 'current_car'); const ev = (r3?.lines || []).find((l) => l.selected);
    const b2cons = (b2WithOwnKwh(r2 || {}).assumptions || []).find((a) => /consumption/i.test(`${a.key || ''} ${a.label || ''}`))?.value ?? b2WithOwnKwh(r2 || {}).cost_basis?.kwh_per_100km;
    const row = { km3: cur?.energy_detail?.km_per_year, km7: r7?.calculated_for?.annual_km, car3: cur?.label, car7: r7?.calculated_for?.current_car?.name, cls3: ev?.class_id, cls7: r7?.start?.class_id,
      kwh3: ev?.energy_detail?.kwh_per_100km, kwh2: b2cons, l3: cur?.energy_detail?.l_per_100km, l7: r7?.calculated_for?.current_car?.consumption_l_100km };
    const sum = await summaryText(); const costs = await show('B3'); const clim = await show('B7');
    const M = b3Model(r3); const sv = M.saving != null ? fmt.chf10(Math.abs(M.saving)) : null;
    return log('N16 Coerenza tra le pagine', [
      ['same km a year in Costs and Climate', Math.abs((row.km3 || 0) - (row.km7 || 0)) <= 100, row],
      ['same car name in Costs and Climate', /530/i.test(String(row.car3 || '')) && /530/i.test(String(row.car7 || '')), row],
      ['same fuel use of your car in Costs and Climate', Math.abs((row.l3 || 0) - (row.l7 || 0)) < 0.05, row],
      ['same electric car class in Costs and Climate', row.cls3 === row.cls7, row],
      ['Charging and Costs use the same EV consumption (±10 %)', !row.kwh2 || Math.abs(row.kwh2 - row.kwh3) / row.kwh3 <= 0.1, row],
      ['Summary shows the Costs saving', !sv || sum.includes(sv.replace('CHF ', '')), [sv, sum.slice(0, 300)]],
      ['Climate page and Summary agree on keep vs switch', /About the same/.test(clim) === /About the same/.test(sum), [clim.slice(0, 200), sum.slice(0, 200)]],
    ], row);
  },

};
export async function run(name) { const f = SCEN[name]; if (!f) return 'unknown ' + name; try { return await f(); } catch (e) { return log(name + ' CRASH', [['no exception', false, e.stack || e.message]]); } }
export function results() { return JSON.parse(sessionStorage.getItem('stress2.log') || '[]'); }
