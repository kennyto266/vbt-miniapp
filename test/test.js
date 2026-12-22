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
    n.insertBefore = function (c, ref) { var i = ref ? n.children.indexOf(ref) : -1; n.children.splice(i < 0 ? n.children.length : i, 0, c); return c; };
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
function body(V) { return texts(V.doc.ids.body).join("|"); }
function copy(o) { return JSON.parse(JSON.stringify(o)); }
function ksnap() { return { t: SNAP.t, err: [], q: copy(SNAP.q), b: copy(SNAP.b) }; }

function check(name, fn) { fn(); ok += 1; console.log("PASS " + name); }

var SNAP = {
  t: "12-22 19:25", bt: { p: 45602, d: "12-22" },
  q: { n: 7, q: [{ id: "G26966", d: 4, g: "[數據驗證部門] 修 tdsp_tenure_disp" }, { id: "G1", d: 0, g: "waiting" }] },
  p: { n: 2, tp: 55, tpc: 0.5, pos: [{ s: "0005.HK", q: 100, p: 55, c: 1.2, st: "strat1" }] },
  al: { total: 3, top: [{ a: "boom", n: 2 }], lts: "09:59", last: "late alert" },
  pl: { trading: false, gate: "green", loop: 4, beat: "beat line", au_ok: 4, au_total: 5, au_rate: 0.8 },
  e: { eq: 100000, wk: 500, day: 100, n: 80, last_date: "12-19", realized: 9000 },
  ad: { tips: ["tip one", "tip two"] },
  w: { zc: 3, fo: "值更中", wr: 0.55, pn: 12.3, paused: false },
  d: { tp: 55, tpc: 0.5, rg: "BULL" },
  b: { n: 8, q: [{ id: "G129001", d: 0, g: "waiting" }], al: [{ a: "boom", n: 2 }] }
};

check("decode round trip keeps Chinese", function () {
  var V = load("");
  assert.deepEqual(JSON.parse(V.decode(enc(SNAP))), SNAP);
  assert.equal(V.decode("not base64 !!"), "");
  assert.equal(V.decode(""), "");
});

check("payload found with Telegram keys before and after", function () {
  var h = "#tgWebAppData=x%3D&d=" + enc(SNAP) + "&tgWebAppVersion=8.0";
  assert.deepEqual(load(h).parse(h), SNAP);
  var V = load("#d=" + enc(SNAP) + "&tgWebAppThemeParams=%7B%7D");
  assert.equal(V.hashParam("#d=abc&tgWebAppVersion=8", "tgWebAppVersion"), "8");
});

check("no payload and garbage payload show the empty state", function () {
  assert.strictEqual(load("#tgWebAppVersion=8.0").parse("#tgWebAppVersion=8.0"), null);
  assert.strictEqual(load("").parse(""), null);
  assert.strictEqual(load("#d=!!!!").parse("#d=!!!!"), null);
  assert.strictEqual(load("#d=" + enc(SNAP).slice(0, 9)).parse("#d=" + enc(SNAP).slice(0, 9)), null);
  var t = body(load(""));
  assert.ok(t.indexOf("冇數據") >= 0 && t.indexOf("開 App") >= 0, t);
});

check("default tab draws the queue with header time and /app hint", function () {
  var V = load("#d=" + enc(SNAP)), b = body(V), head = texts(V.doc.ids.head).join("|");
  assert.ok(b.indexOf("等你批 (7)") >= 0, b);
  assert.ok(b.indexOf("修 tdsp_tenure_disp") >= 0 && b.indexOf("等 4 日") >= 0, b);
  assert.ok(b.indexOf("仲有 5 張") >= 0 && b.indexOf("釘頂訊息睇") >= 0, b);
  assert.ok(head.indexOf("資料截至 12-22 19:25") >= 0 && head.indexOf("/app") >= 0 && head.indexOf("$45,602") >= 0, head);
});

