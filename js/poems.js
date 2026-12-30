import { database, onValue, push, ref, remove, serverTimestamp, set, update } from './firebase.js';
import { getLocalDateKey } from './date.js';

const board = document.getElementById('poems-board');
const poemsRef = ref(database, 'poems');
const pending = new Map();
const failed = new Set();
let poems = [];
let latestSnapshot;
let needsRender = false;

loadPoems();

// Keep the active editor mounted while Firebase echoes local writes.
function applySnapshot() {
  if (!needsRender || failed.size || pending.size || board.contains(document.activeElement)) return;
  const draft = poems.find(poem => poem.isDraft);
  poems = normaliseRemotePoems(latestSnapshot);
  if (draft) poems[poems.length - 1] = draft;
  needsRender = false;
  board.replaceChildren(...poems.map(createPoem));
  resizeAll();
}

board.addEventListener('focusout', () => {
  flushChanges();
  setTimeout(applySnapshot, 0);
});
window.addEventListener('pagehide', flushChanges);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushChanges();
});

function flushChanges() {
  for (const { timer, poem } of pending.values()) {
    clearTimeout(timer);
    savePoem(poem);
  }
}

function loadPoems() {
  showPoemsStatus('Loading poems...');

  onValue(
    poemsRef,
    (snapshot) => {
      latestSnapshot = snapshot.val();
      needsRender = true;
      applySnapshot();
    },
    (error) => {
      console.error('Firebase poems listener failed:', error);
      showPoemsStatus('Poems cannot load yet. Check the Firebase Realtime Database rules.');
    }
  );
}

/**
 * Firebase stores poems as an object keyed by database id. This turns it into
 * a sorted array and always adds exactly one local blank notepad at the end.
 */
function normaliseRemotePoems(value) {
  const savedPoems = Object.entries(value || {})
    .filter(([, poem]) => poem && typeof poem === "object")
    .map(([firebaseKey, poem]) => ({
      firebaseKey,
      date: typeof poem.date === 'string' ? poem.date : getLocalDateKey(new Date()),
      content: typeof poem.content === 'string' ? poem.content : '',
      createdAt: poem.createdAt || 0,
      updatedAt: poem.updatedAt || 0,
      isDraft: false
    }))
    .filter((poem) => poem.content.trim())
    .sort((a, b) => {
      const dateDifference = b.date.localeCompare(a.date);
      const updatedDifference = Number(b.updatedAt || 0) - Number(a.updatedAt || 0);

      return dateDifference || updatedDifference || b.firebaseKey.localeCompare(a.firebaseKey);
    });

  return [...savedPoems, createBlankPoem()];
}

function showPoemsStatus(message) {
  board.replaceChildren();

  const status = document.createElement('p');
  status.className = 'poems-status';
  status.textContent = message;
  board.append(status);
}

function autoResize(textarea) {
  textarea.style.height = 'auto';
  textarea.style.height = textarea.scrollHeight + 'px';
}

function resizeAll() {
  const fields = board.querySelectorAll('.poem-text');
  fields.forEach(field => { field.style.height = 'auto'; });
  const heights = Array.from(fields, field => field.scrollHeight);
  fields.forEach((field, index) => { field.style.height = heights[index] + 'px'; });
}

let width;
new ResizeObserver(([entry]) => {
  if (width === entry.contentRect.width) return;
  width = entry.contentRect.width;
  resizeAll();
}).observe(board);
document.fonts.ready.then(resizeAll);

function createPoem(poem) {
  const article = document.createElement('article');
  article.className = 'poems-notepad';
  article.dataset.poemKey = poem.firebaseKey;
  if (poem.isDraft) article.classList.add('poem-draft');

  const date = document.createElement('input');
  date.type = 'date';
  date.className = 'poem-date';
  date.value = poem.date;
  date.setAttribute('aria-label', 'Poem date');

  const text = document.createElement('textarea');
  text.className = 'poem-text';
  text.value = poem.content;
  text.rows = 1;
  text.placeholder = 'Write a new poem...';
  text.setAttribute('aria-label', 'Poem text');

  text.addEventListener('input', () => {
    poem.content = text.value;
    autoResize(text);
    if (poem.isDraft && poem.content.trim()) {
      poem.firebaseKey = push(poemsRef).key;
      poem.isDraft = false;
      poem.isNew = true;
      article.dataset.poemKey = poem.firebaseKey;
      article.classList.remove('poem-draft');
      addBlankPoem();
    }
    queuePoemSave(poem);
  });

  date.addEventListener('input', () => {
    poem.date = date.value || getLocalDateKey(new Date());
    queuePoemSave(poem);
  });

  article.append(date, text);
  return article;
}

function queuePoemSave(poem) {
  if (poem.isDraft) return;
  clearTimeout(pending.get(poem.firebaseKey)?.timer);
  const timer = setTimeout(() => savePoem(poem), 650);
  pending.set(poem.firebaseKey, { timer, poem });
}

async function savePoem(poem) {
  const key = poem.firebaseKey;
  pending.delete(key);
  const target = ref(database, 'poems/' + key);
  const data = { content: poem.content, date: poem.date, updatedAt: serverTimestamp() };
  try {
    if (!poem.content.trim()) {
      poem.isNew = true;
      await remove(target);
      needsRender = true;
    } else if (poem.isNew) {
      poem.isNew = false;
      await set(target, { ...data, createdAt: serverTimestamp() });
    } else {
      await update(target, data);
    }
    failed.delete(key);
    applySnapshot();
  } catch (error) {
    console.error('Poem save failed:', error);
    failed.add(key);
    let warning = board.querySelector('[role="alert"]');
    if (!warning) {
      warning = document.createElement('p');
      warning.className = 'poems-status';
      warning.setAttribute('role', 'alert');
      board.prepend(warning);
    }
    warning.textContent = 'Save failed. Copy your changes before leaving.';
  }
}

function addBlankPoem() {
  if (poems.some((poem) => poem.isDraft)) return;

  const poem = createBlankPoem();
  poems.push(poem);
  board.append(createPoem(poem));
}

function createBlankPoem() {
  return {
    firebaseKey: `draft-${crypto.randomUUID()}`,
    date: getLocalDateKey(new Date()),
    content: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isDraft: true
  };
}
