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
const loadCars = async () => { if (!CARS.data) { CARS.versions('X', 'Y'); await CARS.p; } return CARS.data; };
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
    const hasBtn = [...document.querySelectorAll('main button')].find((x) => /Add .*km a year of everyday driving/.test(x.textContent));
    const info = { flips: !!M.scen?.flips, saving: M.saving, kind: V.kind, title: V.title, why: V.why, kmBefore };
    let kmAfter = null, sum2 = '', V2 = null;
    if (hasBtn) { hasBtn.click(); for (let i = 0; i < 120 && !(store.results.B3); i++) await sleep(500); await sleep(1500);
      kmAfter = res('B3')?.lines?.find((l) => l.kind === 'current_car')?.energy_detail?.km_per_year; V2 = overallVerdict(); sum2 = await summaryText(); }
    Object.assign(info, { kmAfter, kind2: V2?.kind, title2: V2?.title, saving2: b3Model(res('B3')).saving });
    return log('N1 Verdetto sul filo e km all’anno', [
      ['n8n ok', b && !b.need?.length, b?.need],
      ['no broken sentence in Summary', !/Tell us what the two cars/.test(sum1) && !/One more figure and we can decide/.test(sum1) || !M.scen?.flips, sum1.slice(0, 400)],
      ['on the edge → "About the same cost"', !M.scen?.flips || V.title === 'About the same cost', V.title],
      ['Costs shows the km a year', /We count about [\d’ ]+ km a year/.test(costs1)],
      ['km gap detected (trips ≪ odometer)', !!hasBtn, kmBefore],
      ['after adding: km a year ≥ 11’000', kmAfter >= 11000, kmAfter],
      ['after adding: Summary has no broken sentence', !/Tell us what the two cars/.test(sum2), sum2.slice(0, 300)],
      ['no NaN in Summary', noNaN(sum1) && noNaN(sum2)],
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
        const page = await show('B7'); const sum = await summaryText();
        const ls = sum.split('\n').map((l) => l.trim()); const ci = ls.indexOf('Climate impact'); const line = ci < 0 ? '' : (ls.slice(ci + 1, ci + 4).find((l) => l && l !== '›') || '');
        rows.push({ fuel, km, kmUsed: r?.calculated_for?.annual_km, refFuel: (r?.variants || [])[0]?.reference_fuel, saving: ks.saving_t_per_year, line });
        checks.push([`${fuel} ${km} km: no "0.0 t"`, !/0\.0 t/.test(page) && !/0\.0 t/.test(sum)]);
        checks.push([`${fuel} ${km} km: page names the right fuel`, new RegExp(`new ${fuel}`).test(page), page.slice(0, 300)]);
        checks.push([`${fuel} ${km} km: Summary does not name the other fuel`, !new RegExp(fuel === 'diesel' ? 'petrol' : 'diesel').test(line), line]);
        checks.push([`${fuel} ${km} km: Summary line matches the page`, ks.saving_t_per_year == null || (ks.saving_t_per_year >= 0.1 ? line.includes(fmt.n(ks.saving_t_per_year, 1)) : ks.saving_t_per_year > -0.1 ? /About the same/.test(line) : /no CO2 yet/.test(line)), { line, s: ks.saving_t_per_year }]);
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
      ['VOLVO', 'XC40'], ['VOLVO', 'XC60'], ['MAZDA', 'CX-5'], ['SUZUKI', 'SWIFT'], ['SUZUKI', 'VITARA'], ['SUBARU', 'FORESTER'], ['SUBARU', 'OUTBACK'], ['NISSAN', 'QASHQAI'], ['NISSAN', 'JUKE'], ['POLESTAR', 'POLESTAR'], ['BYD', 'ATTO']];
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
};
export async function run(name) { const f = SCEN[name]; if (!f) return 'unknown ' + name; try { return await f(); } catch (e) { return log(name + ' CRASH', [['no exception', false, e.stack || e.message]]); } }
export function results() { return JSON.parse(sessionStorage.getItem('stress2.log') || '[]'); }
