// Entry point. Connects the page to the storage functions in db.js.

import { watchConnection } from './connection.js';
import { deleteNote, getAllNotes, onStorageBlocked, saveNote } from './db.js';
import { registerServiceWorker } from './offline.js';

// How long to wait after the last key press before saving.
const SAVE_DELAY = 400;

// What to tell the user for each StorageError code in db.js.
const STORAGE_HELP = {
  unavailable:
    'This browser is not allowing the app to store data. Check your privacy settings, or leave private browsing.',
  full: 'There is no storage space left. Free up some space, then try again.',
  outdated:
    'A newer version of the app is open in another tab. Copy any unsaved text, then refresh this page.',
  unknown: 'Something went wrong with the browser storage.',
};

const layout = document.querySelector('#layout');
const connection = document.querySelector('#connection');
const offlineNotice = document.querySelector('#offline-notice');
const storageAlert = document.querySelector('#storage-alert');
const storageAlertMessage = document.querySelector('#storage-alert-message');
const retryButton = document.querySelector('#retry');
const updateNotice = document.querySelector('#update-notice');
const updateButton = document.querySelector('#update');
const newNoteButton = document.querySelector('#new-note');
const searchInput = document.querySelector('#search');
const searchStatus = document.querySelector('#search-status');
const clearSearchButton = document.querySelector('#clear-search');
const noteList = document.querySelector('#note-list');
const listEmpty = document.querySelector('#list-empty');
const listEmptyMessage = document.querySelector('#list-empty-message');
const editorForm = document.querySelector('#editor-form');
const editorEmpty = document.querySelector('#editor-empty');
const backButton = document.querySelector('#back');
const deleteButton = document.querySelector('#delete-note');
const saveStatus = document.querySelector('#save-status');
const titleInput = document.querySelector('#note-title');
const bodyInput = document.querySelector('#note-body');

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

let notes = []; // Every saved note, newest edit first.
let current = null; // The note open in the editor, or null.
let dirty = false; // True when the editor has changes that are not saved.
let saveTimer = null;
let saveQueue = Promise.resolve(true);
let savesRunning = 0;
let retryAction = null; // What the Try again button does.
let activateUpdate = null; // Switches to a new version of the app.

/* Storage problems */

function showAlert(message, retry = null) {
  storageAlertMessage.textContent = message;
  retryAction = retry;
  retryButton.hidden = !retry;
  storageAlert.hidden = false;
}

function hideAlert() {
  storageAlert.hidden = true;
}

function showStorageError(summary, error, retry) {
  console.error(summary, error);
  const help = STORAGE_HELP[error.code] ?? STORAGE_HELP.unknown;
  // Trying again cannot help an outdated page. It has to be refreshed.
  showAlert(`${summary} ${help}`, error.code === 'outdated' ? null : retry);
}

/* Searching */

// Returns the notes whose title or body contains the text, ignoring case.
function findNotes(text) {
  const wanted = text.toLowerCase();
  return notes.filter(
    (note) =>
      note.title.toLowerCase().includes(wanted) ||
      note.body.toLowerCase().includes(wanted),
  );
}

/* Showing notes on the page */

function createListItem(note) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'note-item';
  button.dataset.id = note.id;
  if (note.id === current?.id) button.setAttribute('aria-current', 'true');

  // textContent shows the text exactly as typed. Using innerHTML here would
  // let HTML inside a note run as part of the page.
  const title = document.createElement('span');
  title.className = 'note-item-title';
  title.textContent = note.title.trim() || 'Untitled note';

  const preview = document.createElement('span');
  preview.className = 'note-item-preview';
  preview.textContent = note.body.trim().slice(0, 100) || 'No text';

  const date = document.createElement('time');
  date.className = 'note-item-date';
  date.dateTime = new Date(note.updatedAt).toISOString();
  date.textContent = dateFormat.format(note.updatedAt);

  button.append(title, preview, date);
  const item = document.createElement('li');
  item.append(button);
  return item;
}

// Returns false if the note is not in the list, for example during a search.
function focusListItem(id) {
  const button = [...noteList.querySelectorAll('.note-item')].find(
    (item) => item.dataset.id === id,
  );
  button?.focus();
  return Boolean(button);
}

function renderList() {
  // Rebuilding the list removes the focused button, so focus is put back.
  const focusedId = noteList.contains(document.activeElement)
    ? document.activeElement.dataset.id
    : null;

  const searchText = searchInput.value.trim();
  const visible = searchText ? findNotes(searchText) : notes;

  noteList.replaceChildren(...visible.map(createListItem));
  searchStatus.textContent = searchText
    ? `${visible.length} of ${notes.length} notes`
    : '';

  // An empty list means one of two things, and each needs its own message.
  const noMatches = notes.length > 0 && visible.length === 0;
  listEmptyMessage.textContent = noMatches
    ? `No notes match "${searchText}".`
    : 'No notes yet. Choose New note to write your first one.';
  clearSearchButton.hidden = !noMatches;
  listEmpty.hidden = visible.length > 0;

  if (focusedId) focusListItem(focusedId);
}

