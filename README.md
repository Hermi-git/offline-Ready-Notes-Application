# Offline-Ready Notes Application

A notes app for creating, editing, searching, and deleting notes. After it has
loaded once, it keeps working without an internet connection.

![The app working offline with saved notes](docs/screenshots/3-refreshed-offline.png)

## Features

- Create, edit, search, and delete notes
- Notes saved in IndexedDB, so they survive reloads
- The app's own files saved by a service worker, so it opens offline
- Online/offline status that updates by itself
- Helpful empty states and storage error messages
- Installable as a Progressive Web App

## Tech

HTML, CSS, and JavaScript (ES modules), with IndexedDB and the Service Worker
API. No framework and no build step.

## How offline support works

- **Notes** are saved in IndexedDB on the device, so they never need a connection.
- **The app's files** are saved by a service worker on the first visit and are used
  from then on, online or offline.

Read the full [offline strategy](docs/offline-strategy.md) and see the
[test evidence with screenshots](docs/test-evidence.md).

## Run it locally

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing to install.

```bash
npm start
```

Then open <http://localhost:3000>. To use another port, set the `PORT`
environment variable.

To stop the server, press `Ctrl+C` in its terminal. If you see "Port 3000 is
already being used", the server is probably still running in another terminal.

Always use the same address. Browsers store data separately for each address,
so notes saved at `localhost:3000` do not appear at `127.0.0.1:5500`.

Use the local server rather than opening `index.html` directly, because service
workers only run on `localhost` or HTTPS.

## Install it as an app

Open the app in Chrome or Edge and choose the install icon in the address bar.
On Android, use **Install app** or **Add to Home screen** in the browser menu. On
an iPhone or iPad, use **Share → Add to Home Screen** in Safari.

The installed app opens in its own window and also works offline. Installing on a
phone needs an HTTPS address, because `localhost` only refers to the same device.

## Changing the code

The service worker shows saved copies of the app's files, so an edit does not
appear on a normal refresh. While developing in Chrome or Edge, open DevTools
(F12), go to **Application → Service workers**, and tick **Update on reload**.

Before committing a change to any app file, increase `VERSION` in `sw.js` so
that people who already use the app receive it. Add new files to `APP_FILES`.

## Project structure

| Path                   | Purpose                                 |
| ---------------------- | --------------------------------------- |
| `index.html`           | Page structure                          |
| `css/styles.css`       | Layout, colours, light/dark themes      |
| `js/app.js`            | App entry point                         |
| `js/connection.js`     | Checks if the app is online             |
| `js/db.js`             | Saves and loads notes (IndexedDB)       |
| `js/offline.js`        | Turns on the service worker             |
| `sw.js`                | Keeps the app's files for offline       |
| `manifest.webmanifest` | Name, colours, and icons for installing |
| `icons/`               | App icons                               |
| `docs/`                | Offline strategy and test evidence      |
| `server.js`            | Local development server                |
