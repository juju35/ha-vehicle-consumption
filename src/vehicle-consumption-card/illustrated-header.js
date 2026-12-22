// ── Illustrated header ───────────────────────────────────────────────────────
// A 230 × 90 picture (x 200 to 430, the road at y 80 to 90) at the right of a 90 px banner, fading in after the title: the
// mountains, the vehicle beside the fuel pump (fuel, plug-in hybrid) or the charging station (electric), whose screen shows
// the tank / battery, and the tracking: the last months' consumption (bars, the current month coloured, the average dashed)
// and the last refuel or charge worked out (amount and cost). No ids in the picture: several cards on one page cannot clash
// (`uid` still tells the instances apart, for the tests and the styles).
import { vcEsc, vcFinite } from "./core.js";

export const VC_GRADE = { petrol: 'E10', diesel: 'B7', lpg: 'LPG', e85: 'E85' };

// Night picture: forced by illustration_theme, else Home Assistant's dark theme alone (a light theme keeps the day
// picture after sunset).
export const vcIsNight = (hass, config) => {
  const theme = config?.illustration_theme;
  if (theme === 'night') return true;
  if (theme === 'day') return false;
  return !!hass?.themes?.darkMode;
};

// The vehicle, from its left wheel's side at (0, 0): blue (fuel), green (electric) or red (plug-in hybrid).
const VC_CARS = {
  fuel: (k, night) => `<ellipse cx="52" cy="0" rx="54" ry="2.4" fill="#000" opacity=".28"/>${night ? `<path d="M101 -17L142 -14V-1L103 -12Z" fill="${k("#bad8ee", "#ecc985")}"/>` : ""}<path d="M14 -37.5H53" fill="none" stroke="${k("#5a6673", "#8b98a8")}" stroke-width="1.5" stroke-linecap="round"/><path d="M18 -37.5v2M49 -37.5v2" stroke="${k("#5a6673", "#8b98a8")}" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 -8Q0 -9 .6 -13L2 -21Q2.5 -24 5 -26L10.5 -33.5Q12 -35.8 15.5 -36H50Q55 -36 59 -33L72.5 -23.5Q90 -22 97.5 -18.5Q102.5 -16 103 -11.5L103.2 -8Q103.2 -5.5 100.5 -5.5H4.5Q2 -5.5 2 -8Z" fill="${k("#3079b7", "#2b6299")}"/><path d="M8.5 -24L13.5 -31.8Q14.3 -33 16 -33H28.5V-23.5H9.5Q8 -23.5 8.5 -24ZM30.8 -33H46.5V-23.5H30.8ZM48.8 -33H50.5Q54 -33 56.5 -31.2L66.5 -24Q66.8 -23.5 66 -23.5H48.8Z" fill="${k("#bad8ee", "#ecc985")}"/><path d="M15 -33h5l-4 9.5h-5.5ZM37 -33h4.5l-4 9.5H33ZM53 -32.7l3.5 1.6l-3 7.6h-4Z" fill="#fff" opacity=".35"/><path d="M4 -20.5Q50 -22.5 97 -17" stroke="#fff" stroke-width="0.9" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".4"/><path d="M29.6 -23.5V-8M47.7 -23.5V-7.5M66 -23Q68 -16 66 -7.5" stroke="#08233f" stroke-width="0.8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/><rect x="33" y="-19.3" width="5" height="1.5" fill="${k("#dfe9f2", "#b9c7d6")}" rx="0.7"/><rect x="51" y="-19.3" width="5" height="1.5" fill="${k("#dfe9f2", "#b9c7d6")}" rx="0.7"/><path d="M63 -25.5q4.5 -1.5 5 1.5q0 1.5 -1.5 1.5h-3.5Z" fill="${k("#164f86", "#173e69")}"/><path d="M3 -10H101.5Q103.2 -9 103.2 -7.5Q103 -4.5 100 -4.5H5Q2 -4.5 2 -7.5Z" fill="#2a323c"/><path d="M9 -5a11 11 0 0 1 22 0ZM73 -5a11 11 0 0 1 22 0Z" fill="#12171d"/><path d="M94.5 -19.5q5.5 1.8 7.3 5.2l-7.8 -1.3q-2 -2.5 .5 -3.9Z" fill="${k("#fffbe6", "#fff2b8")}"/><path d="M2 -21l4.5 .3q.8 2.7 -1.3 4l-4 .2Z" fill="#e5383b"/><circle cx="20" cy="-8.5" r="8.5" fill="#1b2027"/><circle cx="20" cy="-8.5" r="5.7" fill="${k("#d3dae1", "#a3aebb")}"/><circle cx="20" cy="-8.5" r="4.6" fill="#4b5560"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(0 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(72 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(144 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(216 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(288 20 -8.5)"/><circle cx="20" cy="-8.5" r="1.5" fill="#59636f"/><circle cx="84" cy="-8.5" r="8.5" fill="#1b2027"/><circle cx="84" cy="-8.5" r="5.7" fill="${k("#d3dae1", "#a3aebb")}"/><circle cx="84" cy="-8.5" r="4.6" fill="#4b5560"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(0 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(72 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(144 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(216 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(288 84 -8.5)"/><circle cx="84" cy="-8.5" r="1.5" fill="#59636f"/>`,
  ev: (k, night) => `<ellipse cx="52" cy="0" rx="54" ry="2.4" fill="#000" opacity=".28"/>${night ? `<path d="M101 -17L142 -14V-1L103 -12Z" fill="${k("#bad8ee", "#ecc985")}"/>` : ""}<path d="M14 -37.5H53" fill="none" stroke="${k("#5a6673", "#8b98a8")}" stroke-width="1.5" stroke-linecap="round"/><path d="M18 -37.5v2M49 -37.5v2" stroke="${k("#5a6673", "#8b98a8")}" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 -8Q0 -9 .6 -13L2 -21Q2.5 -24 5 -26L10.5 -33.5Q12 -35.8 15.5 -36H50Q55 -36 59 -33L72.5 -23.5Q90 -22 97.5 -18.5Q102.5 -16 103 -11.5L103.2 -8Q103.2 -5.5 100.5 -5.5H4.5Q2 -5.5 2 -8Z" fill="${k("#3ea279", "#368365")}"/><path d="M8.5 -24L13.5 -31.8Q14.3 -33 16 -33H28.5V-23.5H9.5Q8 -23.5 8.5 -24ZM30.8 -33H46.5V-23.5H30.8ZM48.8 -33H50.5Q54 -33 56.5 -31.2L66.5 -24Q66.8 -23.5 66 -23.5H48.8Z" fill="${k("#bad8ee", "#ecc985")}"/><path d="M15 -33h5l-4 9.5h-5.5ZM37 -33h4.5l-4 9.5H33ZM53 -32.7l3.5 1.6l-3 7.6h-4Z" fill="#fff" opacity=".35"/><path d="M4 -20.5Q50 -22.5 97 -17" stroke="#fff" stroke-width="0.9" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".4"/><path d="M29.6 -23.5V-8M47.7 -23.5V-7.5M66 -23Q68 -16 66 -7.5" stroke="#08233f" stroke-width="0.8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/><rect x="33" y="-19.3" width="5" height="1.5" fill="${k("#dfe9f2", "#b9c7d6")}" rx="0.7"/><rect x="51" y="-19.3" width="5" height="1.5" fill="${k("#dfe9f2", "#b9c7d6")}" rx="0.7"/><path d="M63 -25.5q4.5 -1.5 5 1.5q0 1.5 -1.5 1.5h-3.5Z" fill="${k("#1d7352", "#1c5540")}"/><path d="M3 -10H101.5Q103.2 -9 103.2 -7.5Q103 -4.5 100 -4.5H5Q2 -4.5 2 -7.5Z" fill="#2a323c"/><path d="M9 -5a11 11 0 0 1 22 0ZM73 -5a11 11 0 0 1 22 0Z" fill="#12171d"/><path d="M94.5 -19.5q5.5 1.8 7.3 5.2l-7.8 -1.3q-2 -2.5 .5 -3.9Z" fill="${k("#fffbe6", "#fff2b8")}"/><path d="M2 -21l4.5 .3q.8 2.7 -1.3 4l-4 .2Z" fill="#e5383b"/><circle cx="20" cy="-8.5" r="8.5" fill="#1b2027"/><circle cx="20" cy="-8.5" r="5.7" fill="${k("#d3dae1", "#a3aebb")}"/><circle cx="20" cy="-8.5" r="4.6" fill="#4b5560"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(0 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(72 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(144 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(216 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(288 20 -8.5)"/><circle cx="20" cy="-8.5" r="1.5" fill="#59636f"/><circle cx="84" cy="-8.5" r="8.5" fill="#1b2027"/><circle cx="84" cy="-8.5" r="5.7" fill="${k("#d3dae1", "#a3aebb")}"/><circle cx="84" cy="-8.5" r="4.6" fill="#4b5560"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(0 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(72 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(144 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(216 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(288 84 -8.5)"/><circle cx="84" cy="-8.5" r="1.5" fill="#59636f"/>`,
  hybrid: (k, night) => `<ellipse cx="52" cy="0" rx="54" ry="2.4" fill="#000" opacity=".28"/>${night ? `<path d="M101 -17L142 -14V-1L103 -12Z" fill="${k("#bad8ee", "#ecc985")}"/>` : ""}<path d="M14 -37.5H53" fill="none" stroke="${k("#5a6673", "#8b98a8")}" stroke-width="1.5" stroke-linecap="round"/><path d="M18 -37.5v2M49 -37.5v2" stroke="${k("#5a6673", "#8b98a8")}" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 -8Q0 -9 .6 -13L2 -21Q2.5 -24 5 -26L10.5 -33.5Q12 -35.8 15.5 -36H50Q55 -36 59 -33L72.5 -23.5Q90 -22 97.5 -18.5Q102.5 -16 103 -11.5L103.2 -8Q103.2 -5.5 100.5 -5.5H4.5Q2 -5.5 2 -8Z" fill="${k("#c54b3d", "#924940")}"/><path d="M8.5 -24L13.5 -31.8Q14.3 -33 16 -33H28.5V-23.5H9.5Q8 -23.5 8.5 -24ZM30.8 -33H46.5V-23.5H30.8ZM48.8 -33H50.5Q54 -33 56.5 -31.2L66.5 -24Q66.8 -23.5 66 -23.5H48.8Z" fill="${k("#bad8ee", "#ecc985")}"/><path d="M15 -33h5l-4 9.5h-5.5ZM37 -33h4.5l-4 9.5H33ZM53 -32.7l3.5 1.6l-3 7.6h-4Z" fill="#fff" opacity=".35"/><path d="M4 -20.5Q50 -22.5 97 -17" stroke="#fff" stroke-width="0.9" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".4"/><path d="M29.6 -23.5V-8M47.7 -23.5V-7.5M66 -23Q68 -16 66 -7.5" stroke="#08233f" stroke-width="0.8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/><rect x="33" y="-19.3" width="5" height="1.5" fill="${k("#dfe9f2", "#b9c7d6")}" rx="0.7"/><rect x="51" y="-19.3" width="5" height="1.5" fill="${k("#dfe9f2", "#b9c7d6")}" rx="0.7"/><path d="M63 -25.5q4.5 -1.5 5 1.5q0 1.5 -1.5 1.5h-3.5Z" fill="${k("#9a2c20", "#642822")}"/><path d="M3 -10H101.5Q103.2 -9 103.2 -7.5Q103 -4.5 100 -4.5H5Q2 -4.5 2 -7.5Z" fill="#2a323c"/><path d="M9 -5a11 11 0 0 1 22 0ZM73 -5a11 11 0 0 1 22 0Z" fill="#12171d"/><path d="M94.5 -19.5q5.5 1.8 7.3 5.2l-7.8 -1.3q-2 -2.5 .5 -3.9Z" fill="${k("#fffbe6", "#fff2b8")}"/><path d="M2 -21l4.5 .3q.8 2.7 -1.3 4l-4 .2Z" fill="#e5383b"/><circle cx="20" cy="-8.5" r="8.5" fill="#1b2027"/><circle cx="20" cy="-8.5" r="5.7" fill="${k("#d3dae1", "#a3aebb")}"/><circle cx="20" cy="-8.5" r="4.6" fill="#4b5560"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(0 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(72 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(144 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(216 20 -8.5)"/><rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(288 20 -8.5)"/><circle cx="20" cy="-8.5" r="1.5" fill="#59636f"/><circle cx="84" cy="-8.5" r="8.5" fill="#1b2027"/><circle cx="84" cy="-8.5" r="5.7" fill="${k("#d3dae1", "#a3aebb")}"/><circle cx="84" cy="-8.5" r="4.6" fill="#4b5560"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(0 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(72 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(144 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(216 84 -8.5)"/><rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="${k("#e8edf1", "#b9c3ce")}" transform="rotate(288 84 -8.5)"/><circle cx="84" cy="-8.5" r="1.5" fill="#59636f"/>`,
};

