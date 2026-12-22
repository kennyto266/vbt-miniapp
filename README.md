# vbt-miniapp

Pop-up Mini App for the private Telegram bot @Vectorbtpenguinbot. This page is an empty shell. It holds layout and drawing code only.

## How the data arrives

1. The bot on the desktop builds a compact snapshot of the dashboard every 5 minutes.
2. It puts the snapshot into the URL of the web_app button on the pinned panel message: `https://kennyto266.github.io/vbt-miniapp/?v=1#d=<base64url JSON>`.
3. Tapping the button opens this page inside Telegram. The page reads `d` from `location.hash`, decodes it and draws nine tabs.

The fragment is never sent to a web server, so GitHub Pages only ever serves the shell. The snapshot lives in the owner's private chat with the bot.

## What it does not do

* No network requests for data.
* No approve or reject actions. Those stay on the pinned panel message.
* No live refresh. Reopen the Mini App to see a newer snapshot.

## Snapshot shape

```json
{"t": "12-22 19:25", "bt": [45602, "12-22"],
 "q": {"n": 7, "t": [["G26966", 4, "goal text"]]},
 "p": {"n": 2, "tp": 55, "tpc": 0.5, "pos": [["0005.HK", 100, 55, 1.2, "strat"]]},
 "al": {"n": 3, "top": [["boom", 2]], "lts": "09:59", "last": "last alert"},
 "pl": {"tr": false, "g": "green", "lp": 4, "aok": 4, "at": 5, "ar": 0.8, "beat": "beat line"},
 "e": {"eq": 100000, "n": 80, "d": "12-19", "day": 100, "wk": 500, "r": 9000},
 "ad": ["tip one"],
 "w": {"zc": 3, "fo": "值更中", "wr": 0.55, "pn": 12.3, "pa": false},
 "d": {"tp": 55, "tpc": 0.5, "rg": "BULL"},
 "b": {"n": 8, "q": [["G129001", 0, "waiting"]], "al": [["boom", 2]]}}
```

`tr` is `true`, `false` or absent. Absent means the trading mode is unknown and the page says so.

## Rules

* ES5 syntax only.
* Every string from the snapshot goes in through `textContent`. Goal titles and advisor tips are written by agents and are treated as hostile text.

## Test

```sh
node test/test.js
```

## Publish

Push to `main`. GitHub Pages serves it from the root of `main` with the legacy build.
