-- How the mid-size classes were split into cars (M1-M4) and SUVs (U2-U4), 1 Dec 2026. Read-only query.
-- Source: r12_core.app_vehicle_variants (232 variants, same source and rule as the team's vehicle_classes).
-- Body type per model family: gaia_vehicle_models first, else v_reference_openev_specs; 13 families without data set by hand (ov).
-- SUV = body contains "suv" or "crossover". U1 (range band 250) has only 2 models and is not a valid class (min. 3 brands).
-- Check: without the split, this query gives exactly the old M1-M4 rows of vehicle_classes (counts, medians, p25/p75 prices).
with v0 as (select * from r12_core.app_vehicle_variants),
fam as (select distinct brand, model_family from v0),
fb as (select f.brand, f.model_family,
  coalesce((select string_agg(distinct g.body_style, '|') from r12_core.gaia_vehicle_models g where lower(g.brand)=lower(f.brand) and (lower(g.name)=lower(f.model_family) or lower(g.name) like lower(f.model_family)||'%')),
           (select string_agg(distinct o.body_style, '|') from r12_core.v_reference_openev_specs o where lower(o.brand)=lower(f.brand) and (lower(o.model)=lower(f.model_family) or lower(o.model) like lower(f.model_family)||'%'))) body
  from fam f),
ov(brand, model_family, suv) as (values ('BYD','SEAL',false),('Jaecoo','5',true),('Jeep','Compass',true),('KGM','Torres EVX',true),('KGM','Musso EV',true),('MG','IM6',true),('MG','MGS5',true),('MG','MGS6',true),('Mercedes-Benz','GLA',true),('Lynk&Co','02',true),('Subaru','E-Outback',true),('Subaru','Uncharted',true),('Toyota','Hilux',true)),
fs as (select fb.*, coalesce(ov.suv, coalesce(fb.body,'') ~ '(suv|crossover)') is_suv from fb left join ov using (brand, model_family)),
v as (select v0.*, case when v0.size='M' and fs.is_suv then 'U' else v0.size end sz, fs.body,
  case when wltp_range_km<250 then 150 when wltp_range_km<350 then 250 when wltp_range_km<450 then 350 when wltp_range_km<550 then 450 else 550 end band
  from v0 join fs using (brand, model_family))
select sz, band, count(*) n_var, count(distinct family_id) n_models, count(distinct brand) n_brands,
  percentile_cont(0.5) within group (order by wltp_range_km) wltp_range_median_km,
  round(percentile_cont(0.5) within group (order by consumption_kwh_100km)::numeric,1) c_wltp_kwh_100km,
  percentile_cont(0.5) within group (order by usable_battery_kwh) battery_usable_median_kwh,
  count(amount_chf) n_variants_ch_price, percentile_cont(0.25) within group (order by amount_chf) price_min_chf, percentile_cont(0.75) within group (order by amount_chf) price_max_chf,
  count(distinct family_id) filter (where towing_max_kg>0) n_models_towbar, count(distinct family_id) filter (where towing_max_kg>=1000) n_models_tow_1000kg,
  percentile_cont(0.5) within group (order by towing_max_kg) towing_max_median_kg, sum(heat_pump) heat_pump_yes, count(heat_pump) heat_pump_known,
  string_agg(distinct brand||' '||model_family, ' · ') models
from v where sz in ('M','U') group by 1,2 order by 1,2;
-- Life-cycle columns (co2_*, carculator_battery_*, electricity_use_kwh_km) of M and U: linear interpolation over the old
-- carculator mid-size classes M1-M4 by usable battery (kWh); co2_operation_ch_mix = electricity_use x 109 g/kWh, renewable x 9.7 g/kWh.
-- Tax and insurance of U2-U4: the rows of M2-M4 (mapped in the B3 queries "Get b3_vehicle_tax" / "Get b3_insurance").
