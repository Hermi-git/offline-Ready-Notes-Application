// Storage layer. This is the only file that talks to IndexedDB; the rest of the
// app calls the functions exported here.
//
// A note looks like this:
//   { id, title, body, createdAt, updatedAt }
// The two dates are numbers (milliseconds), which makes them easy to sort.

const DB_NAME = 'offline-notes';
const DB_VERSION = 1;
const STORE = 'notes';

let dbPromise = null;
let handleBlocked = () => {};

/**
 * Every function in this file rejects with a StorageError. Its code says what
 * went wrong:
 *   'unavailable' the browser does not allow storage
 *   'full'        there is no space left
 *   'outdated'    another tab is running a newer version of the app
 *   'unknown'     anything else
 */
export class StorageError extends Error {
  constructor(code, cause) {
    super(`Storage error: ${code}`, { cause });
    this.name = 'StorageError';
    this.code = code;
  }
}

function toStorageError(error, fallbackCode) {
  if (error?.name === 'QuotaExceededError') return new StorageError('full', error);
  if (error?.name === 'VersionError') return new StorageError('outdated', error);
  return new StorageError(fallbackCode, error);
}

/**
 * Sets a function to call when another open tab is holding up a database
 * upgrade. The waiting call continues by itself once that tab is closed.
 */
export function onStorageBlocked(handler) {
  handleBlocked = handler;
}

// Opens the database once and reuses that connection for every call.
function openDatabase() {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    // Runs only the first time, or when DB_VERSION is increased.
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };

    request.onblocked = () => handleBlocked();

    request.onsuccess = () => {
      const db = request.result;
      // Let go of the connection if another tab needs to upgrade the database,
      // or if the browser closes it. The next call opens a new one.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => reject(request.error);
  }).catch((error) => {
    dbPromise = null; // Allow the next call to try again.
    throw toStorageError(error, 'unavailable');
  });

  return dbPromise;
}

// Runs one transaction. It resolves only when the transaction completes, so a
// finished save has really been accepted by the database.
async function withStore(mode, work) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    // This line throws if the browser has dropped the connection.
    const transaction = db.transaction(STORE, mode);
    let result;

    transaction.oncomplete = () => resolve(result);
    transaction.onabort = () => reject(transaction.error);

    work(transaction.objectStore(STORE), (value) => {
      result = value;
    });
  }).catch((error) => {
    // Open a new connection next time, in case this one is no longer usable.
    if (error?.name === 'InvalidStateError') dbPromise = null;
    throw toStorageError(error, 'unknown');
  });
}

/** Returns every note, most recently edited first. */
export async function getAllNotes() {
  const notes = await withStore('readonly', (store, setResult) => {
    const request = store.getAll();
    request.onsuccess = () => setResult(request.result);
  });
  return notes.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Returns one note, or undefined if it does not exist. */
export function getNote(id) {
  return withStore('readonly', (store, setResult) => {
    const request = store.get(id);
    request.onsuccess = () => setResult(request.result);
  });
}

/**
 * Creates a note, or updates it when an id is given. Returns the saved note.
 */
export function saveNote({ id = crypto.randomUUID(), title = '', body = '' }) {
  return withStore('readwrite', (store, setResult) => {
    const request = store.get(id);
    request.onsuccess = () => {
      const now = Date.now();
      const note = {
        id,
        title,
        body,
        createdAt: request.result?.createdAt ?? now,
        updatedAt: now,
      };
      store.put(note);
      setResult(note);
    };
  });
}

/** Deletes a note. Deleting one that does not exist is not an error. */
export function deleteNote(id) {
  return withStore('readwrite', (store) => {
    store.delete(id);
  });
}
