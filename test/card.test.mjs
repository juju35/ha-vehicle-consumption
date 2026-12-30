// Unit tests for the card: the card file is evaluated with stubs, no browser needed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
// The frontend files as scripts/build-frontend.mjs assembles them from their ES modules in src/.
import { bundle } from '../scripts/bundle.mjs';

const source = bundle('src/vehicle-consumption-card/index.js');

// An ha-form stand-in for the editor: what the user changes.
const fakeNode = () => ({
  handlers: {},
  addEventListener(type, fn) {
    this.handlers[type] = fn;
  },
  dispatch(value) {
    this.handlers['value-changed']({ detail: { value } });
  },
});
const listeners = {};
// A ResizeObserver stand-in: the test calls `observers[i].fire(width)`.
const observers = [];
class FakeResizeObserver {
  constructor(cb) {
    this.cb = cb;
    this.targets = [];
    observers.push(this);
  }
  observe(el) {
    this.targets.push(el);
  }
  disconnect() {
    this.targets = [];
  }
  fire(width) {
    for (const target of this.targets) this.cb([{ target, contentRect: { width } }]);
  }
}
// Animation frames: queued, run by `nextFrame()`.
let frames = new Map();
let frameId = 0;
const nextFrame = () => {
  const due = frames;
  frames = new Map();
  for (const fn of due.values()) fn();
};
const context = {
  ResizeObserver: FakeResizeObserver,
  requestAnimationFrame: (fn) => {
    frames.set(++frameId, fn);
    return frameId;
  },
  cancelAnimationFrame: (id) => frames.delete(id),
  HTMLElement: class {},
  customElements: { get: () => true, define() {} },
  window: {},
  getComputedStyle: () => ({ columnGap: '8px', display: 'flex' }),
  document: {
    createElement: () => fakeNode(),
    addEventListener: (type, fn) => (listeners[type] = fn),
    removeEventListener: (type) => delete listeners[type],
  },
  CustomEvent: class {
    constructor(type, init) {
      this.type = type;
      this.detail = init?.detail;
    }
  },
  console,
  Date,
  Intl,
};
vm.createContext(context);
vm.runInContext(
  `${source}\nthis.vc = { VehicleConsumptionCard, VehicleConsumptionCardEditor, VehicleConsumptionMiniCard, VehicleConsumptionMiniCardEditor, VC_I18N, VC_DEFAULTS, vcEsc, vcLang, vcT, vcFormat, vcMonthKeys, vcParse, vcVehicles, vcPickerLang };`,
  context,
);
const {
  VehicleConsumptionCard,
  VehicleConsumptionCardEditor,
  VehicleConsumptionMiniCard,
  VehicleConsumptionMiniCardEditor,
  VC_I18N,
  vcEsc,
  vcLang,
  vcT,
  vcFormat,
  vcMonthKeys,
  vcParse,
  vcVehicles,
  vcPickerLang,
} = context.vc;

const SENSOR = 'sensor.family_car_consumption';
const months = (fn) =>
  ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'].map((month, i) => ({ month, ...fn(i) }));
const fuelAttrs = (extra = {}) => ({
  vehicle: 'Family car',
  entry_id: 'entry1',
  kind: 'fuel',
  currency: 'EUR',
  odometer: 48210.4,
  fuel_quantity: 31.5,
  fuel_level: 63,
  tank_capacity: 50,
  battery_energy: null,
  battery_level: null,
  driving: false,
  trip: { start: '2026-10-30T08:00:00+01:00', end: '2026-10-30T08:40:00+01:00', distance: 42.3, fuel: 2.4, fuel_consumption: 5.7, cost: 4.32, cost_per_km: 0.102 },
  month: { month: '2026-10', distance: 812, fuel: 48.1, fuel_consumption: 5.9, cost: 86.6, cost_per_km: 0.107 },
  total: { since: '2025-11-01T00:00:00+01:00', distance: 9800, fuel_consumption: 6.1, cost: 1050, cost_per_km: 0.107 },
  months: months((i) => ({ distance: 700 + i * 20, fuel_consumption: i === 1 ? null : 5.5 + i / 10, cost: 80 + i })),
  trips: [{ start: '2026-10-30T08:00:00+01:00', distance: 42.3, fuel_consumption: 5.7, cost: 4.32 }],
  refuels: [
    { time: '2026-10-28T18:00:00+01:00', odometer: 48100, liters: 41.2, cost: 74.1, source: 'auto' },
    { time: '2026-10-10T18:00:00+01:00', odometer: 47400, liters: 38, cost: null, source: 'manual' },
  ],
  charges: [],
  ...extra,
});
const evAttrs = () =>
  fuelAttrs({
    vehicle: 'City EV',
    kind: 'electric',
    fuel_quantity: null,
    fuel_level: null,
    battery_energy: 38.4,
    battery_level: 72,
    trip: { distance: 18, energy: 2.9, energy_consumption: 16.1, cost: 0.73 },
    month: { month: '2026-10', distance: 640, energy_consumption: 15.8, cost: 25.3, cost_per_km: 0.04 },
    total: { distance: 7000, energy_consumption: 16.2, cost_per_km: 0.041 },
    refuels: [],
    charges: [{ time: '2026-10-29T22:00:00+01:00', odometer: 21000, energy: 30.5, cost: 7.6, source: 'auto' }],
  });

const registry = () => ({
  'sensor.family_car_distance_trip': { platform: 'vehicle_consumption' },
  [SENSOR]: { platform: 'vehicle_consumption' },
  'sensor.other': { platform: 'renault' },
});
const hassWith = (attributes, extra = {}) => ({
  entities: registry(),
  states: {
    'sensor.family_car_distance_trip': { state: '42.3', attributes: { unit_of_measurement: 'km' } },
    ...(attributes ? { [SENSOR]: { state: '6.1', attributes: { unit_of_measurement: 'L/100 km', ...attributes } } } : {}),
  },
  language: 'en',
  locale: { language: 'en', number_format: 'language' },
  calls: [],
  callService(domain, service, data) {
    this.calls.push({ domain, service, data });
    return Promise.resolve();
  },
  ...extra,
});

function makeCard(config = {}) {
  const card = new VehicleConsumptionCard();
  card.attachShadow = () => {
    card.shadowRoot = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    return card.shadowRoot;
  };
  card.setConfig(config);
  return card;
}
// The markup without the stylesheet (whose selectors name every class).
const html = (card) => card.shadowRoot.innerHTML.replace(/<style>[\s\S]*?<\/style>/, '');

test('vcEsc escapes HTML', () => {
  assert.equal(vcEsc('<b a="1">\'&'), '&lt;b a=&quot;1&quot;&gt;&#39;&amp;');
  assert.equal(vcEsc(undefined), '');
});

test('vcLang: card option, then Home Assistant, then English', () => {
  assert.equal(vcLang({ locale: { language: 'fr-FR' } }, {}), 'fr');
  assert.equal(vcLang({ locale: { language: 'fr' } }, { language: 'en' }), 'en');
  assert.equal(vcLang({ language: 'de' }, {}), 'de');
  assert.equal(vcLang({ locale: { language: 'es-ES' } }, {}), 'es');
  assert.equal(vcLang({ language: 'ja' }, {}), 'en');
  // Italian, Dutch, Portuguese and Polish: region dropped; Brazilian Portuguese falls back to European Portuguese.
  assert.equal(vcLang({ locale: { language: 'it-IT' } }, {}), 'it');
  assert.equal(vcLang({ locale: { language: 'nl-BE' } }, {}), 'nl');
  assert.equal(vcLang({ language: 'pt' }, {}), 'pt');
  assert.equal(vcLang({ language: 'pt-BR' }, {}), 'pt');
  assert.equal(vcLang({ locale: { language: 'pl-PL' } }, {}), 'pl');
  // Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian
  // and Greek: region dropped.
  for (const [code, full] of Object.entries({ ro: 'ro-RO', da: 'da-DK', sv: 'sv-FI', bg: 'bg-BG', ru: 'ru-RU', uk: 'uk-UA', hu: 'hu-HU', sk: 'sk-SK', cs: 'cs-CZ', sl: 'sl-SI', lv: 'lv-LV', el: 'el-GR' })) {
    assert.equal(vcLang({ language: code }, {}), code);
    assert.equal(vcLang({ locale: { language: full } }, {}), code);
  }
  // Serbian: Cyrillic by default, Latin script when Home Assistant (or the card) asks for sr-Latn.
  assert.equal(vcLang({ language: 'sr' }, {}), 'sr');
  assert.equal(vcLang({ locale: { language: 'sr-Latn' } }, {}), 'sr-Latn');
  assert.equal(vcLang({ language: 'en' }, { language: 'sr-Latn' }), 'sr-Latn');
  assert.equal(vcLang({ language: 'sr-Cyrl' }, {}), 'sr');
});

test('i18n Serbian: the Cyrillic and Latin cards say the same thing, letter for letter, each in its own script', () => {
  const cyr = 'абвгдђежзијклљмнњопрстћуфхцчџш';
  const lat = ['a', 'b', 'v', 'g', 'd', 'đ', 'e', 'ž', 'z', 'i', 'j', 'k', 'l', 'lj', 'm', 'n', 'nj', 'o', 'p', 'r', 's', 't', 'ć', 'u', 'f', 'h', 'c', 'č', 'dž', 'š'];
  const map = new Map();
  [...cyr].forEach((c, i) => {
    map.set(c, lat[i]);
    map.set(c.toUpperCase(), lat[i][0].toUpperCase() + lat[i].slice(1));
  });
  // Latin letters allowed in Cyrillic: names (Vehicle Consumption, Home Assistant), units (km) and placeholders.
  const names = /Vehicle Consumption|Home Assistant|\bkm\b|\bg CO₂|CO₂|\{\w+\}/g;
  for (const [key, text] of Object.entries(VC_I18N.sr)) {
    assert.equal([...text].map((c) => map.get(c) ?? c).join(''), VC_I18N['sr-Latn'][key], key);
    assert.doesNotMatch(text.replace(names, ''), /[A-Za-z]/, `sr.${key}`);
    assert.doesNotMatch(VC_I18N['sr-Latn'][key], /[\u0400-\u04FF]/, `sr-Latn.${key}`);
  }
});

