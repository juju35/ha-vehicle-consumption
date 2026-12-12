// The ha-* charter: no filled button. The popup's buttons are outlined on a see-through face, the main one in the
// accent outline; its tabs are grey text, the active one underlined (no filled pill).
import assert from "node:assert/strict";
import { test } from "node:test";
import { bundle } from "../scripts/bundle.mjs";

const CSS = bundle("src/vehicle-consumption-card/index.js").replace(/\/\*[\s\S]*?\*\//g, "");
const RULES = [...CSS.matchAll(/([^{}`;]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim().replace(/\s+/g, " "), m[2]]);
const rule = (sel) => RULES.filter(([s]) => s.split(",").map((x) => x.trim()).includes(sel)).map(([, d]) => d).join(";");
const FILLED = /background(?:-color)?:\s*(?!\s|transparent|none|color-mix\(in srgb, var\([^)]*\)\s*(?:[0-8]|10)%, transparent\))[^;]+/;

test("charter: no filled button, tabs underlined", () => {
  const buttons = RULES.filter(([s]) => /\.btn\b|\.tabs?\b/.test(s) && !/focus|icon-btn/.test(s));
  assert.ok(buttons.length, "button rules found");
  for (const [sel, decl] of buttons) assert.doesNotMatch(decl, FILLED, sel);
  assert.match(rule(".btn"), /border: 1px solid color-mix\(in srgb, var\(--primary-text-color[^)]*\) 18%, transparent\)/);
  assert.match(rule(".btn"), /border-radius: 18px/);
  assert.match(rule(".btn.accent"), /border-color: color-mix\(in srgb, var\(--primary-color\) 60%, transparent\)/);
  assert.match(rule(".tab.on"), /border-bottom-color: var\(--primary-color\)/);
});
