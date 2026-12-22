var fs = require("fs");
var path = require("path");
var assert = require("assert");

var html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
var ok = 0;

function block(id) {
  var m = new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>').exec(html);
  assert.ok(m, "script#" + id + " missing");
  return m[1];
}

function fakeDoc() {
  function mk(tag) {
    var n = { tag: tag, className: "", children: [], raw: "", listeners: {} };
    n.appendChild = function (c) { n.children.push(c); return c; };
    n.removeChild = function (c) { n.children.splice(n.children.indexOf(c), 1); return c; };
    n.addEventListener = function (ev, fn) { n.listeners[ev] = fn; };
    Object.defineProperty(n, "firstChild", { get: function () { return n.children[0] || null; } });
    Object.defineProperty(n, "textContent", {
      get: function () { return n.raw; },
      set: function (v) { n.raw = String(v); }
    });
    Object.defineProperty(n, "innerHTML", {
      get: function () { throw new Error("innerHTML read"); },
      set: function () { throw new Error("innerHTML used"); }
    });
    return n;
  }
  var ids = { head: mk("div"), tabs: mk("div"), body: mk("div") };
  return { createElement: mk, getElementById: function (id) { return ids[id] || null; }, ids: ids };
}

function texts(n, out) {
  out = out || [];
  if (n.raw) { out.push(n.raw); }
  n.children.forEach(function (c) { texts(c, out); });
  return out;
}

var CODE = block("pure") + "\n" + block("dom") + "\n;return VBT;";

function load(hash, win) {
  var doc = fakeDoc();
  var VBT = new Function("atob", "location", "document", "window", CODE)(atob, { hash: hash }, doc, win || {});
  VBT.doc = doc;
  return VBT;
}

function enc(o) { return Buffer.from(JSON.stringify(o), "utf8").toString("base64url"); }

function check(name, fn) { fn(); ok += 1; console.log("PASS " + name); }

var SNAP = {
  t: "12-22 19:25", bt: [45602, "12-22"],
  q: { n: 7, t: [["G26966", 4, "[數據驗證部門] 修 tdsp_tenure_disp"], ["G1", 0, "waiting"]] },
  p: { n: 2, tp: 55, tpc: 0.5, pos: [["0005.HK", 100, 55, 1.2, "strat1"]] },
  al: { n: 3, top: [["boom", 2]], lts: "09:59", last: "late alert" },
  pl: { tr: false, g: "green", lp: 4, aok: 4, at: 5, ar: 0.8, beat: "beat line" },
  e: { eq: 100000, n: 80, d: "12-19", day: 100, wk: 500, r: 9000 },
  ad: ["tip one", "tip two"],
  w: { zc: 3, fo: "值更中", wr: 0.55, pn: 12.3, pa: false },
  d: { tp: 55, tpc: 0.5, rg: "BULL" },
  b: { n: 8, q: [["G129001", 0, "waiting"]], al: [["boom", 2]] }
};

check("decode round trip keeps Chinese", function () {
  var V = load("");
  assert.deepEqual(JSON.parse(V.decode(enc(SNAP))), SNAP);
  assert.equal(V.decode("not base64 !!"), "");
  assert.equal(V.decode(""), "");
});

check("payload found with Telegram keys before and after", function () {
  assert.deepEqual(load("#tgWebAppData=x%3D&d=" + enc(SNAP) + "&tgWebAppVersion=8.0").parse("#tgWebAppData=x%3D&d=" + enc(SNAP) + "&tgWebAppVersion=8.0"), SNAP);
  var V = load("#d=" + enc(SNAP) + "&tgWebAppThemeParams=%7B%7D");
  assert.equal(V.hashParam("#d=abc&tgWebAppVersion=8", "tgWebAppVersion"), "8");
});

check("no payload and garbage payload show the empty state", function () {
  assert.strictEqual(load("#tgWebAppVersion=8.0").parse("#tgWebAppVersion=8.0"), null);
  assert.strictEqual(load("").parse(""), null);
  assert.strictEqual(load("#d=!!!!").parse("#d=!!!!"), null);
  assert.strictEqual(load("#d=" + enc(SNAP).slice(0, 9)).parse("#d=" + enc(SNAP).slice(0, 9)), null);
  var t = texts(load("").doc.ids.body).join("|");
  assert.ok(t.indexOf("冇數據") >= 0 && t.indexOf("開 App") >= 0, t);
});

check("default tab draws the queue with header time", function () {
  var V = load("#d=" + enc(SNAP));
  var body = texts(V.doc.ids.body).join("|"), head = texts(V.doc.ids.head).join("|");
  assert.ok(body.indexOf("等你批 (7)") >= 0, body);
  assert.ok(body.indexOf("修 tdsp_tenure_disp") >= 0 && body.indexOf("等 4 日") >= 0, body);
  assert.ok(head.indexOf("資料截至 12-22 19:25") >= 0 && head.indexOf("$45,602") >= 0, head);
});

