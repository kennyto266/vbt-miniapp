# vbt-miniapp

Pop-up Mini App for the private Telegram bot @Vectorbtpenguinbot. This page is an empty shell. It holds layout and drawing code only.

## How the data arrives

1. The bot on the desktop builds a snapshot of the dashboard every 5 minutes, and at once when the owner sends `/app`.
2. It puts the snapshot into the URL of the web_app button on the pinned panel message: `https://kennyto266.github.io/vbt-miniapp/?v=1#d=<base64url JSON>`.
3. Tapping the button opens this page inside Telegram. The page reads `d` from `location.hash`, decodes it and draws nine tabs.

The fragment is never sent to a web server, so GitHub Pages only ever serves the shell. The snapshot lives in the owner's private chat with the bot.

## What it does not do

* No network requests for data.
* No approve or reject actions. Those stay on the pinned panel message.
* No live refresh inside an open Mini App. Send `/app`, then open it again.

## Snapshot shape

Sections keep the field names the pinned panel uses. Lists and strings arrive already cut by the bot. The page cuts again on its own side.

```json
{"t": "12-22 19:25", "bt": {"p": 45602, "d": "12-22"},
 "q": {"n": 7, "q": [{"id": "G26966", "d": 4, "g": "goal text"}]},
 "p": {"n": 2, "tp": 55, "tpc": 0.5, "pos": [{"s": "0005.HK", "q": 100, "p": 55, "c": 1.2, "st": "strat"}]},
 "al": {"total": 3, "top": [{"a": "boom", "n": 2}], "last": "last alert", "lts": "09:59"},
 "pl": {"trading": false, "gate": "green", "loop": 4, "beat": "beat line", "au_ok": 4, "au_total": 5, "au_rate": 0.8},
 "e": {"eq": 100000, "wk": 500, "day": 100, "n": 80, "last_date": "12-19", "realized": 9000},
 "ad": {"tips": ["tip one"]},
 "w": {"zc": 3, "fo": "值更中", "wr": 0.55, "pn": 12.3, "paused": false},
 "d": {"tp": 55, "tpc": 0.5, "rg": "BULL"},
 "b": {"n": 8, "q": [{"id": "G129001", "d": 0, "g": "waiting"}], "al": [{"a": "boom", "n": 2}]}}
```

`trading` is `true`, `false` or absent. Absent means the trading mode is unknown and the page says so. When a list was cut, the page says how many rows are missing.

## Rules

* ES5 syntax only.
* Every string from the snapshot goes in through `textContent`. Goal titles and advisor tips are written by agents and are treated as hostile text.
* A start-up error is printed on screen with its message.

## Test

```sh
node test/test.js
```

## Publish

Push to `main`. GitHub Pages serves it from the root of `main` with the legacy build.