test('Serbian dates: month names in Cyrillic for sr, in Latin script for sr-Latn', () => {
  const hass = { locale: { language: 'en', number_format: 'language' } };
  assert.match(vcFormat(hass, 'sr', 'EUR').month('2026-10'), /^[\u0400-\u04FF]+$/);
  assert.equal(vcFormat(hass, 'sr-Latn', 'EUR').month('2026-10'), 'okt');
  assert.doesNotMatch(vcFormat(hass, 'sr-Latn', 'EUR').date('2026-10-30T08:00:00Z'), /[\u0400-\u04FF]/);
});

test('i18n: a key missing in a language falls back to English, then to the key', () => {
  VC_I18N.de._probe = undefined;
  VC_I18N.en._probe = 'probe {n}';
  assert.equal(vcT('de', '_probe', { n: 2 }), 'probe 2');
  assert.equal(vcT('xx', 'save'), 'Save');
  assert.equal(vcT('fr', 'nope'), 'nope');
  delete VC_I18N.de._probe;
  delete VC_I18N.en._probe;
});

const VC_LANGS = [
  'bg', 'cs', 'da', 'de', 'el', 'en', 'es', 'fr', 'hu', 'it', 'lv',
  'nl', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sr', 'sr-Latn', 'sv', 'uk',
];

test('i18n parity: every language has exactly the English keys and placeholders, and no empty text', () => {
  const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
  const keys = Object.keys(VC_I18N.en).sort();
  assert.deepEqual(Object.keys(VC_I18N).sort(), VC_LANGS);
  for (const lang of Object.keys(VC_I18N)) {
    assert.deepEqual(Object.keys(VC_I18N[lang]).sort(), keys, lang);
    for (const k of keys) {
      assert.equal(typeof VC_I18N[lang][k], 'string', `${lang}.${k}`);
      assert.ok(VC_I18N[lang][k].trim(), `${lang}.${k} is empty`);
      assert.equal(ph(VC_I18N[lang][k]), ph(VC_I18N.en[k]), `${lang}.${k}`);
    }
  }
});

test('formatting follows the locale; currency through Intl; missing values are a dash', () => {
  const fr = vcFormat({ locale: { language: 'fr', number_format: 'language' } }, 'fr', 'EUR');
  assert.equal(fr.num(5.85, 1).replace(/\s/g, ' '), '5,9');
  assert.match(fr.money(86.6), /86,60\s€/);
  assert.equal(fr.num(null), '—');
  assert.equal(fr.money(undefined), '—');
  assert.equal(fr.month('2026-10'), 'oct');
  const en = vcFormat({ locale: { language: 'en', number_format: 'language' } }, 'en', 'EUR');
  assert.equal(en.money(0.107, 3), '€0.107');
  // Romanian, Hungarian and Ukrainian get the € sign too, not Intl's default "EUR" code.
  for (const lang of ['ro', 'hu', 'uk']) {
    assert.match(vcFormat({ locale: { language: lang, number_format: 'language' } }, lang, 'EUR').money(0.107, 3), /0,107\s€/);
  }
  assert.equal(en.num(48210.4, 0), '48,210');
  assert.equal(en.month('2026-01'), 'Jan');
  assert.equal(vcFormat({ locale: { language: 'en' } }, 'de', 'EUR').month('2026-03'), 'Mär');
  // Dates take Home Assistant's full locale when it resolves to the card language, the card language otherwise.
  const d = '2026-10-30T08:00:00Z';
  const dt = (loc, opts) => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', ...opts }).format(new Date(d));
  assert.equal(vcFormat({ locale: { language: 'pt-BR' } }, 'pt', 'EUR').date(d, false), dt('pt-BR'));
  assert.equal(vcFormat({ locale: { language: 'en-GB' } }, 'pt', 'EUR').date(d, false), dt('pt-PT'));
  assert.match(vcFormat({ locale: { language: 'sr-Latn' } }, 'sr', 'EUR').month('2026-10'), /^[\u0400-\u04FF]+$/);
});

test('Home Assistant pt formats as European Portuguese (pt-PT), pt-BR stays Brazilian, the language option wins', () => {
  const d = '2026-10-30T08:00:00Z';
  const dt = (loc) => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }).format(new Date(d));
  const nf = (loc, opts) => new Intl.NumberFormat(loc, { useGrouping: true, ...opts }).format(1234.5);
  const eur = { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 };
  const pt = vcFormat({ locale: { language: 'pt', number_format: 'language' } }, 'pt', 'EUR');
  assert.equal(pt.date(d, false), dt('pt-PT'));
  assert.equal(pt.money(1234.5), nf('pt-PT', eur));
  assert.notEqual(pt.money(1234.5), nf('pt-BR', eur));
  assert.equal(pt.num(1234.5, 1), nf('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  const br = vcFormat({ locale: { language: 'pt-BR', number_format: 'language' } }, 'pt', 'EUR');
  assert.equal(br.date(d, false), dt('pt-BR'));
  assert.equal(br.money(1234.5), nf('pt-BR', eur));
  // A card forced to pt under an English Home Assistant: European Portuguese dates.
  const hass = { locale: { language: 'en' } };
  const forced = vcLang(hass, { language: 'pt' });
  assert.equal(forced, 'pt');
  assert.equal(vcFormat(hass, forced, 'EUR').date(d, false), dt('pt-PT'));
  // A card forced to en under a Portuguese Home Assistant keeps English dates.
  const ptHass = { locale: { language: 'pt' } };
  assert.equal(vcFormat(ptHass, vcLang(ptHass, { language: 'en' }), 'EUR').date(d, false), dt('en'));
});

test('vcMonthKeys spans the year boundary; vcParse reads a comma or a dot', () => {
  assert.deepEqual([...vcMonthKeys('2026-02', 4)], ['2025-11', '2025-12', '2026-01', '2026-02']);
  assert.equal(vcParse('41,5'), 41.5);
  assert.equal(vcParse(' 12.25 '), 12.25);
  assert.equal(vcParse(''), null);
  assert.equal(vcParse('abc'), null);
});

test('lookup: the vehicle sensor carrying the monthly history is found among the integration sensors', () => {
  const card = makeCard();
  card.hass = hassWith(fuelAttrs());
  assert.equal(card._entity, SENSOR);
  assert.match(html(card), /Family car/);
});

test('lookup: the sensor appearing after the first render is found; the empty registry is not kept', () => {
  const card = makeCard();
  card.hass = { ...hassWith(null), entities: {} };
  assert.match(html(card), new RegExp(VC_I18N.en.not_loaded));
  card.hass = hassWith(null);
  assert.match(html(card), /Not set up/);
  card.hass = hassWith(fuelAttrs());
  assert.equal(card._entity, SENSOR);
  assert.doesNotMatch(html(card), /Not set up/);
});

test('a configured entity is used as is', () => {
  const card = makeCard({ entity: 'sensor.city_ev_consumption' });
  const hass = hassWith(null);
  hass.states['sensor.city_ev_consumption'] = { state: '16.2', attributes: { unit_of_measurement: 'kWh/100 km', ...evAttrs() } };
  card.hass = hass;
  assert.match(html(card), /City EV/);
});

test('not set up: the badge, the pill and a hint, no data', () => {
  const card = makeCard({ title: 'My car' });
  card.hass = hassWith(null);
  assert.match(html(card), /lvl-na/);
  assert.match(html(card), /My car/);
  assert.match(html(card), /Settings → Devices/);
  assert.doesNotMatch(html(card), /class="kpis"/);
});

test('fuel: one fuel gauge, L/100 km tiles, refuels section but no charges, average in the pill', () => {
  const card = makeCard();
  card.hass = hassWith(fuelAttrs());
  const out = html(card);
  assert.match(out, /class="badge"><ha-icon icon="mdi:gas-station"/);
  assert.match(out, /g-fuel/);
  assert.doesNotMatch(out, /g-battery/);
  assert.match(out, /63 % · 31.5 L/);
  assert.match(out, /class="trow"><div class="title"><span class="tname">[^<]*<\/span><\/div><div class="pill" title="6.1 L\/100 km"/, "the average in the pill, right after the title");
  assert.match(out, /class="hsub" title="Average">Average</, "and what it is under it");
  assert.match(out, /5.7<small>L\/100 km/);
  assert.match(out, /€0.107<small>\/km/);
  assert.match(out, /data-section="refuels"/);
  assert.doesNotMatch(out, /data-section="charges"/);
  assert.match(out, /Logged by hand/);
});

test('the average is the pill\'s: its tile gives the odometer, the average back only when the pill keeps its dot', () => {
  const card = makeCard();
  card.hass = hassWith(fuelAttrs());
  const out = html(card);
  assert.match(out, /<div class="pill" title="6.1 L\/100 km"/);
  assert.doesNotMatch(out, /k-avg/);
  assert.match(out, /class="kpi k-odo"[\s\S]*?Odometer[\s\S]*?48,210<small>km<\/small>[\s\S]*?<span class="ks">9,800 km tracked<\/span>/);
  assert.match(out, /<span class="ks pill-echo">Average 6.1 L\/100 km<\/span>/);
  const css = styles();
  assert.match(css, /\.ks\.pill-echo \{ display: none; \}/);
  assert.match(css, /:is\(\.head, \.banner\):has\(\.titles\.dotonly\) ~ \.kpis \.ks\.pill-echo \{ display: block; \}/);
  assert.match(css, /@container \(max-width: 200px\) \{ :is\(\.head, \.banner\) ~ \.kpis \.ks\.pill-echo \{ display: block; \} \}/);
  // Without an odometer, the average tile stays; a plug-in hybrid keeps its two averages (the pill gives one).
  card.hass = hassWith(fuelAttrs({ odometer: null }));
  assert.match(html(card), /k-avg/);
});

