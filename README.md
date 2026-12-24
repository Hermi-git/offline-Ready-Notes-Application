# Offline-Ready Notes Application

A notes app for creating, editing, searching, and deleting notes. After it has
loaded once, it keeps working without an internet connection.

> Work in progress. Features are built one GitHub issue at a time.

## Planned features

- Create, edit, search, and delete notes
- Notes saved in IndexedDB, so they survive reloads
- App shell cached by a service worker, so the app opens offline
- Clear online/offline status
- Helpful empty states and storage error messages
- Installable as a Progressive Web App

## Tech

HTML, CSS, and JavaScript (ES modules), with IndexedDB and the Service Worker
API. No framework and no build step.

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

## Changing the code

The service worker shows saved copies of the app's files, so an edit does not
appear on a normal refresh. While developing in Chrome or Edge, open DevTools
(F12), go to **Application → Service workers**, and tick **Update on reload**.

Before committing a change to any app file, increase `VERSION` in `sw.js` so
that people who already use the app receive it. Add new files to `APP_FILES`.

## Project structure

| Path               | Purpose                            |
| ------------------ | ---------------------------------- |
| `index.html`       | Page structure                     |
| `css/styles.css`   | Layout, colours, light/dark themes |
| `js/app.js`        | App entry point                    |
| `js/connection.js` | Checks if the app is online        |
| `js/db.js`         | Saves and loads notes (IndexedDB)  |
| `js/offline.js`    | Turns on the service worker        |
| `sw.js`            | Keeps the app's files for offline  |
| `icons/`           | App icon                           |
| `server.js`        | Local development server           |
