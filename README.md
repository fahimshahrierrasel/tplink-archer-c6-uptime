# Router Up Time for TP-Link's stock web interface

TP-Link's stock firmware does not show how long the router has been running. This script adds a **Router Up Time** row to the **Advanced → Network → Status** page (written for the current TPOS web interface; confirmed on the Archer C6 v4).

**Nothing is installed on the router.** The script reads the same system-log export that the page's "Save Log" button downloads, takes the uptime from its first line, and shows it as `D day(s), HH:MM:SS`. All changes happen in your browser.

## Features

- Adds the row directly below **Secondary DNS**, in the same style as the stock rows
- Updates the value every second; re-reads the real value from the router once per minute
- Label follows the language chosen in the router interface (19 languages)
- Stops itself automatically if a future firmware contains the row natively
- Makes no external requests — everything stays between your browser and the router

## Requirements

- A TP-Link router with the stock TPOS web interface (Archer C6 / A6 v4 and similar models)
- A userscript manager: **Tampermonkey** ([Chrome](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo), [Edge](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd), [Firefox](https://addons.mozilla.org/firefox/addon/tampermonkey/)) or **Violentmonkey**

## Install with Tampermonkey

1. Install Tampermonkey from your browser's extension store.
2. Click the Tampermonkey icon and choose **Create a new script** (or open the Dashboard → **+** tab).
3. Select everything in the editor, delete it, and paste the complete contents of [`tplink_uptime.user.js`](tplink_uptime.user.js).
4. Press **Ctrl+S** to save.
5. Open the router page and go to **Advanced → Network → Status** — the row is there.

### One-click install (from a Gist or GitHub repository)

If this script is hosted on GitHub, you can skip the copy-and-paste:

1. Open the page of `tplink_uptime.user.js`.
2. Click the **Raw** button.
3. Tampermonkey recognises the file (the URL ends in `.user.js`) and opens its install page. Click **Install**.

Raw URL shapes that work:

```
https://gist.githubusercontent.com/<user>/<gist-id>/raw/tplink_uptime.user.js
https://raw.githubusercontent.com/<user>/<repo>/<branch>/tplink_uptime.user.js
```

Installing from that same link in every browser is also the easiest way to have the script everywhere: install Tampermonkey in each browser, then repeat the three steps above. (Tampermonkey's own sync via Google Drive/Dropbox/OneDrive works too.)

## Install as a bookmarklet (no extension needed)

1. Open [`tplink_uptime.bookmarklet.txt`](tplink_uptime.bookmarklet.txt) and copy the whole single line. It starts with `javascript:`.
2. Create a new bookmark in your browser and paste the line into its **URL** field. If the browser strips the leading `javascript:` on paste, type it back.
3. Open **Advanced → Network → Status** and click the bookmark. The row appears.
4. Click the bookmark again after every page reload or new login — the userscript does this for you automatically, the bookmarklet does not.

## Router addresses

The userscript runs automatically on:

| Address | |
|---|---|
| `http://192.168.0.1/` and `https://192.168.0.1/` | TP-Link default |
| `http://192.168.1.1/` and `https://192.168.1.1/` | common alternative |
| `http://tplinkwifi.net/` and `https://tplinkwifi.net/` | |
| `http://tplinkmodem.net/` and `https://tplinkmodem.net/` | |

If you open the router at a different address (fixed LAN IP, different subnet), add one line directly below the other `// @match` lines in the script header and save:

```
// @match http://<your router address>/*
```

## What exactly does the script do?

For transparency, its complete activity is:

- One `GET /syslog.txt?code=0&asyn=0&disposition=1` request per minute to the router you are already logged into — the identical request the page's "Save Log" button makes. It reads the uptime seconds from the first line (`# Time = YYYY-MM-DD HH:MM:SS <seconds>s`).
- Inserting one extra row into the status table and refreshing its text every second between fetches.
- Nothing else: no settings are changed, nothing is written to the router, and nothing is sent anywhere else.

The value shown is the router's own reported uptime — after a reboot it starts again from zero, which is correct.

## Troubleshooting

| Problem | Fix |
|---|---|
| No row appears | Make sure you are on **Advanced → Network → Status**; the row is only added on that page. Reload the page after saving the script. |
| Still nothing | Check the address in the browser's bar against the table above; add an `// @match` line for it. |
| Label shows in the wrong language | The label follows the language selected inside the router interface. |
| The number resets | The router was rebooted — this is the real uptime, not a bug. |
| Row appears twice | You are running a modified firmware that already contains the row; the script then stops itself. Delete it if you prefer. |

## Uninstall

Open the Tampermonkey Dashboard and delete the script (or remove the bookmark). Nothing remains on the router, because nothing was ever installed there.

## Notes

- The script is per browser and per browser profile. Install it in each browser you use.
- Built from the stock firmware's own web files and tested against a local copy of the interface; confirmed working on the Archer C6 v4. If it misbehaves on another TP-Link model with the same interface style, open an issue in this repository.

## License

Feel free to use, modify and share. A link back is appreciated if you republish it.
