// Entry point. Connects the page to the storage functions in db.js.

import { deleteNote, getAllNotes, saveNote } from './db.js';

// How long to wait after the last key press before saving.
const SAVE_DELAY = 400;

const layout = document.querySelector('#layout');
const newNoteButton = document.querySelector('#new-note');
const noteList = document.querySelector('#note-list');
const listEmpty = document.querySelector('#list-empty');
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

function focusListItem(id) {
  [...noteList.querySelectorAll('.note-item')]
    .find((button) => button.dataset.id === id)
    ?.focus();
}

function renderList() {
  // Rebuilding the list removes the focused button, so focus is put back.
  const focusedId = noteList.contains(document.activeElement)
    ? document.activeElement.dataset.id
    : null;

  noteList.replaceChildren(...notes.map(createListItem));
  listEmpty.hidden = notes.length > 0;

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
    renderList();
    return true;
  } catch (error) {
    console.error('Could not save the note', error);
    if (current?.id === id) {
      dirty = true; // Keep the text marked as unsaved.
      saveStatus.textContent = 'Not saved';
    }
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
  focusListItem(id);
}

async function deleteCurrentNote() {
  if (!current) return;
  const { id } = current;
  const name = titleInput.value.trim() || 'Untitled note';
  if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;

  clearTimeout(saveTimer);
  await saveQueue; // Let a running save finish, so it cannot restore the note.
  try {
    await deleteNote(id);
  } catch (error) {
    console.error('Could not delete the note', error);
    saveStatus.textContent = 'Not deleted';
    return;
  }
  notes = notes.filter((note) => note.id !== id);
  if (current?.id === id) showInEditor(null);
  else renderList();
  newNoteButton.focus();
}

/* Events */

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

try {
  notes = await getAllNotes();
  renderList();
  newNoteButton.disabled = false;
} catch (error) {
  console.error('Could not load notes', error);
  listEmpty.textContent = 'Your notes could not be loaded.';
}