test('electric: one battery gauge, kWh/100 km, charges section only', () => {
  const card = makeCard();
  const hass = hassWith(evAttrs());
  hass.states[SENSOR].state = '16.2';
  hass.states[SENSOR].attributes.unit_of_measurement = 'kWh/100 km';
  card.hass = hass;
  const out = html(card);
  assert.match(out, /class="badge"><ha-icon icon="mdi:ev-station"/);
  assert.match(out, /g-battery/);
  assert.doesNotMatch(out, /g-fuel/);
  assert.match(out, /16.1<small>kWh\/100 km/);
  assert.match(out, /data-section="charges"/);
  assert.doesNotMatch(out, /data-section="refuels"/);
});

test('charges: home charger sessions are labelled, auto ones are not', () => {
  const card = makeCard();
  const charges = [
    { time: '2026-10-30T07:00:00+01:00', odometer: 21050, energy: 32.4, cost: 8.1, source: 'charger' },
    { time: '2026-10-29T22:00:00+01:00', odometer: 21000, energy: 30.5, cost: 7.6, source: 'auto' },
  ];
  card.hass = hassWith({ ...evAttrs(), charges });
  card._toggle('charges');
  card._render();
  const out = html(card);
  assert.match(out, /21,050 km · Home charger/);
  assert.equal(out.match(/Home charger/g).length, 1);
  assert.match(out, /32.4 kWh/);
});

test('plugin hybrid: two gauges, both consumptions in the tiles, refuels and charges', () => {
  const card = makeCard();
  card.hass = hassWith(
    fuelAttrs({
      kind: 'plugin_hybrid',
      battery_level: 40,
      battery_energy: 4.1,
      trip: { distance: 30, fuel_consumption: 2.1, energy_consumption: 12.4 },
    }),
  );
  const out = html(card);
  assert.match(out, /class="badge"><ha-icon icon="mdi:gas-station"/);
  assert.match(out, /g-fuel/);
  assert.match(out, /g-battery/);
  assert.match(out, /2.1<small>L\/100 km.*12.4<small>kWh\/100 km/s);
  assert.match(out, /data-section="refuels"/);
  assert.match(out, /data-section="charges"/);
});

test('missing values show a dash; a low tank turns the card to warning', () => {
  const card = makeCard();
  card.hass = hassWith(fuelAttrs({ fuel_level: 9, fuel_quantity: null, trip: null, total: {}, month: {} }));
  const out = html(card);
  assert.match(out, /lvl-warn/);
  assert.match(out, /gauge g-fuel low/);
  assert.match(out, /class="kv">—</);
});

test('driving: pulsing dot in the header and the current trip', () => {
  const card = makeCard();
  card.hass = hassWith(fuelAttrs({ driving: true }));
  assert.match(html(card), /class="drive"/);
  assert.match(html(card), /lvl-drive/);
  assert.match(html(card), /Current trip/);
});

test('chart: the last N months, current month in accent, empty months as stubs, short month names', () => {
  const card = makeCard({ months: 4, language: 'fr' });
  card.hass = hassWith(fuelAttrs());
  const out = html(card);
  assert.equal((out.match(/class="col"/g) || []).length, 4);
  // July..October: August has values; June (null consumption) is out of the window; none is a stub here.
  assert.match(out, /class="bar now"/);
  assert.match(out, />oct</);
  assert.match(out, /4 derniers mois/);
  const card2 = makeCard({ months: 6 });
  card2.hass = hassWith(fuelAttrs());
  assert.equal((html(card2).match(/bar stub/g) || []).length, 1);
  const card3 = makeCard({ months: 12, chart_metric: 'cost' });
  card3.hass = hassWith(fuelAttrs());
  assert.equal((html(card3).match(/bar stub/g) || []).length, 6);
  assert.match(html(card3), /Cost<small>EUR/);
  const off = makeCard({ chart: false });
  off.hass = hassWith(fuelAttrs());
  assert.doesNotMatch(html(off), /class="chart"/);
});

test('an update that changes nothing the card reads does not re-render', () => {
  const card = makeCard();
  const hass = hassWith(fuelAttrs());
  card.hass = hass;
  card.shadowRoot.innerHTML = 'kept';
  card.hass = { ...hass, states: { ...hass.states, 'sensor.unrelated': { state: '1' } } };
  assert.equal(html(card), 'kept');
});

test('sections: folded by default, toggled open, folded back by a click elsewhere', () => {
  const card = makeCard();
  card.connectedCallback();
  card.hass = hassWith(fuelAttrs());
  assert.doesNotMatch(html(card), /section open/);
  card._toggle('trips');
  card._render();
  assert.match(html(card), /class="section open" data-section="trips"/);
  assert.match(html(card), /aria-expanded="true"/);
  // A click inside the open section keeps it open.
  listeners.click({ composedPath: () => [{ dataset: { section: 'trips' } }] });
  assert.ok(card._open.has('trips'));
  card._toggle('refuels');
  // A click anywhere else folds every open section.
  listeners.click({ composedPath: () => [{ dataset: {} }] });
  assert.equal(card._open.size, 0);
  card._render();
  assert.doesNotMatch(html(card), /section open/);
  card._toggle('trips');
  card._toggle('trips');
  assert.equal(card._open.size, 0);
  card.disconnectedCallback();
  assert.equal(listeners.click, undefined);
});

test('popup: opens at the top of the card, refuel payload, closes after the service call', async () => {
  const card = makeCard();
  const hass = hassWith(fuelAttrs());
  card.hass = hass;
  assert.match(html(card), /class="icon-btn add"/);
  card._openPopup();
  assert.match(html(card), /class="sheet"/);
  assert.match(html(card), /Log a refuel/);
  assert.doesNotMatch(html(card), /class="tabs"/);
  assert.match(html(card), /data-act="save" disabled/);
  card._input('amount', '41,5');
  card._input('cost', '72.3');
  card._input('odometer', '');
  await card._save();
  assert.deepEqual(JSON.parse(JSON.stringify(hass.calls)), [
    { domain: 'vehicle_consumption', service: 'add_refuel', data: { config_entry_id: 'entry1', liters: 41.5, cost: 72.3 } },
  ]);
  assert.equal(card._popup, null);
  assert.doesNotMatch(html(card), /class="sheet"/);
});

test('popup: an invalid amount is not sent; cancel and Escape close it', async () => {
  const card = makeCard();
  const hass = hassWith(fuelAttrs());
  card.hass = hass;
  card._openPopup();
  card._input('amount', 'abc');
  await card._save();
  assert.equal(hass.calls.length, 0);
  card._closePopup();
  assert.equal(card._popup, null);
  card._openPopup();
  listeners.keydown({ key: 'Escape' });
  assert.equal(card._popup, null);
  assert.equal(listeners.keydown, undefined);
});

test('popup: electric logs a charge; plugin hybrid switches between fuel and charge', async () => {
  const ev = makeCard();
  const hassEv = hassWith(evAttrs());
  ev.hass = hassEv;
  ev._openPopup();
  assert.match(html(ev), /Log a charge/);
  ev._input('amount', '30');
  ev._input('odometer', '21050');
  await ev._save();
  assert.deepEqual(JSON.parse(JSON.stringify(hassEv.calls[0])), {
    domain: 'vehicle_consumption',
    service: 'add_charge',
    data: { config_entry_id: 'entry1', energy: 30, odometer: 21050 },
  });

  const phev = makeCard();
  const hass = hassWith(fuelAttrs({ kind: 'plugin_hybrid', battery_level: 40 }));
  phev.hass = hass;
  phev._openPopup();
  assert.match(html(phev), /class="tabs"/);
  phev._setMode('charge');
  assert.match(html(phev), /Energy added/);
  phev._input('amount', '8.2');
  await phev._save();
  assert.equal(hass.calls[0].service, 'add_charge');
  assert.equal(hass.calls[0].data.energy, 8.2);
});

test('popup: the amount gets the focus without scrolling the dashboard', () => {
  const card = makeCard();
  card.hass = hassWith(fuelAttrs());
  const calls = [];
  const amount = { name: 'amount', addEventListener() {}, focus: (...args) => calls.push(args) };
  card.shadowRoot.querySelector = (sel) => (sel === 'input[name="amount"]' ? amount : null);
  card.shadowRoot.querySelectorAll = (sel) => (sel === 'input' ? [amount] : []);
  card._openPopup();
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0]?.preventScroll, true);
});

test('popup: opening brings it into view (nearest), a re-render after a mode change does not scroll', () => {
  const card = makeCard();
  card.hass = hassWith(fuelAttrs({ kind: 'plugin_hybrid', battery_level: 40 }));
  const scrolls = [];
  const focuses = [];
  const sheet = { scrollIntoView: (...args) => scrolls.push(args) };
  const amount = { name: 'amount', addEventListener() {}, focus: (...args) => focuses.push(args) };
  const query = card.shadowRoot.querySelector.bind(card.shadowRoot);
  card.shadowRoot.querySelector = (sel) => (sel === '.sheet' ? sheet : sel === 'input[name="amount"]' ? amount : query(sel));
  card._openPopup();
  assert.deepEqual(JSON.parse(JSON.stringify(scrolls)), [[{ block: 'nearest' }]]);
  card._setMode('charge');
  assert.equal(scrolls.length, 1);
  assert.equal(focuses.length, 2);
  assert.ok(focuses.every((args) => args[0]?.preventScroll === true));
});

test('popup: a state update while typing waits until the popup closes', () => {
  const card = makeCard();
  const hass = hassWith(fuelAttrs());
  card.hass = hass;
  card._openPopup();
  const before = html(card);
  const next = hassWith(fuelAttrs({ odometer: 48300 }));
  card.hass = next;
  assert.equal(html(card), before);
  card._closePopup();
  assert.match(html(card), /Family car/);
});