check("hostile text lands as text only", function () {
  var bad = copy(SNAP);
  bad.q.q[0].g = "<img src=x onerror=alert(1)>";
  bad.ad.tips = ["<b>&run</b><script>alert(2)</script>"];
  var V = load("#d=" + enc(bad));
  assert.ok(body(V).indexOf("<img src=x onerror=alert(1)>") >= 0);
  V.show("ad");
  assert.ok(body(V).indexOf("<b>&run</b><script>alert(2)</script>") >= 0);
});

check("long strings are clipped on the page side", function () {
  var long = copy(SNAP);
  long.q.q = [{ id: "G9", d: 1, g: "z".repeat(500) }];
  long.q.n = 1;
  long.ad.tips = ["y".repeat(900)];
  var V = load("#d=" + enc(long));
  assert.ok(body(V).indexOf("z".repeat(81)) < 0);
  V.show("ad");
  assert.equal(body(V).split("y").length - 1, 400);
});

check("trading mode has three states", function () {
  var V = load(""), s = { t: "x", pl: { gate: "unknown" } };
  assert.ok(JSON.stringify(V.view(s, "pl")).indexOf("❔ 未知") >= 0);
  s.pl.trading = false;
  assert.ok(JSON.stringify(V.view(s, "pl")).indexOf("🧪 SIMULATE") >= 0);
  s.pl.trading = true;
  assert.ok(JSON.stringify(V.view(s, "pl")).indexOf("🔥 LIVE") >= 0);
  assert.ok(JSON.stringify(V.view(s, "pl")).indexOf("❔ 錢閘狀態未知") >= 0);
});

check("wrong types never throw", function () {
  var V = load("");
  var junk = { t: 5, bt: "no", q: "nope", p: [], al: 7, pl: "x", e: null, ad: "tip", w: 3, d: true, b: "z" };
  V.TABS.forEach(function (k) { assert.ok(Array.isArray(V.view(junk, k[0]))); });
  assert.ok(Array.isArray(V.view(null, "q")) && Array.isArray(V.view("text", "q")));
  assert.equal(V.num(true), "–");
});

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

check("daily and boss tabs", function () {
  var V = load("#d=" + enc(SNAP));
  V.show("d");
  var b = body(V);
  assert.ok(b.indexOf("0005.HK ×100") >= 0 && b.indexOf("🐂 BULL") >= 0, b);
  V.show("b");
  b = body(V);
  assert.ok(b.indexOf("等你批 (8)") >= 0 && b.indexOf("已靜音 alert") >= 0 && b.indexOf("2× boom") >= 0 && b.indexOf("仲有 7 張") >= 0, b);
  V.show("p");
  b = body(V);
  assert.ok(b.indexOf("仲有 1 倉") >= 0 && b.indexOf("+55") >= 0 && b.indexOf("+0.5%") >= 0, b);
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
  var calls = [];
  var win = { Telegram: { WebApp: { ready: function () { calls.push("ready"); }, expand: function () { calls.push("expand"); }, setHeaderColor: function (c) { calls.push(c); } } } };
  load("#d=" + enc(SNAP), win).sdk();
  assert.deepEqual(calls, ["ready", "expand", "secondary_bg_color"]);
  assert.doesNotThrow(function () { load("", {}).sdk(); });
});

check("a render error is printed on screen", function () {
  var V = load("#d=" + enc(SNAP));
  V.view = function () { throw new Error("boom in view"); };
  V.show("p");
  var b = body(V);
  assert.ok(b.indexOf("頁面出錯") >= 0 && b.indexOf("boom in view") >= 0, b);
});

function buttons(V) {
  var out = [];
  (function walk(n) { n.children.forEach(function (c) { if (c.tag === "button" && c.className.indexOf("act ") === 0) { out.push(c); } walk(c); }); })(V.doc.ids.body);
  return out;
}