function showInEditor(note) {
  clearTimeout(saveTimer);
  current = note;
  dirty = false;

  titleInput.value = note?.title ?? '';
  bodyInput.value = note?.body ?? '';
  saveStatus.textContent = note?.updatedAt ? 'Saved' : '';
  editorForm.hidden = !note;
  editorEmpty.hidden = Boolean(note);
  layout.classList.toggle('has-open-note', Boolean(note)); // Used on phones.
  renderList();
}

/* Saving */

async function saveNow() {
  if (!current || !dirty) return true;

  const id = current.id;
  dirty = false;
  savesRunning += 1;
  try {
    const saved = await saveNote({
      id,
      title: titleInput.value,
      body: bodyInput.value,
    });
    notes = [saved, ...notes.filter((note) => note.id !== id)];
    if (current?.id === id) {
      current = saved;
      if (!dirty) saveStatus.textContent = 'Saved';
    }
    hideAlert();
    renderList();
    return true;
  } catch (error) {
    if (current?.id === id) {
      dirty = true; // Keep the text marked as unsaved.
      saveStatus.textContent = 'Not saved';
    }
    showStorageError('Your latest changes are not saved.', error, saveCurrent);
    return false;
  } finally {
    savesRunning -= 1;
  }
}

// Saves run one after another, so an older save can never finish last.
function saveCurrent() {
  clearTimeout(saveTimer);
  saveQueue = saveQueue.then(saveNow);
  return saveQueue;
}

// Used before leaving a note. Returns false if its text could not be saved.
async function finishSaving() {
  do {
    if (!(await saveCurrent())) return false;
  } while (dirty); // Typing may have continued during the save.
  return true;
}

function handleInput() {
  dirty = true;
  saveStatus.textContent = 'Unsaved changes';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveCurrent, SAVE_DELAY);
}

/* Actions */

async function createNewNote() {
  if (!(await finishSaving())) return;
  searchInput.value = ''; // Otherwise a search could hide the new note.
  // The note is only stored once something is typed, so clicking the button
  // by accident does not leave an empty note behind.
  showInEditor({ id: crypto.randomUUID(), title: '', body: '' });
  titleInput.focus();
}

async function openNote(id) {
  if (id === current?.id || !(await finishSaving())) return;
  const note = notes.find((item) => item.id === id);
  if (!note) return;
  showInEditor(note);
  // On phones the list is now hidden, so move focus into the editor view.
  if (backButton.offsetParent) backButton.focus();
}

async function closeNote() {
  if (!(await finishSaving())) return;
  const id = current?.id;
  showInEditor(null);
  if (!focusListItem(id)) searchInput.focus();
}

async function deleteCurrentNote() {
  if (!current) return;
  const { id } = current;
  const name = titleInput.value.trim() || 'Untitled note';
  if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;

  clearTimeout(saveTimer);
  await saveQueue; // Let a running save finish, so it cannot restore the note.
  try {
    // A new note that was never saved is not in the database.
    if (notes.some((note) => note.id === id)) await deleteNote(id);
  } catch (error) {
    showStorageError('The note was not deleted.', error, deleteCurrentNote);
    return;
  }
  hideAlert();
  notes = notes.filter((note) => note.id !== id);
  if (current?.id === id) showInEditor(null);
  else renderList();
  newNoteButton.focus();
}

/* Events */

retryButton.addEventListener('click', async () => {
  await retryAction?.();
  // The button disappears when the retry works, so move focus somewhere useful.
  if (storageAlert.hidden) (current ? bodyInput : newNoteButton).focus();
});

updateButton.addEventListener('click', async () => {
  // Updating reloads the page, so save first.
  if (await finishSaving()) activateUpdate();
});

searchInput.addEventListener('input', renderList);
clearSearchButton.addEventListener('click', () => {
  searchInput.value = '';
  renderList();
  searchInput.focus();
});

newNoteButton.addEventListener('click', createNewNote);
backButton.addEventListener('click', closeNote);
deleteButton.addEventListener('click', deleteCurrentNote);
titleInput.addEventListener('input', handleInput);
bodyInput.addEventListener('input', handleInput);

noteList.addEventListener('click', (event) => {
  const button = event.target.closest('.note-item');
  if (button) openNote(button.dataset.id);
});

// Pressing Enter in the title would reload the page. Move to the text instead.
editorForm.addEventListener('submit', (event) => {
  event.preventDefault();
  bodyInput.focus();
});

// Save straight away when the user switches tab or app.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveCurrent();
});

// Warn before closing or refreshing if a change has not reached the database.
window.addEventListener('beforeunload', (event) => {
  if (!dirty && savesRunning === 0) return;
  saveCurrent();
  event.preventDefault();
});

/* Start */

async function loadNotes() {
  try {
    notes = await getAllNotes();
  } catch (error) {
    showStorageError('Your notes could not be loaded.', error, loadNotes);
    return;
  }
  hideAlert();
  renderList();
  newNoteButton.disabled = false;
  searchInput.disabled = false;
}

onStorageBlocked(() => {
  showAlert(
    'The app is being updated, but it is still open in another tab. Close the other tabs to continue.',
  );
});

loadNotes();

watchConnection((online) => {
  connection.textContent = online ? 'Online' : 'Offline';
  connection.classList.toggle('is-offline', !online);
  offlineNotice.hidden = online;
});

registerServiceWorker((activate) => {
  activateUpdate = activate;
  updateNotice.hidden = false;
});