test('popup: a failed service call keeps it open with the error', async () => {
  const card = makeCard();
  const hass = hassWith(fuelAttrs());
  hass.callService = () => Promise.reject(new Error('boom'));
  card.hass = hass;
  card._openPopup();
  card._input('amount', '10');
  await card._save();
  assert.ok(card._popup);
  assert.match(html(card), /Could not save: boom/);
});

test('the add button can be turned off', () => {
  const card = makeCard({ add_button: false });
  card.hass = hassWith(fuelAttrs());
  assert.doesNotMatch(html(card), /icon-btn add/);
});

test('editor: options left at their default are not written to the YAML', () => {
  const editor = new VehicleConsumptionCardEditor();
  editor.appendChild = () => {};
  const events = [];
  editor.dispatchEvent = (ev) => events.push(ev);
  editor.setConfig({ type: 'custom:vehicle-consumption-card' });
  editor.hass = hassWith(fuelAttrs());
  const form = editor._form;
  assert.deepEqual(JSON.parse(JSON.stringify(form.schema[0].selector.select.options)), [{ value: SENSOR, label: 'Family car' }]);
  assert.equal(form.data.months, 6);
  form.dispatch({
    type: 'custom:vehicle-consumption-card',
    entity: '',
    title: '',
    chart: true,
    chart_metric: 'consumption',
    months: 6,
    trips: false,
    refuels: true,
    add_button: true,
    language: 'fr',
  });
  assert.deepEqual(JSON.parse(JSON.stringify(events.at(-1).detail.config)), {
    type: 'custom:vehicle-consumption-card',
    trips: false,
    language: 'fr',
  });
  assert.equal(form.computeLabel({ name: 'months' }), 'Months in the chart');
  editor.setConfig({ language: 'de' });
  assert.equal(form.computeLabel({ name: 'months' }), 'Monate im Diagramm');
});

test('editor: the language picker offers every language of the card', () => {
  const editor = new VehicleConsumptionCardEditor();
  editor.appendChild = () => {};
  editor.setConfig({ type: 'custom:vehicle-consumption-card' });
  editor.hass = hassWith(fuelAttrs());
  const options = editor._form.schema.find((s) => s.name === 'language').selector.select.options;
  assert.deepEqual([...options.map((o) => o.value)].sort(), VC_LANGS);
  const labels = Object.fromEntries(options.map((o) => [o.value, o.label]));
  assert.equal(labels.it, 'Italiano');
  assert.equal(labels.nl, 'Nederlands');
  assert.equal(labels.pt, 'Português (Portugal)');
  assert.equal(labels.pl, 'Polski');
  assert.equal(labels.ro, 'Română');
  assert.equal(labels.da, 'Dansk');
  assert.equal(labels.sv, 'Svenska');
  assert.equal(labels.bg, 'Български');
  assert.equal(labels.ru, 'Русский');
  assert.equal(labels.uk, 'Українська');
  assert.equal(labels.hu, 'Magyar');
  assert.equal(labels.sk, 'Slovenčina');
  assert.equal(labels.cs, 'Čeština');
  assert.equal(labels.sl, 'Slovenščina');
  assert.equal(labels.lv, 'Latviešu');
  assert.equal(labels.el, 'Ελληνικά');
});

// Two vehicles: "Family car" (fuel) and "City EV" (electric), the EV listed last in the registry.
const EV_SENSOR = 'sensor.city_ev_consumption';
const twoVehicles = () => {
  const hass = hassWith(fuelAttrs());
  hass.entities = { ...hass.entities, [EV_SENSOR]: { platform: 'vehicle_consumption' } };
  hass.states[EV_SENSOR] = { state: '16.2', attributes: { unit_of_measurement: 'kWh/100 km', ...evAttrs() } };
  return hass;
};

test('discovery: every vehicle main sensor, by name, the other integration sensors left out', () => {
  const found = JSON.parse(JSON.stringify(vcVehicles(twoVehicles())));
  assert.deepEqual(found, [
    { entity: EV_SENSOR, name: 'City EV' },
    { entity: SENSOR, name: 'Family car' },
  ]);
  // No `vehicle` attribute: the friendly name.
  const hass = twoVehicles();
  hass.states[EV_SENSOR].attributes = { ...hass.states[EV_SENSOR].attributes, vehicle: '', friendly_name: 'Small EV' };
  assert.equal(vcVehicles(hass)[1].name, 'Small EV');
  assert.deepEqual([...vcVehicles({ entities: {}, states: {} })], []);
});

test('discovery: an empty registry is not kept, a new registry object is scanned again', () => {
  const hass = twoVehicles();
  const entities = {};
  assert.equal(vcVehicles({ ...hass, entities }).length, 0);
  Object.assign(entities, hass.entities);
  assert.equal(vcVehicles({ ...hass, entities }).length, 2);
  const card = makeCard();
  card.hass = { ...hass, entities: { [SENSOR]: { platform: 'vehicle_consumption' } } };
  assert.equal(card._entity, SENSOR);
  card.hass = hass;
  assert.equal(card._entity, EV_SENSOR);
});

test('stub config: the first vehicle found, else empty', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(VehicleConsumptionCard.getStubConfig(twoVehicles()))), { entity: EV_SENSOR });
  assert.deepEqual(JSON.parse(JSON.stringify(VehicleConsumptionCard.getStubConfig(hassWith(null)))), {});
  assert.deepEqual(JSON.parse(JSON.stringify(VehicleConsumptionCard.getStubConfig(undefined))), {});
});

test('card without entity: the first vehicle by name; with entity: that vehicle', () => {
  const card = makeCard();
  card.hass = twoVehicles();
  assert.equal(card._entity, EV_SENSOR);
  assert.match(html(card), /City EV/);
  const chosen = makeCard({ entity: SENSOR });
  chosen.hass = twoVehicles();
  assert.match(html(chosen), /Family car/);
});

test('editor: a Vehicle list of the vehicles found, keeping a configured sensor that is not found', () => {
  const editor = new VehicleConsumptionCardEditor();
  editor.appendChild = () => {};
  editor.dispatchEvent = () => {};
  editor.setConfig({ entity: 'sensor.old_car_consumption' });
  editor.hass = twoVehicles();
  const field = editor._form.schema[0];
  assert.equal(field.name, 'entity');
  assert.equal(field.selector.select.mode, 'dropdown');
  assert.deepEqual(JSON.parse(JSON.stringify(field.selector.select.options)), [
    { value: EV_SENSOR, label: 'City EV' },
    { value: SENSOR, label: 'Family car' },
    { value: 'sensor.old_car_consumption', label: 'sensor.old_car_consumption' },
  ]);
  assert.equal(editor._form.computeLabel({ name: 'entity' }), 'Vehicle');
  assert.equal(editor._form.computeHelper({ name: 'entity' }), 'Found automatically; leave empty to use the first vehicle');
  // A vehicle added later shows up at the next update.
  const hass = twoVehicles();
  const more = 'sensor.van_consumption';
  hass.entities = { ...hass.entities, [more]: { platform: 'vehicle_consumption' } };
  hass.states[more] = { state: '7', attributes: { ...fuelAttrs(), vehicle: 'Van' } };
  editor.hass = hass;
  assert.ok(editor._form.schema[0].selector.select.options.some((o) => o.value === more));
});

// ── Review pass 9 ──
const styles = () => VehicleConsumptionCard.styles.replace(/\s+/g, ' ');
const rule = (selector) => {
  const css = styles();
  const at = css.indexOf(`} ${selector} {`) + 2;
  assert.ok(at >= 2, `no rule for ${selector}`);
  return css.slice(at, css.indexOf('}', at));
};
// WCAG contrast of `fg` over `bg` (hex), as the card mixes the ink: `color-mix(in srgb, c p%, text)`.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, p) => a.map((v, i) => v * p + b[i] * (1 - p));
const lum = (rgb) =>
  rgb
    .map((v) => v / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test('header: the pill right after the whole title, else under the subtitle, else its dot (both headers)', () => {
  assert.match(rule('.tname'), /text-overflow: ellipsis/);
  // On the title row the pill keeps its whole label; the title is only cut when it does not fit alone.
  assert.match(styles(), /\.titles \.trow > \.title \{ flex: 0 1 auto; min-width: 0; \}/);
  assert.match(styles(), /\.titles \.trow > \.pill \{ flex: none; max-width: none; margin: 0; align-self: center; \}/);
  assert.match(styles(), /\.titles\.below \.trow \{ display: contents; \}/);
  assert.match(styles(), /\.titles\.dotonly \.trow > \.pill \.ptxt \{ display: none; \}/);
  assert.match(styles(), /\.titles\.dotonly \.trow > \.pill \.pdot \{ display: block; \}/);
  for (const sel of ['.icon-btn', '.badge']) assert.match(rule(sel), /flex: none/);
  for (const illustration of [false, true]) {
    const card = makeCard({ illustration });
    card.hass = hassWith(fuelAttrs());
    // The pill on the title row, right after the title; the value stays in the tooltip and for screen readers.
    assert.match(
      html(card),
      /class="htxt titles">\s*<div class="trow"><div class="title"><span class="tname">Family car<\/span><\/div><div class="pill" title="6.1 L\/100 km" aria-label="6.1 L\/100 km"><span class="pdot"><\/span><span class="ptxt">6.1 L\/100 km<\/span>/,
    );
  }
});

test('width: the card keeps a width in a parent sized by its content, and still shrinks in a 1fr column', () => {
  const css = styles();
  const host = css.slice(css.indexOf(':host {'), css.indexOf('}', css.indexOf(':host {')));
  // min-width: 0 (never a px minimum on the host): a `1fr 1fr` grid can shrink it, no overflow.
  assert.match(host, /min-width: 0;/);
  assert.doesNotMatch(host, /min-width: [1-9]/);
  // The inline-size container would fall to its padding in an inline-block or an "auto" grid column: an empty grid
  // row gives the card a max-content width (300px) with a 0 min-content one.
  assert.match(rule('ha-card'), /container-type: inline-size;/);
  const before = css.match(/:host::before \{([^}]*)\}/);
  assert.ok(before, 'no :host::before rule');
  for (const p of ['content: ""', 'display: grid', 'grid-template-columns: minmax(0, 300px)', 'height: 0']) {
    assert.ok(before[1].includes(p), p);
  }
  // contain-intrinsic-* is a min-content width: wrapped in a div (or hui-card) in a `1fr 1fr` grid, whose
  // min-width stays auto, the card refused to shrink and overflowed by 160-340 px.
  assert.doesNotMatch(css, /contain-intrinsic/);
});