check("keyboard app payload gets approve and reject buttons that sendData", function () {
  var calls = [];
  var win = { Telegram: { WebApp: { sendData: function (d) { calls.push(d); }, close: function () { calls.push("close"); } } } };
  var V = load("#d=" + enc(ksnap()), win), head = texts(V.doc.ids.head).join("|");
  assert.equal(V.doc.ids.tabs.children.length, 2);
  assert.ok(head.indexOf("✅ 批票 App") >= 0 && head.indexOf("閂 App") >= 0, head);
  var btns = buttons(V);
  assert.equal(btns.length, 4);
  assert.equal(btns[0].raw, "✅ 批");
  assert.equal(btns[1].className, "act no");
  btns[0].listeners.click();
  assert.deepEqual(calls, ["apr G26966"]);
  assert.ok(body(V).indexOf("已送出") >= 0);
  assert.ok(body(V).indexOf("即刻閂 App") >= 0);
  V.show("b");
  btns = buttons(V);
  assert.equal(btns.length, 2);
  btns[1].listeners.click();
  assert.deepEqual(calls, ["apr G26966", "rej G129001"]);
});

check("without sendData the page names the text commands", function () {
  var V = load("#d=" + enc(ksnap()), { Telegram: { WebApp: {} } });
  buttons(V)[0].listeners.click();
  assert.ok(body(V).indexOf("呢度發唔到指令") >= 0, body(V));
});

check("ticket ids are cleaned and rows without an id get no buttons", function () {
  var calls = [];
  var win = { Telegram: { WebApp: { sendData: function (d) { calls.push(d); }, close: function () {} } } };
  var bad = ksnap();
  bad.q.q = [{ id: "G 1\n2", d: 1, g: "x" }, { id: "", d: 0, g: "waiting" }, { d: 3, g: "no id" }];
  bad.q.n = 3;
  var V = load("#d=" + enc(bad), win);
  var btns = buttons(V);
  assert.equal(btns.length, 2);
  btns[1].listeners.click();
  assert.deepEqual(calls, ["rej G12"]);
});

check("dashboard payload hides the buttons and points to the keyboard app", function () {
  var calls = [];
  var win = { Telegram: { WebApp: { sendData: function (d) { calls.push(d); }, close: function () { calls.push("close"); } } } };
  var V = load("#d=" + enc(SNAP), win), head = texts(V.doc.ids.head).join("|");
  assert.equal(buttons(V).length, 0);
  assert.ok(body(V).indexOf("✅ 批票 App」掣") >= 0, body(V));
  assert.ok(head.indexOf("📱 指揮台") >= 0 && head.indexOf("/app") >= 0, head);
  V.show("b");
  assert.equal(buttons(V).length, 0);
  assert.ok(body(V).indexOf("✅ 批票 App」掣") >= 0, body(V));
  assert.deepEqual(calls, []);
});

check("an inline launch refuses to send even with buttons on screen", function () {
  var calls = [];
  var win = { Telegram: { WebApp: { sendData: function (d) { calls.push(d); }, initDataUnsafe: { query_id: "q1" } } } };
  var V = load("#d=" + enc(ksnap()), win);
  buttons(V)[0].listeners.click();
  assert.deepEqual(calls, []);
  assert.ok(body(V).indexOf("發唔到指令") >= 0, body(V));
});

check("a failed section shows a warning card", function () {
  var bad = copy(SNAP);
  bad.err = ["alerts", "daily"];
  var V = load("#d=" + enc(bad));
  V.show("al");
  assert.ok(body(V).indexOf("呢格讀唔到") >= 0, body(V));
  V.show("d");
  assert.ok(body(V).indexOf("呢格讀唔到") >= 0);
  V.show("q");
  assert.ok(body(V).indexOf("呢格讀唔到") < 0);
  assert.ok(body(load("#d=" + enc(SNAP))).indexOf("呢格讀唔到") < 0);
});

check("scripts stay ES5 and make no data requests", function () {
  var code = block("pure") + block("dom");
  assert.ok(!/=>/.test(code), "arrow");
  assert.ok(!/`/.test(code), "template literal");
  assert.ok(!/\b(let|const)\s/.test(code), "let/const");
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|\.innerHTML\s*=/.test(code), "network or innerHTML");
  assert.ok(!/insertAdjacentHTML|document\.write|outerHTML/.test(code), "html sink");
  assert.ok(!/\.close\(/.test(code), "close call");
  assert.ok(code.indexOf("釘頂訊息撳 ✅❌") < 0, "points to buttons that do not exist");
});

console.log(ok + " checks passed");
