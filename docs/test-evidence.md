# Test evidence

Tested on 24 December 2026 with Chrome 159 on Windows 11, at `localhost`. The tests
were run by a script controlling a real Chrome browser with a new, empty profile.
"Offline" means the server was stopped and refusing connections.

## Main online and offline tests

### 1. Create notes online

Two notes were created and saved.

![Online status with two saved notes](screenshots/1-online.png)

### 2. Reopen the app offline

Chrome was closed completely and the server was stopped. After reopening Chrome,
the app loaded with both notes and showed **Offline**.

![Offline status with both notes still listed](screenshots/2-reopened-offline.png)

### 3. Edit offline, then refresh

"Shopping" was edited and "Meeting notes" was created while offline. Both changes
were still there after refreshing the page.

![The offline edit and the new note after a refresh](screenshots/3-refreshed-offline.png)

### 4. Reconnect

The server was started again. The status changed to **Online** without a reload,
and all three notes were still there after refreshing.

![Online again with all three notes](screenshots/4-reconnected.png)

## Other screens

Search:

![Search showing 1 of 3 notes](screenshots/5-search.png)

A simulated full-storage error. The typed text stays on screen:

![Storage error with a Try again button](screenshots/6-storage-error.png)

Phone size, offline, in dark mode:

![Phone layout while offline](screenshots/7-phone-offline.png)

## All results

| Test                                                         | Result |
| ------------------------------------------------------------ | ------ |
| Create, edit, search, and delete notes                       | Pass   |
| Notes remain after refreshing                                | Pass   |
| Reopen the app offline after closing the browser             | Pass   |
| Create and edit offline, then refresh                        | Pass   |
| Reconnect and find all notes                                 | Pass   |
| Status changes when the network is lost and restored         | Pass   |
| Status shows Offline when only the server is unreachable     | Pass   |
| Storage blocked, storage full, and failed delete (simulated) | Pass   |
| Database upgrade held up by another tab                      | Pass   |
| Update the app without losing newly typed text               | Pass   |
| A broken update leaves the old version working               | Pass   |
| App works online without service worker support              | Pass   |
| Install, then open offline in its own window                 | Pass   |

The installation test used Chrome's developer tools to install the app.

**Not tested:** other browsers, a physical phone, a screen reader, and a device that
has really run out of storage.

## Repeat the main test yourself

1. Run `npm start` and open <http://localhost:3000>.
2. Create a note and wait for "Saved".
3. Press `Ctrl+C` in the terminal to stop the server, and close the tab.
4. Open <http://localhost:3000> again. The app and the note load.
5. Edit the note, wait for "Saved", and refresh. The edit is still there.
6. Run `npm start` again. The status returns to Online within about 15 seconds.