check("hostile text lands as text only", function () {
  var bad = JSON.parse(JSON.stringify(SNAP));
  bad.q.t[0][2] = "<img src=x onerror=alert(1)>";
  bad.ad = ["<b>&run</b><script>alert(2)</script>"];
  var V = load("#d=" + enc(bad));
  assert.ok(texts(V.doc.ids.body).join("|").indexOf("<img src=x onerror=alert(1)>") >= 0);
  V.show("ad");
  assert.ok(texts(V.doc.ids.body).join("|").indexOf("<b>&run</b><script>alert(2)</script>") >= 0);
});

check("long strings are clipped", function () {
  var long = JSON.parse(JSON.stringify(SNAP));
  long.q.t = [["G9", 1, "z".repeat(500)]];
  long.ad = ["y".repeat(900)];
  var V = load("#d=" + enc(long));
  assert.ok(texts(V.doc.ids.body).join("|").indexOf("z".repeat(61)) < 0);
  V.show("ad");
  assert.equal(texts(V.doc.ids.body).join("|").split("y").length - 1, 400);
});

check("trading mode has three states", function () {
  var V = load(""), s = { t: "x", pl: { g: "unknown" } };
  assert.ok(JSON.stringify(V.view(s, "pl")).indexOf("❔ 未知") >= 0);
  s.pl.tr = false;
  assert.ok(JSON.stringify(V.view(s, "pl")).indexOf("🧪 SIMULATE") >= 0);
  s.pl.tr = true;
  assert.ok(JSON.stringify(V.view(s, "pl")).indexOf("🔥 LIVE") >= 0);
  assert.ok(JSON.stringify(V.view(s, "pl")).indexOf("❔ 錢閘狀態未知") >= 0);
});

check("wrong types never throw", function () {
  var V = load(""), junk = { t: 5, q: "nope", p: [], al: 7, pl: "x", e: null, ad: "tip", w: 3, d: true, b: "z", bt: "no" };
  VBT_TABS(V).forEach(function (k) { assert.ok(Array.isArray(V.view(junk, k[0]))); });
  assert.ok(Array.isArray(V.view(null, "q")) && Array.isArray(V.view("text", "q")));
});

function VBT_TABS(V) { return V.TABS; }

check("all nine tabs switch and mark the active button", function () {
  var V = load("#d=" + enc(SNAP)), i;
  assert.equal(V.TABS.length, 9);
  assert.equal(V.doc.ids.tabs.children.length, 9);
  for (i = 0; i < V.TABS.length; i++) {
    V.doc.ids.tabs.children[i].listeners.click();
    assert.equal(V.doc.ids.tabs.children[i].className, "on");
    assert.equal(V.doc.ids.tabs.children.filter(function (b) { return b.className === "on"; }).length, 1);
    assert.ok(V.doc.ids.body.children.length >= 1, V.TABS[i][0]);
  }
  V.show("nope");
  assert.equal(V.doc.ids.tabs.children[8].className, "on");
});

check("daily tab shares the position list", function () {
  var V = load("#d=" + enc(SNAP));
  V.show("d");
  var body = texts(V.doc.ids.body).join("|");
  assert.ok(body.indexOf("0005.HK ×100") >= 0 && body.indexOf("🐂 BULL") >= 0, body);
  V.show("b");
  body = texts(V.doc.ids.body).join("|");
  assert.ok(body.indexOf("等你批 (8)") >= 0 && body.indexOf("已靜音 alert") >= 0 && body.indexOf("2× boom") >= 0, body);
});

check("number formatting", function () {
  var V = load("");
  assert.equal(V.num(1234567.4), "1,234,567");
  assert.equal(V.sgn(5), "+5");
  assert.equal(V.sgn(-5), "-5");
  assert.equal(V.sgn(NaN), "–");
  assert.equal(V.pct(0.5), "+0.5%");
  assert.equal(V.pct(-1.26), "-1.3%");
  assert.equal(V.cap(null, 5), "");
  assert.equal(V.cap("abcdef", 3), "abc");
});

check("sdk hook calls ready and expand once loaded", function () {
  var calls = [], win = { Telegram: { WebApp: { ready: function () { calls.push("ready"); }, expand: function () { calls.push("expand"); }, setHeaderColor: function (c) { calls.push(c); } } } };
  load("#d=" + enc(SNAP), win).sdk();
  assert.deepEqual(calls, ["ready", "expand", "secondary_bg_color"]);
  assert.doesNotThrow(function () { load("", {}).sdk(); });
});

check("scripts stay ES5 and make no data requests", function () {
  var code = block("pure") + block("dom");
  assert.ok(!/=>/.test(code), "arrow");
  assert.ok(!/`/.test(code), "template literal");
  assert.ok(!/\b(let|const)\s/.test(code), "let/const");
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|\.innerHTML\s*=/.test(code), "network or innerHTML");
  assert.ok(!/insertAdjacentHTML|document\.write|outerHTML/.test(code), "html sink");
});

console.log(ok + " checks passed");
