// The cars of the catalogue: which drawing is asked for, in which paint, and the card's own car when there is none.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";

// The module alone, on stand-ins: `answers` says what the network gives.
const source = readFileSync(new URL("../src/vehicle-consumption-card/catalogue.js", import.meta.url), "utf8").replace(/^export /gm, "");
const SVG = '<svg data-paint="1e3f6d"><path fill="#1e3f6d"/><path fill="#132846"/><path fill="#ffffff"/></svg>';
let lib;
let asked;
let answers;
let timers;
beforeEach(() => {
  asked = [];
  answers = true;
  timers = [];
  const fetch = async (url) => {
    asked.push(url);
    return { ok: answers, status: answers ? 200 : 503, text: async () => SVG };
  };
  const names = ["CATALOGUE", ...["InPaint", "Paint", "CarFile", "Drawing", "CarFailed", "CarImage"]].map((n) => (n === "CATALOGUE" ? "VC_CATALOGUE" : `vc${n}`));
  lib = new Function("fetch", "setTimeout", "URL", `${source}\nreturn { ${names.map((n) => `${n.replace(/^vc_?/i, "")}: ${n}`).join(", ")} };`)(
    fetch,
    (again) => timers.push(again),
    { createObjectURL: () => "blob:car" },
  );
});
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("without a car, or with an id that is none, nothing is asked and the card's own car is drawn", () => {
  for (const car of [undefined, null, "", "../secret", "a b", '"><script>']) assert.equal(lib.CarImage({ car }, 50, 80, 60), undefined);
  assert.deepEqual(asked, []);
});

test("a car in its own paint is the file itself, its wheels on the ground", () => {
  const image = lib.CarImage({ car: "renault-espace" }, 100, 80, 100);
  assert.match(image, /href="https:\/\/cdn\.jsdelivr\.net\/gh\/juju35\/vehicle-images@1\/cars\/renault-espace\.svg"/);
  assert.match(image, /x="50\.0" y="34\.5" width="100\.0" height="46\.0"/);
  assert.deepEqual(asked, []);
});

test("another paint: read once, empty while it loads, drawn again once it is there", async () => {
  let drawn = 0;
  const redraw = () => (drawn += 1);
  const own = { car: "renault-espace", paint: "#aa3322", redraw };
  assert.equal(lib.CarImage(own, 100, 80, 100), "");
  assert.equal(lib.CarImage(own, 100, 80, 100), "");
  await settle();
  assert.equal(asked.length, 1);
  assert.equal(drawn, 1);
  assert.match(lib.CarImage(own, 100, 80, 100), /href="blob:car"/);
});

test("no answer: the card's own car, and the drawing asked again later", async () => {
  answers = false;
  let drawn = 0;
  const own = { car: "renault-espace", paint: "aa3322", redraw: () => (drawn += 1) };
  lib.CarImage(own, 100, 80, 100);
  await settle();
  assert.equal(lib.CarImage(own, 100, 80, 100), undefined);
  assert.equal(drawn, 1, "drawn again once, not at every retry");
  assert.equal(timers.length, 1);
  answers = true;
  timers.pop()();
  await settle();
  assert.equal(drawn, 2);
  assert.match(lib.CarImage(own, 100, 80, 100), /blob:car/);
});

test("a file the browser could not load gives the card's own car back; other pictures are left alone", () => {
  let drawn = 0;
  const redraw = () => (drawn += 1);
  assert.equal(lib.CarFailed("https://example.org/logo.png", redraw), false);
  assert.equal(lib.CarFailed(lib.CarFile("renault-espace"), redraw), true);
  assert.equal(drawn, 1);
  assert.equal(lib.CarImage({ car: "renault-espace", redraw }, 100, 80, 100), undefined);
});

test("the paint: hex digits, with or without #, a number for YAML's sake; its shades follow", () => {
  assert.equal(lib.Paint("#1E3F6D"), "1e3f6d");
  assert.equal(lib.Paint(3000), "003000");
  assert.equal(lib.Paint("red"), null);
  const red = lib.InPaint(SVG, "aa0000");
  assert.match(red, /fill="#aa0000"/);
  assert.doesNotMatch(red, /#132846/, "the shade too");
  assert.match(red, /fill="#ffffff"/, "what is not paint stays");
});

test("the options: the car is `model` in the YAML, `car` for the picker; the other options stay", () => {
  const picker = readFileSync(new URL("../src/vehicle-consumption-card/car-picker.js", import.meta.url), "utf8");
  const line = (name) => picker.split("\n").find((l) => l.startsWith(`export const ${name} = `)).replace("export ", "");
  const [carOf, withCar] = new Function(`${line("vcCarOf")}\n${line("vcWithCar")}\nreturn [vcCarOf, vcWithCar];`)();
  const options = { title: "Car", car: "sensor.x", model: "renault-espace", paint: "#1e3f6d" };
  assert.deepEqual(carOf(options), { car: "renault-espace", paint: "#1e3f6d" });
  assert.deepEqual(carOf({ car: "sensor.x" }), {});
  assert.deepEqual(withCar(options, { car: "tesla-model-3" }), { title: "Car", car: "sensor.x", model: "tesla-model-3" });
  assert.deepEqual(withCar(options, {}), { title: "Car", car: "sensor.x" });
});