// The scene: `s` = { ev, hybrid, bars: [number|null] (oldest first), avg, unit, calc, screen, grade, level }.
export function vcSceneSvg(s, night) {
  const k = (day, dark) => (night ? dark : day);
  const vals = s.bars.filter((v) => v != null);
  // The range holds the average too, so its dashed line sits among the bars.
  const span = vcFinite(s.avg) ? [...vals, Number(s.avg)] : vals;
  const mx = vals.length ? Math.max(...span) : 1;
  const mn = vals.length ? Math.min(...span) * 0.85 : 0;
  const h = (v) => 7 + ((v - mn) / (mx - mn || 1)) * 20;
  const last = s.bars.length - 1;
  const bars = s.bars
    .map((v, i) => {
      const bh = v == null ? 3 : h(v);
      const cls = v == null ? 'vc-stub' : i === last ? 'vc-bar vc-now' : 'vc-bar';
      return `<rect class="${cls}" style="--i:${i}" x="${(306 + i * 7).toFixed(0)}" y="${(46 - bh).toFixed(1)}" width="5" height="${bh.toFixed(1)}" rx="1"/>`;
    })
    .join('');
  const avg = vcFinite(s.avg) && vals.length ? `<path class="vc-avg" d="M305 ${(46 - h(Number(s.avg))).toFixed(1)} h50"/>` : '';
  const chart = `<g class="vc-hist"><rect class="vc-box" x="302" y="6" width="56" height="43" rx="4"/>${bars}${avg}<text class="vc-unit" x="306" y="13.5">${vcEsc(s.unit)}</text></g>`;
  // The calculation: a pill centred under the chart, as wide as its text.
  const long = String(s.calc || '').length > 15;
  const cw = Math.min(70, Math.max(40, String(s.calc || '').length * (long ? 3.7 : 4.1) + 8));
  const calc = s.calc
    ? `<g class="vc-calc${long ? ' long' : ''}" transform="translate(330 59)"><rect class="vc-cbox" x="${(-cw / 2).toFixed(1)}" y="-7" width="${cw.toFixed(1)}" height="14" rx="4"/><text class="vc-ctxt" y="2.6">${vcEsc(s.calc)}</text></g>`
    : '';
  // The charging station: white with a coloured cap, its bolt in the middle; the pump: coloured, its grade on a label.
  const pump = s.ev
    ? `<g class="vc-pump"><rect x="364" y="16" width="30" height="64" fill="${k("#eaeff3", "#95a0af")}" rx="6" stroke="#9fb0bf" stroke-width=".9"/><path class="vc-body" d="M364 23V21q0 -5 6 -5h18q6 0 6 5v2Z"/><rect class="vc-screen" x="367.5" y="26" width="23" height="14" rx="2"/><text class="vc-cnt" x="379" y="36">${vcEsc(s.screen)}</text><circle class="vc-panel" cx="379" cy="53" r="8.5"/><g transform="translate(379 53)"><path class="vc-bolt" d="M1.4 -6l-5.2 6.900h3.400l-1.3 5.100l5.7 -7.300h-3.600Z"/></g><rect x="360" y="77" width="38" height="3" fill="#59636f" rx="1"/><rect x="393" y="44" width="6" height="10" fill="#24303d" rx="2"/></g>`
    : `<g class="vc-pump"><rect class="vc-body" x="364" y="14" width="30" height="66" rx="3"/><path d="M364 17q0 -3 3 -3h24q3 0 3 3Z" fill="#fff" opacity=".35"/><rect class="vc-screen" x="367" y="19" width="24" height="14" rx="1"/><text class="vc-cnt" x="379" y="29">${vcEsc(s.screen)}</text><rect class="vc-panel" x="370" y="38" width="18" height="10" rx="1"/><text class="vc-grade" x="379" y="45.5">${vcEsc(s.grade)}</text><rect x="360" y="77" width="38" height="3" fill="#59636f" rx="1"/><path d="M394 30q9 0 9 10v18q0 6 -5 6" class="vc-hose" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="394" y="24" width="5" height="11" fill="#24303d" rx="1"/>${s.hybrid ? `<g class="vc-plug" transform="translate(379 62)"><circle r="7"/><path d="M1.2 -5.200l-4.5 6h3l-1.1 4.500l4.9 -6.400h-3.200Z"/></g>` : ''}</g>`;
  // The vehicle: parked at the pump, or going by on the road while driving; none when it is not available. An electric one
  // is plugged in while parked.
  const drive = s.level === 'drive';
  const kind = s.ev ? 'ev' : s.hybrid ? 'hybrid' : 'fuel';
  const car =
    s.level === 'na'
      ? ''
      : `<g class="${drive ? 'vc-car' : 'vc-parked'}">${drive ? `<path d="M212 60h-14M208 68h-20M212 76h-12" stroke="${k("#fff", "#c9d6f0")}" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>` : ''}<g transform="translate(217 84.5) scale(.88)">${VC_CARS[kind](k, night)}</g></g>`;
  const lead = s.ev ? (drive || s.level === 'na' ? `<path class="vc-hose" d="M396 52q8 12 1 24" fill="none"/>` : `<path class="vc-hose" d="M364 60Q340 92 309 72" fill="none"/><circle cx="307" cy="71" r="2.6" fill="#7ff0a8"/>`) : '';
  return `<svg class="vc-scene" viewBox="200 0 230 90" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">
    ${night ? '<g fill="#fff" opacity=".8"><circle cx="208" cy="22" r=".7"/><circle cx="222" cy="6" r=".6"/><circle cx="292" cy="6" r=".7"/><circle cx="412" cy="8" r=".6"/><circle cx="424" cy="24" r=".7"/></g>' : ''}${night ? `<circle cx="238" cy="16" r="19.5" fill="${k("#ffdf70", "#dfe8ff")}" opacity="${k("0.26", "0.14")}"/><circle cx="238" cy="16" r="6.5" fill="#f1ecd2"/><g fill="#d6cfae" opacity=".8"><circle cx="236" cy="14.5" r="1.56"/><circle cx="240.2" cy="17.4" r="1.95"/><circle cx="237.4" cy="19.4" r="0.97"/></g>` : `<circle cx="238" cy="16" r="22.5" fill="${k("#ffdf70", "#dfe8ff")}" opacity="${k("0.26", "0.14")}"/><circle cx="238" cy="16" r="7.5" fill="#ffb400"/>`}<g transform="translate(268 18) scale(0.75)"><g fill="${k("#e7f0f9", "#485c7e")}"><circle cx="-17" cy="0" r="7.5"/><circle cx="-8" cy="-7" r="9.5"/><circle cx="5" cy="-10" r="12"/><circle cx="17" cy="-3" r="9"/><circle cx="25" cy="2" r="5.6"/><rect x="-25" y="-2" width="56" height="9.6" rx="4.8"/></g><path d="M-15 -6a9 9 0 0 1 9 -7M-1 -17a11 11 0 0 1 9 -2.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="${k("1", "0.22")}"/><path d="M-7 3a7 7 0 0 1 9 -5M9 4a8 8 0 0 1 9 -6" stroke="${k("#b7cfe6", "#2c3c5b")}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".75"/></g><g transform="translate(372 13) scale(0.6)"><g fill="${k("#e7f0f9", "#485c7e")}"><circle cx="-17" cy="0" r="7.5"/><circle cx="-8" cy="-7" r="9.5"/><circle cx="5" cy="-10" r="12"/><circle cx="17" cy="-3" r="9"/><circle cx="25" cy="2" r="5.6"/><rect x="-25" y="-2" width="56" height="9.6" rx="4.8"/></g><path d="M-15 -6a9 9 0 0 1 9 -7M-1 -17a11 11 0 0 1 9 -2.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="${k("1", "0.22")}"/><path d="M-7 3a7 7 0 0 1 9 -5M9 4a8 8 0 0 1 9 -6" stroke="${k("#b7cfe6", "#2c3c5b")}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".75"/></g><path d="M200 62L246 26L270 46L304 14L344 50L372 28L430 60V80H200Z" fill="${k("#a9bfd6", "#2b3f5e")}"/><path d="M304 14L292 25l7 3l5 -4l6 5l5 -4ZM246 26l-7 6l6 1l4 -2l5 2Z" fill="${k("#fff", "#aebcd0")}"/><path d="M200 59Q230 57 250 60T430 52V80H200Z" fill="${k("#a5d98a", "#23503f")}"/><g transform="translate(224 72) scale(0.62)"><path d="M0 -40L9 -24H5L12 -14H7L14 -4H-14L-7 -14H-12L-5 -24H-9Z" fill="${k("#4f9d62", "#2a5a48")}"/><path d="M0 -40L9 -24H5L12 -14H7L14 -4H0Z" fill="${k("#357a4b", "#1f4637")}"/></g><g transform="translate(236 72) scale(0.75)"><path d="M0 -40L9 -24H5L12 -14H7L14 -4H-14L-7 -14H-12L-5 -24H-9Z" fill="${k("#4f9d62", "#2a5a48")}"/><path d="M0 -40L9 -24H5L12 -14H7L14 -4H0Z" fill="${k("#357a4b", "#1f4637")}"/></g><g transform="translate(350 72) scale(0.6)"><path d="M0 -40L9 -24H5L12 -14H7L14 -4H-14L-7 -14H-12L-5 -24H-9Z" fill="${k("#4f9d62", "#2a5a48")}"/><path d="M0 -40L9 -24H5L12 -14H7L14 -4H0Z" fill="${k("#357a4b", "#1f4637")}"/></g><g transform="translate(362 72) scale(0.75)"><path d="M0 -40L9 -24H5L12 -14H7L14 -4H-14L-7 -14H-12L-5 -24H-9Z" fill="${k("#4f9d62", "#2a5a48")}"/><path d="M0 -40L9 -24H5L12 -14H7L14 -4H0Z" fill="${k("#357a4b", "#1f4637")}"/></g><path d="M336 58Q316 62 330 66T300 80H344Q352 72 344 67T340 58Z" fill="${k("#8b949e", "#4a525c")}"/><path d="M337 60Q325 63 336 67T322 79" stroke="#fff" stroke-width="1.1" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 3"/>
    ${car}${lead}${chart}${calc}${pump}</svg>`;
}

// The picture fades in right of the header's text, whatever its length and the card's width: --sf0 and --sf1 are where
// the fade starts and ends in the picture. `limit`: the share of the picture the text may cover at most.
export const fitScene = (root, text, limit) => {
  const banner = root?.querySelector?.(".banner");
  const box = banner?.querySelector?.(".vc-scene")?.getBoundingClientRect?.();
  if (!box?.width || !banner.style?.setProperty) return;
  let end = 0;
  for (const n of banner.querySelectorAll(text)) {
    const range = document.createRange();
    range.selectNodeContents(n);
    end = Math.max(end, Math.min(n.getBoundingClientRect().right, range.getBoundingClientRect().right));
  }
  const from = Math.round(Math.min(Math.max(end - box.left - 4, 0), box.width * limit));
  banner.style.setProperty("--sf0", `${from}px`);
  banner.style.setProperty("--sf1", `${from + Math.round(box.width * 0.15)}px`);
};

// The banner's styles: sky (day / night), title on its left, the scene at its right, the road strip under it all.
export const VC_BANNER_STYLE = `
      .banner { position: relative; height: 90px; margin: -12px -12px 0; overflow: hidden; --vc-g: 10px;
                --vc-scene-w: min(200px, 62%); --sky-text: #0d2a45; --sky-muted: #3b5b78;
                background: linear-gradient(#e3f2fd, #9fd0f5); }
      .banner.night { --sky-text: #fff; --sky-muted: rgba(255,255,255,.78);
                      background: linear-gradient(#14233f, #294468); }
      .banner .head { position: absolute; z-index: 1; left: 0; top: 0; bottom: var(--vc-g); right: calc(var(--vc-scene-w) + var(--vc-sr, 0px));
                      padding: 8px 8px 8px 14px; box-sizing: border-box; min-width: 0; color: var(--sky-text); }
      .banner .badge { position: relative; background: rgba(255,255,255,.62); box-shadow: inset 0 0 0 1px rgba(13,42,69,.12); }
      .banner.night .badge { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14);
                             color: color-mix(in srgb, var(--c) 72%, #fff); }
      .htxt { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
      /* The pill in the level's colour on a frosted tint (where it goes: the rule in the card's styles, _fitPill). */
      .banner .title { color: var(--sky-text); }
      /* The title keeps about four characters even where the picture leaves almost no room (mini card, 2 buttons). */
      .banner .titles .trow > .title { min-width: 4ch; }
      .banner .pill { display: inline-flex; align-items: center; gap: 4px; max-width: 51%; line-height: 16px; box-sizing: border-box; border-radius: 12px;
                      background: color-mix(in srgb, var(--c) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c) 45%, #0d2a45); }
      .banner.night .pill { background: color-mix(in srgb, var(--c) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c) 35%, #ffffff); }
      .banner .pdot { display: block; width: 7px; height: 7px; flex: none; }
      .banner .ptxt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
      .banner .titles.below { gap: 0; }
      .hsub { font-size: 13px; color: var(--sky-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
              font-variant-numeric: tabular-nums; }
      /* The header buttons (log a refuel, the mini card's expand / collapse) on one line at the banner's top right
         corner: 24 px frosted round buttons, 4 px apart, the scene moved left of them (--vc-sr). */
      .hbtns { position: absolute; z-index: 2; top: 5px; right: 5px; display: flex; gap: 4px; }
      .hbtns .icon-btn, .hbtns .zoom { margin: 0; width: 24px; height: 24px; color: #33506b; background: rgba(255,255,255,.55);
                                       box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); backdrop-filter: blur(4px); }
      .hbtns .icon-btn ha-icon, .hbtns .zoom ha-icon { --mdc-icon-size: 16px; }
      .hbtns .icon-btn:hover, .hbtns .zoom:hover { background: rgba(255,255,255,.75); color: #33506b; }
      .banner.night .hbtns .icon-btn, .banner.night .hbtns .zoom { color: #fff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
      .banner.night .hbtns .icon-btn:hover, .banner.night .hbtns .zoom:hover { background: rgba(255,255,255,.22); color: #fff; }
      .vc-road { position: absolute; left: 0; right: 0; bottom: 0; height: var(--vc-g); background: #858c94; box-shadow: inset 0 1px 0 #6f767d; }
      .vc-road::after { content: ""; position: absolute; left: 0; right: 0; top: calc(50% - .8px); height: 1.6px;
                        background: repeating-linear-gradient(90deg, rgba(255,255,255,.85) 0 9px, transparent 9px 18px); }
      .night .vc-road { background: #2c323b; box-shadow: inset 0 1px 0 #3a414b; }
      .night .vc-road::after { background: repeating-linear-gradient(90deg, rgba(255,255,255,.4) 0 9px, transparent 9px 18px); }
      /* --vc-scene-w is the width the text leaves the picture, which fades in after it (--sf0, --sf1: see fitScene). */
      .vc-scene { position: absolute; right: var(--vc-sr, 0px); bottom: 0; height: 90px; width: 230px; overflow: hidden;
                  -webkit-mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px), #000 calc(100% - var(--sf2, 0px)), transparent); mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px), #000 calc(100% - var(--sf2, 0px)), transparent); }
      .banner:has(.hbtns) .vc-scene { --sf2: 14px; }
      .vc-scene text { font-family: Roboto, system-ui, sans-serif; }
      .vc-box { fill: #fff; stroke: #dbe2ea; stroke-width: 1; } .night .vc-box { fill: #2a3446; stroke: #3a4456; }
      .vc-unit { font-size: 5.5px; font-weight: 500; fill: #5c6470; } .night .vc-unit { fill: #a0a6ae; }
      .vc-bar { fill: #c9d2de; transform-box: fill-box; transform-origin: 50% 100%; } .night .vc-bar { fill: #4a5568; }
      .vc-stub { fill: #e3e8ee; } .night .vc-stub { fill: #343e50; }
      .banner { --vc-k: #f58220; } .banner.k-ev { --vc-k: #43a047; } .banner.lvl-na { --vc-k: #9aa1a9; }
      .vc-bar.vc-now, .night .vc-bar.vc-now { fill: var(--vc-k); }
      .vc-avg { fill: none; stroke: var(--vc-k); stroke-width: 1; stroke-dasharray: 2 2; }
      .vc-cbox { fill: #fff; stroke: var(--vc-k); stroke-width: 1.3; } .night .vc-cbox { fill: #2a3446; }
      .vc-calc.long .vc-ctxt { font-size: 6.6px; } .vc-ctxt { font-size: 7.5px; font-weight: 700; text-anchor: middle; fill: color-mix(in srgb, var(--vc-k) 80%, #000); }
      .night .vc-ctxt { fill: color-mix(in srgb, var(--vc-k) 75%, #fff); }
      .vc-body { fill: var(--vc-k); }
      .vc-screen { fill: #101418; }
      .vc-cnt { font-size: 8px; font-weight: 700; text-anchor: middle; fill: #ffd65a; }
      .lvl-warn .vc-cnt { fill: #ffb020; animation: vc-blink 1.2s steps(2) infinite; }
      .vc-panel { fill: #fff; opacity: .9; } .night .vc-panel { fill: #e6e9ee; }
      .vc-grade { font-size: 6.5px; font-weight: 700; text-anchor: middle; fill: var(--vc-k); }
      .vc-bolt { fill: var(--vc-k); }
      .k-ev .vc-bolt { animation: vc-glow 2s ease-in-out infinite; }
      .vc-plug circle { fill: #43a047; stroke: #fff; stroke-width: .8; } .vc-plug path { fill: #fff; }
      .vc-hose { fill: none; stroke: #24303d; stroke-width: 2.6; stroke-linecap: round; } .night .vc-hose { stroke: #0f1620; }
      .vc-car { animation: vc-drive 7s linear infinite; }
      .vc-bar { animation: vc-bars 6s ease-out infinite; animation-delay: calc(var(--i, 0) * 100ms); }
      /* Narrow card (the mini card in a phone's section): only the pump or the charging station beside the title. */
      @container (max-width: 340px) {
        .banner { --vc-scene-w: 66px; }
        .vc-hist, .vc-calc { display: none; }
      }
      @keyframes vc-drive { from { transform: translateX(-140px); } to { transform: translateX(230px); } }
      @keyframes vc-bars { 0% { transform: scaleY(.1); } 30%, 100% { transform: scaleY(1); } }
      @keyframes vc-blink { 50% { opacity: .25; } }
      @keyframes vc-glow { 50% { opacity: .45; } }
      @media (prefers-reduced-motion: reduce) {
        .vc-car, .vc-bar, .vc-cnt, .vc-bolt { animation: none !important; }
      }
`;

// Patches `cur` in place to the markup `html`: kept nodes keep their size, their running animations and the focus,
// so a state update does not make the card jump (a stylesheet, a chart or a scene created again can leave the card
// without its height for a frame, and the sections grid reflows). Children are matched by `data-section`, else by
// position. A custom element with no markup inside (ha-icon) draws itself: it is kept as it is while its markup stays
// the same, and replaced by the new one when that changes.
export function vcPatchAttrs(cur, next) {
  for (const { name } of [...cur.attributes]) if (!next.hasAttribute(name)) cur.removeAttribute(name);
  for (const { name, value } of next.attributes) if (cur.getAttribute(name) !== value) cur.setAttribute(name, value);
  // A field typed in no longer follows its value attribute: it gets the value of the new markup.
  if (cur.localName === 'input' && cur.value !== (next.getAttribute('value') ?? '')) cur.value = next.getAttribute('value') ?? '';
}
export function vcKey(n) {
  return n?.nodeType === 1 ? n.getAttribute('data-section') : null;
}
export function vcLeaf(n) {
  return n.nodeType === 1 && n.localName.includes('-') && !n.childNodes.length;
}
export function vcSig(n) {
  return [...n.attributes].map((a) => `${a.name}=${a.value}`).join(' ');
}
export function vcMark(n) {
  if (n.nodeType !== 1) return;
  if (vcLeaf(n)) n._morphSig = vcSig(n);
  else for (const c of n.childNodes) vcMark(c);
}
export function vcPatchChildren(cur, next) {
  const old = [...cur.childNodes];
  const fresh = [...next.childNodes];
  const byKey = new Map();
  for (const o of old) {
    const k = vcKey(o);
    if (k !== null && !byKey.has(k)) byKey.set(k, o);
  }
  const used = new Set();
  fresh.forEach((n, i) => {
    const k = vcKey(n);
    let o = k !== null ? byKey.get(k) : old[i];
    if (!o || o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || used.has(o) || (k === null && vcKey(o) !== null)) o = null;
    const ref = cur.childNodes[i] ?? null;
    if (o && vcLeaf(n) && o._morphSig !== vcSig(n)) o = null;
    if (!o) {
      vcMark(n);
      cur.insertBefore(n, ref);
      return;
    }
    used.add(o);
    if (o !== ref) cur.insertBefore(o, ref);
    if (n.nodeType === 1) {
      if (vcLeaf(n)) return;
      vcPatchAttrs(o, n);
      vcPatchChildren(o, n);
    } else if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
  });
  while (cur.childNodes.length > fresh.length) cur.removeChild(cur.lastChild);
}
export function vcMorph(cur, html) {
  // Not a DOM node (a stand-in in the unit tests): written as a whole.
  if (!cur.childNodes) {
    cur.innerHTML = html;
    return;
  }
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  vcPatchChildren(cur, tpl.content);
}
