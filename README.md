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
