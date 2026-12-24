# Offline strategy

The app stores two things separately, because they change for different reasons.

| What                          | Where it is stored                 | Managed by |
| ----------------------------- | ---------------------------------- | ---------- |
| The app: HTML, CSS, JS, icons | Cache Storage, by a service worker | `sw.js`    |
| The user's notes              | IndexedDB                          | `js/db.js` |

## Opening the app offline

On the first visit, the service worker downloads every file the app needs into a
cache. After that it is **cache first**: it answers from the saved copy and only
uses the network for files it has not saved. The app therefore opens the same way
online and offline.

If any file fails to download, that version is not installed, so the app never
runs from an incomplete copy.

## Saving notes

Notes are always saved to IndexedDB, never sent to a server. Creating, editing,
searching, and deleting work the same online and offline, and there is nothing to
sync after reconnecting.

A note is saved shortly after typing stops, when switching notes, and when leaving
the tab. It shows "Saved" only after the database confirms the change. If saving
fails, the text stays on screen with an explanation and a **Try again** button.

## Updating the app

Each release increases `VERSION` in `sw.js`. The browser downloads the new version
in the background, and the app shows **Update now**. The open note is saved before
the page reloads, and the old cache is then deleted. Notes are not affected.

## Showing the connection status

The browser's `online` and `offline` events show a lost network immediately, but a
connected network may still have no internet. The app also sends a small request to
its server every 15 seconds while visible. That request does not go through the
cache.

## Limits

- The app must be opened online once before it works offline.
- Notes stay in one browser on one device. They are not backed up or synced.
- Clearing the browser's site data deletes the notes.