test('narrow: 8 of 12 columns at least; the pill is placed by measurement, never by a container width', () => {
  assert.equal(makeCard().getGridOptions().min_columns, 8);
  assert.doesNotMatch(styles(), /@container \(max-width: \d+px\) \{\s*\.(head|banner \.(trow|pill))/);
  assert.doesNotMatch(styles(), /data-wrap|\.pill\.(tight|dot)/);
});

// A title row stand-in: a `title` px title and a `pill` px pill in a row of `room` px; the classes the card sets on
// the titles block.
const fakeRow = (title, pill, room) => {
  const classes = new Set();
  const box = (w) => ({ getBoundingClientRect: () => ({ width: typeof w === 'function' ? w() : w }), style: {} });
  const t = {
    classes,
    room,
    classList: {
      add: (...n) => {
        for (const c of n) classes.add(c);
      },
      remove: (...n) => {
        for (const c of n) classes.delete(c);
      },
      replace: (a, b) => classes.delete(a) && classes.add(b),
    },
    closest: () => null,
  };
  const name = box(title);
  const chip = box(pill);
  const row = { ...box(() => t.room), querySelector: () => name, querySelectorAll: () => [chip] };
  t.querySelector = () => row;
  return t;
};
const cardWithRow = (t) => {
  const card = makeCard({ illustration: false });
  card.hass = hassWith(fuelAttrs());
  card.shadowRoot.querySelectorAll = (sel) => (sel === '.titles' ? [t] : []);
  return card;
};

test('pill: beside the whole title, else under the subtitle, else its dot alone (measured, any length)', () => {
  // 74 px title + 8 px gap + 92 px pill = 174 px: beside the title in 174 px, not in 173.
  const fits = fakeRow(74, 92, 174);
  cardWithRow(fits)._fitPill();
  assert.deepEqual([...fits.classes], []);
  const below = fakeRow(74, 92, 173);
  cardWithRow(below)._fitPill();
  assert.deepEqual([...below.classes], ['below']);
  // A label wider than the whole row (classic header): its dot alone, not a label cut with an ellipsis.
  const dot = fakeRow(74, 101, 95);
  cardWithRow(dot)._fitPill();
  assert.deepEqual([...dot.classes], ['dotonly']);
});

test('pill: a resize of a few pixels (no re-render) measures it again, both ways', () => {
  const t = fakeRow(74, 92, 173);
  const card = cardWithRow(t);
  card.connectedCallback();
  const ro = observers[observers.length - 1];
  ro.fire(240);
  nextFrame();
  card._fitPill();
  assert.ok(t.classes.has('below'));
  // 5 px wider: under the re-render step, but the pill now fits beside the title.
  t.room = 180;
  ro.fire(245);
  assert.ok(!t.classes.has('below'));
  t.room = 170;
  ro.fire(242);
  assert.ok(t.classes.has('below'));
  card.disconnectedCallback();
});

test('contrast: coloured texts use an ink mixed with the text colour, ≥ 4.5:1 in light and dark', () => {
  for (const sel of ['.pill', '.gauge.low .gval', '.row.manual .txt .sub', '.chart text.now', '.btn.accent']) {
    assert.match(rule(sel), /(color|fill): (var\(--ci\)|var\(--vc-ink\)|color-mix\(in srgb, var\(--[a-z-]+\) 40%, var\(--primary-text-color\)\))/, sel);
  }
  assert.match(rule('ha-card'), /--ci: color-mix\(in srgb, var\(--c\) 40%, var\(--primary-text-color\)\)/);
  // HA default colours: the state colours over the light / dark card with the pill tint.
  const themes = [
    { text: hex('#212121'), card: hex('#ffffff') },
    { text: hex('#e1e1e1'), card: hex('#1c1c1c') },
  ];
  for (const c of ['#03a9f4', '#43a047', '#ffa600', '#9e9e9e', '#f59e0b']) {
    for (const t of themes) {
      const ink = mix(hex(c), t.text, 0.4);
      const bg = mix(hex(c), t.card, 0.14);
      assert.ok(contrast(ink, bg) >= 4.5, `${c}: ${contrast(ink, bg).toFixed(2)}`);
    }
  }
});

test('plugin hybrid trips: one consumption a line, the value column never pushes the date out', () => {
  const card = makeCard();
  card._open = new Set(['trips']);
  card.hass = hassWith(
    fuelAttrs({
      kind: 'plugin_hybrid',
      trips: [{ start: '2026-10-30T08:00:00+01:00', distance: 42.3, fuel_consumption: 2.2, energy_consumption: 9.2, cost: 4.32 }],
    }),
  );
  assert.match(html(card), /<span class="val"><span class="v">2.2 L\/100 km<\/span><span class="v">9.2 kWh\/100 km<\/span><span class="sub">€4.32<\/span>/);
  const val = rule('.val');
  for (const p of ['flex: 0 1 auto', 'min-width: 0', 'max-width: 60%']) assert.ok(val.includes(p), p);
});

test('chart: drawn at the width of the card, so its labels keep their size', () => {
  const card = makeCard();
  card.hass = hassWith(fuelAttrs());
  assert.match(html(card), /viewBox="0 0 400 112"/);
  card.connectedCallback();
  const ro = observers.at(-1);
  assert.equal(ro.targets[0], card);
  ro.fire(230);
  nextFrame();
  // 230 px card: 12 px card padding and 10 px chart padding on each side.
  assert.match(html(card), /viewBox="0 0 186 112"/);
  card.shadowRoot.innerHTML = 'kept';
  ro.fire(232); // a few pixels do not re-render
  assert.equal(html(card), 'kept');
  card.disconnectedCallback();
  assert.equal(ro.targets.length, 0);
  // Twelve months on a narrow card: every other month name, the values only for the current month (no room).
  const narrow = makeCard({ months: 12 });
  narrow.hass = hassWith(fuelAttrs());
  narrow.connectedCallback();
  observers.at(-1).fire(230);
  nextFrame();
  const out = html(narrow);
  assert.equal((out.match(/class="ml/g) || []).length, 6);
  assert.equal((out.match(/class="bv/g) || []).length, 1);
  narrow.disconnectedCallback();
  // A phone (360 px card): twelve values, one a bar.
  const phone = makeCard({ months: 12 });
  phone.hass = hassWith(fuelAttrs());
  phone.connectedCallback();
  observers.at(-1).fire(360);
  nextFrame();
  const bars = (html(phone).match(/class="bar(?! stub)/g) || []).length;
  assert.ok(bars > 1);
  assert.equal((html(phone).match(/class="bv/g) || []).length, bars);
  phone.disconnectedCallback();
});

test('resize: re-rendered at the next frame, never in the observer callback, once, only if the width changed', () => {
  // A render in the callback resized the observed card in the same frame: "ResizeObserver loop completed with
  // undelivered notifications" at every load.
  const card = makeCard();
  card.hass = hassWith(fuelAttrs());
  let renders = 0;
  const render = card._render.bind(card);
  card._render = () => {
    renders += 1;
    render();
  };
  card.connectedCallback();
  const ro = observers.at(-1);
  ro.fire(300);
  ro.fire(320);
  assert.equal(renders, 0);
  nextFrame();
  assert.equal(renders, 1);
  assert.match(html(card), /viewBox="0 0 276 112"/);
  // Out and back within one frame: nothing to render.
  ro.fire(400);
  ro.fire(321);
  nextFrame();
  assert.equal(renders, 1);
  // Removed before the frame: no render.
  ro.fire(500);
  card.disconnectedCallback();
  nextFrame();
  assert.equal(renders, 1);
});

test('not set up, unavailable or not found: each says so, with the sensor', () => {
  const missing = makeCard({ entity: 'sensor.typo' });
  missing.hass = hassWith(fuelAttrs());
  assert.match(html(missing), /class="pill" title="Not found"/);
  assert.match(html(missing), /sensor\.typo is not a Vehicle Consumption sensor/);
  const down = makeCard({ entity: SENSOR });
  const hass = hassWith(null);
  hass.states[SENSOR] = { state: 'unavailable', attributes: { restored: true, friendly_name: 'Family car Consumption' } };
  down.hass = hass;
  assert.match(html(down), /class="pill" title="Unavailable"/);
  assert.match(html(down), /sensor\.family_car_consumption is unavailable/);
  assert.doesNotMatch(html(down), /Settings → Devices/);
  const none = makeCard();
  none.hass = hassWith(null);
  assert.match(html(none), /Not set up/);
  assert.match(html(none), /Settings → Devices/);
});

test('no entity set, the only vehicle unavailable (Home Assistant starting): unavailable, not "Not set up"', () => {
  const down = (registry, states) => {
    const card = makeCard();
    const hass = hassWith(null);
    hass.entities = registry;
    hass.states = states;
    card.hass = hass;
    return html(card);
  };
  const restored = { state: 'unavailable', attributes: { restored: true, friendly_name: 'Family car Consumption' } };
  // The main sensor named by its translation key in the registry.
  const named = down(
    { 'sensor.family_car_distance_trip': { platform: 'vehicle_consumption', translation_key: 'distance_trip' }, [SENSOR]: { platform: 'vehicle_consumption', translation_key: 'consumption' } },
    { 'sensor.family_car_distance_trip': { state: '42.3', attributes: {} }, [SENSOR]: restored },
  );
  assert.match(named, /class="pill" title="Unavailable"/);
  assert.match(named, /sensor\.family_car_consumption is unavailable/);
  assert.doesNotMatch(named, /Not set up/);
  // Without translation keys, every sensor of the integration down (unknown just after a start).
  const all = down(registry(), {
    'sensor.family_car_distance_trip': { state: 'unknown', attributes: {} },
    [SENSOR]: { ...restored, state: 'unknown' },
  });
  assert.match(all, /class="pill" title="Unavailable"/);
  assert.doesNotMatch(all, /Not set up/);
  // A vehicle that works is still picked over one that is down.
  const card = makeCard();
  const hass = hassWith(fuelAttrs());
  hass.entities = { ...hass.entities, 'sensor.van_consumption': { platform: 'vehicle_consumption', translation_key: 'consumption' } };
  hass.states['sensor.van_consumption'] = { state: 'unavailable', attributes: {} };
  card.hass = hass;
  assert.doesNotMatch(html(card), /Unavailable/);
});

test('section count: the rows shown out of the total when the list is longer', () => {
  const trip = { start: '2026-10-30T08:00:00+01:00', distance: 10, fuel_consumption: 5, cost: 1 };
  const card = makeCard();
  card.hass = hassWith(fuelAttrs({ trips: Array.from({ length: 6 }, () => trip) }));
  assert.match(html(card), /data-key="trips"[\s\S]*?<span class="count">5\/6<\/span>/);
  const few = makeCard();
  few.hass = hassWith(fuelAttrs());
  assert.match(html(few), /data-key="trips"[\s\S]*?<span class="count">1<\/span>/);
});

test('KPIs on a narrow card: the unit goes under the value, labels and sub-lines wrap', () => {
  const css = styles();
  const at = css.search(/@container \(max-width: \d+px\) \{[^@]*\.kv small/);
  assert.ok(at >= 0);
  const block = css.slice(at, css.indexOf('} }', at));
  // The unit wraps too ("kWh/100" over "km" rather than cut), and the chart's title row wraps its period.
  assert.match(block, /\.kv small \{ display: block; margin-left: 0; white-space: normal; \}/);
  assert.match(block, /\.kl, \.ks \{ white-space: normal;/);
  assert.match(block, /\.chead \{ flex-wrap: wrap; row-gap: 0;/);
  // Under 200 px, the tile labels keep their words without their icon ("Odometer" was cut in two).
  assert.match(css, /@container \(max-width: 200px\) \{ \.kl ha-icon \{ display: none !important; \} \}/);
});

test('editor: the chart options are hidden while the chart is off', () => {
  const editor = new VehicleConsumptionCardEditor();
  editor.appendChild = () => {};
  editor.dispatchEvent = () => {};
  editor.setConfig({ type: 'custom:vehicle-consumption-card' });
  editor.hass = hassWith(fuelAttrs());
  const names = () => editor._form.schema.map((s) => s.name);
  assert.ok(names().includes('chart_metric') && names().includes('months'));
  editor.setConfig({ type: 'custom:vehicle-consumption-card', chart: false });
  assert.ok(!names().includes('chart_metric') && !names().includes('months'));
  assert.ok(names().includes('chart'));
});

test('times follow the 12 / 24 h setting of Home Assistant', () => {
  const d = '2026-10-30T17:05:00Z';
  const at = (time_format, lang = 'en') =>
    vcFormat({ locale: { language: lang, time_format, time_zone: 'server' } }, lang, 'EUR').date(d).replace(/\s/g, ' ');
  const h24 = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(d));
  const h12 = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(d));
  assert.ok(at('24').endsWith(h24), at('24'));
  assert.doesNotMatch(at('24'), /PM/);
  assert.ok(at('12', 'fr').replace(/\s/g, ' ').endsWith(h12.replace(/\s/g, ' ')), at('12', 'fr'));
  assert.match(at('language'), /PM/);
});

test('trips: the trip being driven is listed first, marked as driving, and counted', () => {
  const card = makeCard();
  const trip = { start: '2026-11-02T08:32:00+01:00', end: null, distance: 20, fuel_consumption: 5, cost: 1.99 };
  card.hass = hassWith(fuelAttrs({ driving: true, trip }));
  card._toggle('trips');
  card._render();
  const section = html(card).split('data-section="trips"')[1].split('</section>')[0];
  const rows = section.split('class="row').slice(1);
  assert.equal(rows.length, 2);
  assert.match(rows[0], /20.0 km · Driving/);
  assert.doesNotMatch(rows[1], /Driving/);
  assert.match(section, />2</);

  // Parked: the last trip is only in the list once, not as a trip being driven.
  card.hass = hassWith(fuelAttrs());
  card._render();
  const parked = html(card).split('data-section="trips"')[1].split('</section>')[0];
  assert.equal(parked.split('class="row').length - 1, 1);
});

test('CO₂: chart metric in kg, and the CO₂ per km under the cost per km', () => {
  const a = fuelAttrs();
  a.total = { ...a.total, co2_per_km: 134 };
  a.months = a.months.map((m) => ({ ...m, co2: vcFiniteish(m.distance) }));
  a.month = { ...a.month, co2: 25 };
  const card = makeCard({ chart_metric: 'co2' });
  card.hass = hassWith(a);
  const out = html(card);
  assert.match(out, /CO₂<small>kg CO₂/);
  assert.match(out, /134 g CO₂\/km/);
  // Without the figure (an older integration), nothing is added.
  const plain = makeCard();
  plain.hass = hassWith(fuelAttrs());
  assert.doesNotMatch(html(plain), /CO₂\/km/);
});

function vcFiniteish(distance) {
  return Number.isFinite(Number(distance)) ? Math.round(Number(distance) * 0.13) : null;
}

test('imperial units: miles, gallons, mpg, cost and CO₂ per mile; the popup sends litres and the source odometer', async () => {
  const card = makeCard();
  const attrs = fuelAttrs({
    units: 'imperial',
    odometer: 30000,
    odometer_unit: 'km',
    fuel_quantity: 8.3,
    trip: { start: '2026-10-30T08:00:00+01:00', distance: 26.3, fuel: 0.63, fuel_consumption: 41.7, cost: 4.32 },
    total: { distance: 6089, fuel_consumption: 38.6, cost_per_km: 0.172, co2_per_km: 216 },
  });
  const hass = hassWith({ ...attrs, imperial_value: 38.6, imperial_unit: 'mpg' }, {});
  card.hass = hass;
  const out = html(card);
  // The sensor stays in L/100 km (its statistics): the pill shows its imperial figure.
  assert.match(out, /class="pill" title="38.6 mpg"/);
  assert.match(out, /63 % · 8.3 gal/);
  assert.match(out, /41.7<small>mpg/);
  assert.match(out, /26.3 mi/);
  assert.match(out, /Cost per mi/);
  assert.match(out, /€0.172<small>\/mi/);
  assert.match(out, /216 g CO₂\/mi/);
  assert.match(out, /48,100 mi/);
  assert.match(out, /41.2 gal/);
  assert.doesNotMatch(out, /L\/100 km|\bkm\b/);

  card._openPopup();
  assert.match(html(card), /<em>gal<\/em>/);
  // The odometer field is in the odometer sensor's unit (km here), prefilled from the miles shown.
  assert.match(html(card), /placeholder="48,280"><em>km<\/em>/);
  card._input('amount', '10');
  card._input('odometer', '48300');
  await card._save();
  const [call] = JSON.parse(JSON.stringify(hass.calls));
  assert.equal(call.data.liters, 37.85411784);
  assert.equal(call.data.odometer, 48300);
});

test('metric stays the default: no units attribute, km and L/100 km', () => {
  const card = makeCard();
  card.hass = hassWith(fuelAttrs());
  assert.match(html(card), /Cost per km/);
  assert.match(html(card), /42.3 km/);
});

// ── Mini card ──
function makeMini(config = {}) {
  const card = new VehicleConsumptionMiniCard();
  const attrs = new Set();
  card.setAttribute = (name) => attrs.add(name);
  card.hasAttribute = (name) => attrs.has(name);
  card.attachShadow = () => {
    card.shadowRoot = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    return card.shadowRoot;
  };
  card.setConfig(config);
  return card;
}

test('mini card: compact view (gauges, last trip, odometer), its detail button opens the full card and back', () => {
  const card = makeMini();
  card.hass = hassWith(fuelAttrs());
  let out = html(card);
  assert.ok(card.hasAttribute('mini'));
  assert.match(out, /<ha-card class="lvl-ok mini/);
  assert.match(out, /class="gauge g-fuel/);
  assert.match(out, /k-trip/);
  assert.match(out, /k-odo/);
  assert.doesNotMatch(out, /k-month|k-cost|class="chart"|class="sections"|class="icon-btn add"/);
  assert.match(out, /class="zoom" title="Show details" aria-label="Show details" aria-expanded="false"/);
  // The badge keeps its 40 px.
  assert.match(styles(), /\.badge \{ flex: none; width: 40px; height: 40px;/);
  assert.deepEqual(JSON.parse(JSON.stringify(card.getGridOptions())), { columns: 6, min_columns: 6, rows: 'auto' });
  assert.equal(card.getCardSize(), 3);

  card._zoomClick({ stopPropagation() {}, detail: 1 });
  out = html(card);
  assert.match(out, /k-month/);
  assert.match(out, /class="chart"/);
  assert.match(out, /class="sections"/);
  assert.match(out, /class="icon-btn add"/);
  assert.match(out, /class="zoom" title="Back to the compact view"[^>]*aria-expanded="true"/);
  assert.equal(card.getGridOptions().rows, 'auto');
  assert.equal(card.getGridOptions().min_columns, 8);

  card._zoomClick({ stopPropagation() {}, detail: 1 });
  assert.doesNotMatch(html(card), /class="chart"/);
});

test('mini card: a click outside folds the full view back (capture phase), not inside it nor in a dialog', () => {
  const card = makeMini();
  card.hass = hassWith(fuelAttrs());
  const added = [];
  const doc = context.document;
  const add = doc.addEventListener;
  doc.addEventListener = (type, fn, capture) => added.push({ type, fn, capture });
  card.connectedCallback();
  doc.addEventListener = add;
  const outside = added.find((l) => l.type === 'click' && l.capture === true);
  assert.ok(outside, 'no capture-phase click listener');
  card._setZoom(true);
  outside.fn({ composedPath: () => [card] });
  assert.equal(card._zoomed, true);
  outside.fn({ composedPath: () => [{ localName: 'ha-more-info-dialog' }] });
  assert.equal(card._zoomed, true);
  card._openPopup();
  assert.ok(card._popup);
  outside.fn({ composedPath: () => [{ localName: 'div' }] });
  assert.equal(card._zoomed, false);
  assert.equal(card._popup, null);
  assert.equal(listeners.keydown, undefined);
  card.disconnectedCallback();
});

test('mini card: zoom: false removes the detail button; the editor offers it, the full card editor does not', () => {
  const card = makeMini({ zoom: false });
  card.hass = hassWith(fuelAttrs());
  assert.doesNotMatch(html(card), /class="zoom"/);
  const editor = new VehicleConsumptionMiniCardEditor();
  editor.appendChild = () => {};
  editor.setConfig({ type: 'custom:vehicle-consumption-mini-card' });
  editor.hass = hassWith(fuelAttrs());
  assert.ok(editor._form.schema.some((s) => s.name === 'zoom'));
  assert.equal(editor._form.computeLabel({ name: 'zoom' }), 'Details button (full view)');
  const full = new VehicleConsumptionCardEditor();
  full.appendChild = () => {};
  full.setConfig({ type: 'custom:vehicle-consumption-card' });
  full.hass = hassWith(fuelAttrs());
  assert.ok(!full._form.schema.some((s) => s.name === 'zoom'));
  assert.equal(VehicleConsumptionMiniCard.getConfigElement !== VehicleConsumptionCard.getConfigElement, true);
});

test('card picker: both cards listed, named in the language of Home Assistant', () => {
  const types = JSON.parse(JSON.stringify(context.window.customCards.map((c) => c.type)));
  assert.deepEqual(types, ['vehicle-consumption-card', 'vehicle-consumption-mini-card']);
  assert.equal(context.window.customCards[1].name, 'Vehicle Consumption Mini Card');
  context.window.localStorage = { getItem: () => '"fr"' };
  assert.equal(vcPickerLang(), 'fr');
  assert.equal(vcT(vcPickerLang(), 'mini_name'), 'Mini-carte consommation véhicule');
  context.window.localStorage = { getItem: () => '"sr-Latn"' };
  assert.equal(vcPickerLang(), 'sr-Latn');
  delete context.window.localStorage;
  assert.equal(vcPickerLang(), 'en');
});

test('popup: modal (aria-modal), Tab and Shift+Tab stay inside, the focus goes back to the add button', () => {
  const card = makeCard();
  card.hass = hassWith(fuelAttrs());
  const focused = [];
  const el = (name) => ({ name, addEventListener() {}, focus: (opts) => { card.shadowRoot.activeElement = el.byName[name]; focused.push([name, opts]); } });
  el.byName = {};
  for (const n of ['close', 'amount', 'cost', 'odometer', 'cancel', 'save', 'add']) el.byName[n] = el(n);
  const items = ['close', 'amount', 'cost', 'odometer', 'cancel', 'save'].map((n) => el.byName[n]);
  const sheet = { querySelectorAll: () => items, scrollIntoView() {} };
  card.shadowRoot.querySelector = (sel) =>
    sel === '.sheet' ? sheet : sel === '.add' ? el.byName.add : sel === 'input[name="amount"]' ? el.byName.amount : null;
  card._openPopup();
  assert.match(html(card), /class="sheet" role="dialog" aria-modal="true"/);

  let prevented = 0;
  const tab = (shiftKey) => listeners.keydown({ key: 'Tab', shiftKey, preventDefault: () => prevented++ });
  card.shadowRoot.activeElement = el.byName.save;
  tab(false);
  assert.equal(card.shadowRoot.activeElement, el.byName.close);
  tab(true);
  assert.equal(card.shadowRoot.activeElement, el.byName.save);
  // In the middle: the browser moves the focus itself.
  card.shadowRoot.activeElement = el.byName.cost;
  tab(false);
  assert.equal(prevented, 2);
  // Focus outside the popup: brought back in.
  card.shadowRoot.activeElement = null;
  tab(false);
  assert.equal(card.shadowRoot.activeElement, el.byName.close);

  focused.length = 0;
  listeners.keydown({ key: 'Escape' });
  assert.equal(card._popup, null);
  assert.deepEqual(JSON.parse(JSON.stringify(focused)), [['add', { preventScroll: true }]]);
});

test('trips: an estimated trip (coarse fuel sensor) is marked in the list', () => {
  const card = makeCard({});
  card._open = new Set(['trips']);
  card.hass = hassWith(
    fuelAttrs({
      trips: [
        { start: '2026-10-30T08:00:00+01:00', distance: 11, fuel_consumption: 7.2, cost: 1.58, estimated: true },
        { start: '2026-10-29T08:00:00+01:00', distance: 300, fuel_consumption: 7, cost: 42, estimated: false },
      ],
    }),
  );
  const out = html(card);
  assert.match(out, /11.0 km · ≈ Estimated/);
  assert.doesNotMatch(out, /300.0 km · ≈/);
  assert.equal(vcT('fr', 'estimated'), 'Estimé');
});

test('illustration: fuel pump on a road, the tank on its screen, the months tracked and the last refuel worked out', () => {
  const card = makeCard();
  card.hass = hassWith(fuelAttrs({ fuel_type: 'diesel' }));
  const out = html(card);
  // The scene moves left of the header buttons (one: the add button) so the pump stays clear of them.
  assert.match(out, /<div class="banner lvl-ok k-fuel" data-uid="\d+" style="--vc-sr: 21px;">/);
  assert.match(out, /class="vc-road"/);
  assert.match(out, /class="vc-cnt" x="379" y="\d+">31.5L</);
  assert.match(out, /class="vc-grade" x="379" y="45.5">B7</);
  assert.match(out, /class="vc-ctxt" y="2.6">41.2 L · €74.10</);
  assert.match(out, /class="vc-unit" x="306" y="13.5">L\/100 km</);
  // Seven months, the current one coloured, a month without data as a stub, the average dashed.
  assert.equal(out.match(/class="vc-(bar|stub)/g).length, 7);
  assert.equal(out.match(/vc-bar vc-now/g).length, 1);
  assert.match(out, /class="vc-avg"/);
  // The car is parked at the pump.
  assert.match(out, /class="vc-parked"/);
  assert.doesNotMatch(out, /class="vc-car"/);
  // Unique per instance.
  const other = makeCard();
  other.hass = hassWith(fuelAttrs());
  assert.notEqual(out.match(/data-uid="(\d+)"/)[1], html(other).match(/data-uid="(\d+)"/)[1]);
});

test('illustration: electric shows the charging station, the battery and the last charge', () => {
  const card = makeCard();
  card.hass = hassWith(evAttrs());
  const out = html(card);
  assert.match(out, /class="banner lvl-ok k-ev"/);
  assert.match(out, /class="vc-cnt" x="379" y="\d+">72%</);
  assert.match(out, /class="vc-bolt"/);
  assert.doesNotMatch(out, /class="vc-grade"/);
  assert.match(out, /class="vc-ctxt" y="2.6">30.5 kWh · €7.60</);
});

test('illustration: the icon colour follows the state (driving, low, not set up), a car drives by while driving', () => {
  const drive = makeCard();
  drive.hass = hassWith(fuelAttrs({ driving: true }));
  assert.match(html(drive), /class="banner lvl-drive/);
  assert.match(html(drive), /class="vc-car"/);
  const low = makeCard();
  low.hass = hassWith(fuelAttrs({ fuel_level: 9 }));
  assert.match(html(low), /class="banner lvl-warn/);
  const none = makeCard();
  none.hass = hassWith(null);
  assert.match(html(none), /class="banner lvl-na/);
  assert.match(html(none), /class="vc-cnt" x="379" y="\d+">--</);
  assert.doesNotMatch(html(none), /class="vc-(car|parked)"/, 'no car when it is not available');
  // The badge takes the level colour, day and night.
  assert.match(rule('.badge'), /color: var\(--c\)/);
  assert.match(rule('.banner.night .badge'), /color: color-mix\(in srgb, var\(--c\) 72%, #fff\)/);
  for (const lvl of ['ok', 'drive', 'warn', 'na']) assert.match(styles(), new RegExp(`ha-card\\.lvl-${lvl} \\{ --c:`));
});

test('illustration: night by the sun or the dark theme, forced by illustration_theme; off gives the classic header', () => {
  const night = (config, extra) => {
    const card = makeCard(config);
    card.hass = hassWith(fuelAttrs(), extra);
    return /class="banner [^"]*night/.test(html(card));
  };
  const sun = (state) => ({ states: { ...hassWith(fuelAttrs()).states, 'sun.sun': { state, attributes: {} } } });
  assert.equal(night({}, sun('below_horizon')), false, 'light theme after sunset: day');
  assert.equal(night({}, { ...sun('below_horizon'), themes: { darkMode: true } }), true, 'dark theme after sunset: night');
  assert.equal(night({}, sun('above_horizon')), false);
  assert.equal(night({}, { themes: { darkMode: true } }), true);
  assert.equal(night({ illustration_theme: 'day' }, sun('below_horizon')), false);
  assert.equal(night({ illustration_theme: 'night' }, sun('above_horizon')), true);
  const sunUp = (dark) => ({ ...sun('above_horizon'), themes: { darkMode: dark } });
  assert.equal(night({}, sunUp(true)), true, 'dark theme while the sun is up: night');
  assert.equal(night({}, sunUp(false)), false, 'light theme while the sun is up: day');
  assert.equal(night({ illustration_theme: 'day' }, sunUp(true)), false, 'forced day wins over the dark theme');
  assert.equal(night({ illustration_theme: 'night' }, sunUp(false)), true, 'forced night wins over the light theme');
  const classic = makeCard({ illustration: false });
  classic.hass = hassWith(fuelAttrs());
  assert.doesNotMatch(html(classic), /class="banner/);
  assert.match(html(classic), /mdi:gauge-low"/);
  assert.match(html(classic), /class="pill"/);
  // The banner is 90 px, edge to edge, with a 10 px road strip; motion stops when reduced.
  assert.match(rule('.banner'), /height: 90px; margin: -12px -12px 0;/);
  assert.match(rule('.banner'), /--vc-g: 10px;/);
  assert.match(styles(), /prefers-reduced-motion: reduce\) \{ \.vc-car, \.vc-bar, \.vc-cnt, \.vc-bolt \{ animation: none !important; \}/);
});

test('illustration: switching to the dark theme re-renders the card', () => {
  const card = makeCard();
  const hass = hassWith(fuelAttrs());
  hass.themes = { darkMode: false };
  card.hass = hass;
  assert.doesNotMatch(html(card), /class="banner [^"]*night/);
  card.hass = { ...hass, themes: { darkMode: true } };
  assert.match(html(card), /class="banner [^"]*night/);
});

test('illustration: the mini card has the same banner, its detail button on it; both editors offer the options', () => {
  const mini = makeMini();
  mini.hass = hassWith(fuelAttrs());
  assert.match(html(mini), /class="banner lvl-ok k-fuel/);
  assert.match(html(mini), /<div class="hbtns"><button class="zoom"/);
  assert.match(html(mini), /<div class="banner [^"]*" data-uid="\d+" style="--vc-sr: 21px;">/);
  mini._zoomClick({ detail: 1 });
  assert.match(html(mini), /<div class="banner [^"]*" data-uid="\d+" style="--vc-sr: 49px;">/, 'add + collapse: two buttons');
  assert.match(styles(), /\.vc-scene \{ position: absolute; right: var\(--vc-sr, 0px\);/);
  assert.match(styles(), /\.banner \.head \{[^}]*right: calc\(var\(--vc-scene-w\) \+ var\(--vc-sr, 0px\)\);/);
  for (const Editor of [VehicleConsumptionCardEditor, VehicleConsumptionMiniCardEditor]) {
    const editor = new Editor();
    editor.appendChild = () => {};
    editor.setConfig({});
    editor.hass = hassWith(fuelAttrs());
    const names = editor._form.schema.map((s) => s.name);
    assert.ok(names.includes('illustration') && names.includes('illustration_theme'), Editor.name);
    editor.setConfig({ illustration: false });
    assert.ok(!editor._form.schema.some((s) => s.name === 'illustration_theme'));
    assert.equal(editor._form.computeLabel({ name: 'illustration' }), 'Illustrated header');
  }
});

test('a tap elsewhere (pointer, iOS) folds the sections and the mini card back; leaving the page resets them', () => {
  const card = makeMini();
  card.hass = hassWith(fuelAttrs());
  card._setZoom(true);
  card._toggle('trips');
  const inside = { composedPath: () => [{ dataset: { section: 'trips' } }, card], detail: 1 };
  const outside = { composedPath: () => [{ localName: 'div', dataset: {} }], detail: 1 };
  // Pressed in the card, released outside (a drag): nothing folds.
  card._onOutsideDown(inside);
  card._onOutsideUp(outside);
  card._onDocDown(inside);
  card._onDocUp(outside);
  assert.equal(card._zoomed, true);
  assert.ok(card._open.has('trips'));
  // A mouse click outside is handled on the pointer: its click event changes nothing more.
  card._onOutsideClick(outside);
  card._onDocClick(outside);
  assert.equal(card._zoomed, true);
  assert.ok(card._open.has('trips'));
  // A tap outside (no click event on iOS).
  card._onDocDown(outside);
  card._onDocUp(outside);
  card._onOutsideDown(outside);
  card._onOutsideUp(outside);
  assert.equal(card._open.size, 0);
  assert.equal(card._zoomed, false);
  // Leaving the page: the popup closes unsaved, the sections fold, the mini card is compact again.
  card._setZoom(true);
  card._toggle('trips');
  card._openPopup();
  assert.ok(card._popup);
  card.disconnectedCallback();
  assert.equal(card._popup, null);
  assert.equal(card._open.size, 0);
  assert.equal(card._zoomed, false);
  card.connectedCallback();
  assert.doesNotMatch(html(card), /class="sheet"|section open|class="chart"/);
  card.disconnectedCallback();
});

const leaseAttrs = (lease) => fuelAttrs({ lease: { start: '2025-01-15', end: '2028-01-15', months: 36, month: 23, ended: false, allowance: 45000, prorata: 28000, pace: 1400, extra_price: 0.08, ...lease } });

test('lease: within the allowance, the distance left and a month to stay within', () => {
  const card = makeCard();
  card.hass = hassWith(leaseAttrs({ driven: 30000, balance: 2000, remaining: 15000, per_month_left: 1154, projected: 48200, overage: 3200, overage_cost: 256 }));
  card._toggle('lease');
  card._render();
  const out = html(card);
  assert.match(out, /class="ltiles">/);
  assert.match(out, /15,000<\/span><span class="lk">km left/);
  assert.match(out, /1,154<\/span><span class="lk">km \/ month to stay within/);
  assert.doesNotMatch(out, /over the allowance/);
});

test('lease: past the allowance, the distance over it in red, no negative distance left or pace to stay within', () => {
  const card = makeCard();
  card.hass = hassWith(leaseAttrs({ driven: 46200, balance: 18200, remaining: -1200, per_month_left: null, projected: 64400, overage: 19400, overage_cost: 1552 }));
  card._toggle('lease');
  card._render();
  const out = html(card);
  assert.match(out, /class="lease lt-bad/);
  assert.match(out, /class="ltiles two">/);
  assert.match(out, /class="ltile warn"><span class="lv">1,200<\/span><span class="lk">km over the allowance/);
  assert.doesNotMatch(out, /km left|to stay within|-1,200|−1,200/);
});

test('lease: a tap on the gauge switches to the curve and back, listened once on the shadow root', () => {
  const card = makeCard();
  card.hass = hassWith(leaseAttrs({ driven: 30000, balance: 2000, remaining: 15000, per_month_left: 1154, projected: 48200, overage: 3200, overage_cost: 256 }));
  const on = {};
  card.shadowRoot.addEventListener = (type, fn) => (on[type] = fn);
  card._listen();
  card._toggle('lease');
  card._render();
  assert.doesNotMatch(html(card), /class="lease [^"]*curve/);
  const swap = { matches: (sel) => sel === '.lswap', dataset: {} };
  const tap = () => on.click({ target: { closest: (sel) => (sel.includes('.lswap') ? swap : null) } });
  tap();
  assert.match(html(card), /class="lease lt-[a-z]+ curve"/);
  tap();
  assert.doesNotMatch(html(card), /class="lease [^"]*curve/);
});

test('editor: schema and labels set again once the language translations are in', () => {
  // Until its file has loaded, a language reads the English texts (scripts/i18n-split.mjs).
  const fr = { ...VC_I18N.fr };
  for (const k of Object.keys(fr)) VC_I18N.fr[k] = VC_I18N.en[k] ?? fr[k];
  try {
    const editor = new VehicleConsumptionCardEditor();
    editor.appendChild = () => {};
    const config = { type: 'custom:vehicle-consumption-card', language: 'fr' };
    editor.setConfig(config);
    editor.hass = hassWith(fuelAttrs());
    const form = editor._form;
    const [schema, label] = [form.schema, form.computeLabel];
    assert.equal(label({ name: 'title' }), VC_I18N.en.ed_title);
    Object.assign(VC_I18N.fr, fr);
    // The redraw the translations loader asks for once the file is in.
    editor.setConfig(config);
    assert.notEqual(form.schema, schema);
    assert.notEqual(form.computeLabel, label);
    assert.equal(form.computeLabel({ name: 'title' }), fr.ed_title);
  } finally {
    Object.assign(VC_I18N.fr, fr);
  }
});

test('the integration reloads: the last figures stay 30 seconds, so that the page does not jump', () => {
  const timers = new Map();
  Object.assign(context, { setTimeout: (fn, ms) => (timers.set(ms, fn), ms), clearTimeout: (id) => timers.delete(id) });
  let now = 1e12;
  const real = Date.now;
  Date.now = () => now;
  try {
    const card = makeCard({ entity: SENSOR });
    card.hass = hassWith(fuelAttrs());
    const figures = html(card);
    const gone = () => {
      const hass = hassWith(null);
      hass.states[SENSOR] = { state: 'unavailable', attributes: { restored: true } };
      return hass;
    };
    card.hass = gone();
    assert.equal(html(card), figures);
    // Back: drawn as usual, nothing left waiting
    card.hass = hassWith(fuelAttrs());
    assert.equal(timers.size, 0);
    // Gone for good: told after 30 seconds, without any update of Home Assistant
    card.hass = gone();
    assert.deepEqual([...timers.keys()], [30000]);
    now += 30000;
    timers.get(30000)();
    assert.match(html(card), /class="pill" title="Unavailable"/);
  } finally {
    Date.now = real;
    delete context.setTimeout;
    delete context.clearTimeout;
  }
});

test('the header is measured once for the same texts, and what was measured is written with it', () => {
  const t = fakeRow(74, 92, 173);
  const card = cardWithRow(t);
  card._sig = null;
  card._fit = null;
  let measured = 0;
  const fit = card._fitPill;
  card._fitPill = function () {
    measured++;
    fit.call(this);
  };
  card._render();
  assert.equal(measured, 1);
  const attrs = fuelAttrs();
  card.hass = hassWith({ ...attrs, fuel_quantity: attrs.fuel_quantity + 1 });
  assert.equal(measured, 1);
  assert.match(html(card), /class="htxt titles below"/);
  card.hass = hassWith({ ...attrs, vehicle: 'Another car' });
  assert.equal(measured, 2);
});
