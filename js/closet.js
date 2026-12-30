import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js';
import {
  getDatabase,
  onValue,
  push,
  ref as databaseRef,
  remove,
  serverTimestamp,
  set,
  update
} from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-database.js';
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref as storageRef,
  uploadBytes
} from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-storage.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCVMrnHy7S6B0fi4g5yforJupRVvSBgPNw',
  authDomain: 'our-web19.firebaseapp.com',
  databaseURL: 'https://our-web19-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'our-web19',
  storageBucket: 'our-web19.firebasestorage.app',
  messagingSenderId: '554379671267',
  appId: '1:554379671267:web:26b9ef61465fc4ff8ff7d6',
  measurementId: 'G-YGH3E3VFR1'
};

const firebaseApp = initializeApp(firebaseConfig);
const database = getDatabase(firebaseApp);
const storage = getStorage(firebaseApp);

const categoryLabels = {
  tshirt: 'T-shirt', jeans: 'Jeans', shirt: 'Shirt', sweater: 'Sweater',
  hoodie: 'Hoodie', trousers: 'Trousers', skirt: 'Skirt', shorts: 'Shorts',
  top: 'Top',
  bottom: 'Bottom',
  dress: 'Dress',
  jacket: 'Jacket',
  shoes: 'Shoes',
  accessory: 'Accessory'
};

const closet = {
  owner: 'yeray',
  records: { items: {}, outfits: {} },
  items: [],
  outfits: [],
  selectedItemIds: new Set(),
  positions: new Map(),
  refs: {
    items: databaseRef(database, 'closet/items'),
    outfits: databaseRef(database, 'closet/outfits')
  },
  elements: {},
  toastTimer: null
};

import { cutout } from './closet-cutout.js';
const demo = new URLSearchParams(location.search).has('demo');
const cutoutDemo = new URLSearchParams(location.search).get('demo') === 'cutout';
const demoKey = cutoutDemo ? 'closet:cutout-looks:v1' : 'closet:sample-looks:v1';
// Coordinates in the existing flat-lay photograph, not user uploads.
const samples = {
  jacket: ['Leather bomber', 'jacket', 'Black', 30, 16, 435, 460],
  tee: ['Cotton tee', 'tshirt', 'White', 459, 12, 190, 187],
  denim: ['Straight jeans', 'jeans', 'Blue', 467, 199, 239, 510],
  loafers: ['Loafers', 'shoes', 'Black', 120, 476, 245, 232],
  sneakers: ['Sneakers', 'shoes', 'White', 1540, 493, 234, 222]
};

function openDemo() {
  document.body.classList.add('demo');
  const exit = document.querySelector('.back-link');
  exit.href = 'closet.html';
  exit.textContent = 'Exit demo';
  exit.setAttribute('aria-label', 'Exit demo');
  for (const [id, [name, category, color]] of Object.entries(samples)) {
    closet.records.items[id] = { owner: 'yeray', name, category, color, createdAt: -Object.keys(samples).indexOf(id) };
  }
  closet.records.outfits = JSON.parse(localStorage.getItem(demoKey) || '{}');
  closet.selectedItemIds = new Set(['jacket', 'tee', 'denim', 'loafers']);
  refreshProfile();
  showView('ideas');
  if (cutoutDemo) previewExample();
}

async function previewExample() {
  const example = document.querySelector('#example');
  example.hidden = false;
  const status = example;
  try {
    const file = await cutout(await (await fetch('closet-test.png')).blob());
    const url = URL.createObjectURL(file);
    example.hidden = true;
    closet.records.items.red = { owner: 'yeray', name: 'Burgundy tee', category: 'tshirt', imageUrl: url };
    closet.selectedItemIds = new Set(['red', 'denim', 'sneakers']);
    closet.positions = new Map([
      ['red', { x: .03, y: .04, size: .61, z: 3 }],
      ['denim', { x: .19, y: .15, size: .8, z: 1 }],
      ['sneakers', { x: .09, y: .67, size: .29, z: 2 }]
    ]);
    refreshProfile();
  } catch (error) {
    status.textContent = 'Cutout failed: ' + error.message;
  }
}

document.addEventListener('DOMContentLoaded', initialiseCloset);

function initialiseCloset() {
  closet.elements = {
    itemForm: document.getElementById('item-form'),
    itemFormToggle: document.querySelector('#item-form .form-toggle'),
    outfitForm: document.getElementById('outfit-form'),
    itemsGrid: document.getElementById('items-grid'),
    outfitsGrid: document.getElementById('outfits-grid'),
    outfitItems: document.getElementById('outfit-items'),
    ideaItems: document.getElementById('idea-items'),
    itemCount: document.getElementById('item-count'),
    outfitCount: document.getElementById('outfit-count'),
    clearSelection: document.getElementById('clear-selection'),
    toast: document.getElementById('toast'),
    tabs: Array.from(document.querySelectorAll('[data-view]')),
    panels: Array.from(document.querySelectorAll('[data-panel]'))
  };

  closet.elements.itemForm.addEventListener('submit', addItem);
  closet.elements.itemFormToggle.addEventListener('click', toggleItemForm);
  closet.elements.outfitForm.addEventListener('submit', addOutfit);
  closet.elements.clearSelection.addEventListener('click', clearSelectedItems);
  closet.elements.tabs.forEach((tab) => {
    tab.addEventListener('click', () => showView(tab.dataset.view));
  });

  for (const [key, label] of Object.entries(categoryLabels)) {
    closet.elements.itemForm.elements.category.add(new Option(label, key));
    categoryFilter.add(new Option(label, key));
  }
  categoryFilter.onchange = colorFilter.onchange = renderItems;
  const profiles = document.querySelectorAll('[data-owner]');
  function selectOwner(owner) {
    if (owner === closet.owner) return;
    closet.owner = owner;
    profiles.forEach(b => b.setAttribute('aria-pressed', b.dataset.owner === owner));
    if (!demo) {
      closet.selectedItemIds.clear();
      closet.positions.clear();
    }
    categoryFilter.value = colorFilter.value = '';
    refreshProfile();
  }
  profiles.forEach(button => {
    button.onclick = () => selectOwner(button.dataset.owner);
  });
  document.querySelector('#create-look').onclick = () => showView(closet.items.length ? 'ideas' : 'outfits');
  document.querySelector('#save-look').onclick = saveLook;
  if (demo) return openDemo();
  setupCutout(closet.elements.itemForm);
  showView('wardrobe');
  renderCloset();
  listenToItems();
  listenToOutfits();
}

function toggleItemForm() {
  const isCollapsed = closet.elements.itemForm.classList.toggle('is-collapsed');
  closet.elements.itemFormToggle.setAttribute('aria-expanded', String(!isCollapsed));
  closet.elements.itemFormToggle.querySelector('.toggle-icon').textContent = isCollapsed ? '+' : '−';
}

function showView(viewName) {
  closet.elements.tabs.forEach((tab) => {
    const isActive = tab.dataset.view === viewName;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-pressed', String(isActive));
  });

  closet.elements.panels.forEach((panel) => {
    panel.classList.toggle('hidden', panel.dataset.panel !== viewName);
  });
}

function listenToItems() {
  onValue(
    closet.refs.items,
    (snapshot) => {
      closet.records.items = snapshot.val() || {};
      refreshProfile();
    },
    (error) => {
      console.error('Closet items could not load:', error);
      showToast('Could not load wardrobe items. Check Firebase rules.');
    }
  );
}

function listenToOutfits() {
  onValue(
    closet.refs.outfits,
    (snapshot) => {
      closet.records.outfits = snapshot.val() || {};
      refreshProfile();
    },
    (error) => {
      console.error('Closet outfits could not load:', error);
      showToast('Could not load outfits. Check Firebase rules.');
    }
  );
}

// Legacy records belong to the first profile until explicitly reassigned.
function refreshProfile() {
  const owned = records => Object.fromEntries(Object.entries(records)
    .filter(([, record]) => record && (record.owner || 'yeray') === closet.owner));
  closet.items = normaliseItems(demo ? closet.records.items : owned(closet.records.items));
  closet.outfits = normaliseOutfits(owned(closet.records.outfits));
  for (const id of closet.selectedItemIds) {
    if (!closet.items.some(item => item.id === id)) closet.selectedItemIds.delete(id);
  }
  renderCloset();
}

function normaliseItems(value) {
  return Object.entries(value || {})
    .map(([id, item]) => ({
      id,
      name: cleanText(item.name, 70),
      category: categoryLabels[item.category] ? item.category : 'accessory',
      color: cleanText(item.color, 32),
      imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : '',
      storagePath: typeof item.storagePath === 'string' ? item.storagePath : '',
      createdAt: toNumber(item.createdAt)
    }))
    .filter((item) => item.name)
    .sort((a, b) => b.createdAt - a.createdAt || a.name.localeCompare(b.name));
}

function normaliseOutfits(value) {
  return Object.entries(value || {})
    .map(([id, outfit]) => ({
      id,
      name: cleanText(outfit.name, 70),
      date: typeof outfit.date === 'string' ? outfit.date : '',
      imageUrl: typeof outfit.imageUrl === 'string' ? outfit.imageUrl : '',
      storagePath: typeof outfit.storagePath === 'string' ? outfit.storagePath : '',
      itemIds: Object.keys(outfit.itemIds || {}),
      layout: outfit.layout,
      createdAt: toNumber(outfit.createdAt)
    }))
    .filter((outfit) => outfit.name)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

let preparedFile;
function setupCutout(form) {
  const panel = document.querySelector('#cutout');
  const original = panel.querySelector('input');
  const preview = panel.querySelector('img');
  const status = panel.querySelector('p');
  const retry = panel.querySelector('button');
  const submit = form.querySelector('[type=submit]');
  let generation = 0;
  let result;

  function display() {
    preparedFile = original.checked ? form.elements.photo.files[0] : result;
    submit.disabled = !preparedFile;
    URL.revokeObjectURL(preview.src);
    preview.removeAttribute('src');
    preview.hidden = !preparedFile;
    if (preparedFile) preview.src = URL.createObjectURL(preparedFile);
  }
  async function process() {
    const current = ++generation;
    result = null;
    original.checked = false;
    display();
    const file = form.elements.photo.files[0];
    panel.hidden = !file;
    if (!file) return;
    status.textContent = 'Removing background…';
    retry.hidden = true;
    try {
      const output = await cutout(file);
      if (current !== generation) return;
      result = output;
      status.textContent = '';
    } catch (error) {
      if (current !== generation) return;
      console.error(error);
      status.textContent = 'Cutout failed. Retry or choose the original.';
    }
    retry.hidden = false;
    display();
  }
  retry.onclick = process;
  original.onchange = display;
  form.elements.photo.onchange = process;
  form.onreset = () => {
    generation++;
    preparedFile = result = null;
    URL.revokeObjectURL(preview.src);
    preview.removeAttribute('src');
    panel.hidden = true;
  };
}

async function addItem(event) {
  event.preventDefault();
  if (!preparedFile || demo) return;

  const form = event.currentTarget;
  const itemRef = push(closet.refs.items);
  const owner = closet.owner;
  const item = {
    name: form.elements.name.value.trim().slice(0, 70),
    category: form.elements.category.value,
    color: form.elements.color.value.trim().slice(0, 32),
    owner,
    createdAt: serverTimestamp()
  };

  if (!item.name) return;

  setFormBusy(form, true);
  document.querySelectorAll('[data-owner]').forEach(button => button.disabled = true);
  try {
    const image = await uploadImage(preparedFile, `closet/items/${itemRef.key}`);
    if (!image) return;
    item.imageUrl = image.url;
    item.storagePath = image.storagePath;
    await set(itemRef, item);
    form.reset();
    collapseItemForm();
    showToast(`${item.name} saved.`);
  } catch (error) {
    console.error('Clothing item could not be saved:', error);
    showToast('Could not save that item.');
  } finally {
    document.querySelectorAll('[data-owner]').forEach(button => button.disabled = false);
    setFormBusy(form, false);
  }
}

function collapseItemForm() {
  closet.elements.itemForm.classList.add('is-collapsed');
  closet.elements.itemFormToggle.setAttribute('aria-expanded', 'false');
  closet.elements.itemFormToggle.querySelector('.toggle-icon').textContent = '+';
}

async function addOutfit(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const selectedItemIds = Array.from(form.querySelectorAll('[name="outfitItem"]:checked')).map((input) => input.value);
  const outfitRef = push(closet.refs.outfits);
  const owner = closet.owner;
  const image = await resolveImageSource(form, `closet/outfits/${outfitRef.key}`);
  if (!image) return;
  if (owner !== closet.owner) return deleteStoredImage(image.storagePath);

  const outfit = {
    name: createNextOutfitName(),
    date: getTodayKey(),
    owner,
    imageUrl: image.url,
    storagePath: image.storagePath,
    itemIds: selectedItemIds.reduce((ids, id) => ({ ...ids, [id]: true }), {}),
    createdAt: serverTimestamp()
  };

  if (!outfit.name) return;

  setFormBusy(form, true);
  try {
    await set(outfitRef, outfit);
    form.reset();
    showToast(`${outfit.name} saved.`);
  } catch (error) {
    console.error('Outfit could not be saved:', error);
    showToast('Could not save that outfit.');
  } finally {
    setFormBusy(form, false);
  }
}

async function resolveImageSource(form, folderPath) {
  const [file] = form.elements.photo.files;

  if (file) return uploadImage(file, folderPath);

  showToast('Add a photo first.');
  return null;
}

async function uploadImage(file, folderPath) {
  const safeName = file.name.replace(/[^a-z0-9._-]/gi, '-').toLowerCase();
  const path = `${folderPath}/${Date.now()}-${safeName}`;
  const fileRef = storageRef(storage, path);

  try {
    await uploadBytes(fileRef, file, { contentType: file.type || 'image/jpeg' });
    return { url: await getDownloadURL(fileRef), storagePath: path };
  } catch (error) {
    console.error('Closet image could not be uploaded:', error);
    showToast('Photo upload failed. Check Firebase Storage rules.');
    return null;
  }
}

function renderCloset() {
  renderWardrobe();
  renderItems();
  renderOutfits();
  renderOutfitItemPicker();
  renderIdeaItems();
  updateSaveButton();
}

const categoryFilter = document.querySelector('#category-filter');
const colorFilter = document.querySelector('#color-filter');

function renderItems() {
  const source = closet.items;
  const colors = [...new Set(source.map(item => item.color.toLowerCase()).filter(Boolean))].sort();
  const previous = colorFilter.value;
  colorFilter.replaceChildren(new Option('All colors', ''), ...colors.map(c => new Option(c, c)));
  if (colors.includes(previous)) colorFilter.value = previous;
  const items = source.filter(item =>
    (!categoryFilter.value || categoryFilter.value === item.category) &&
    (!colorFilter.value || colorFilter.value === item.color.toLowerCase()));
  closet.elements.itemCount.textContent = items.length + (items.length === 1 ? ' item' : ' items');
  const grid = closet.elements.itemsGrid;
  grid.replaceChildren();
  if (!items.length) grid.append(createEmptyState(source.length ? 'No pieces match these filters.' : 'No clothing yet.'));
  items.forEach((item) => {
    const card = createCard(item, {
    imageClass: 'card-image',
    meta: `${categoryLabels[item.category]} · ${item.color || 'No color'}`,
      actions: [
        createSmallButton('Use for ideas', () => {
          closet.selectedItemIds.add(item.id);
          showView('ideas');
          renderCloset();
        }),
        createSmallButton('Delete', () => deleteItem(item), 'danger')
      ]
    });

    if (closet.selectedItemIds.has(item.id)) card.classList.add('is-selected');
    closet.elements.itemsGrid.append(card);
  });
}

function renderOutfits() {
  closet.elements.outfitCount.textContent = `${closet.outfits.length} ${closet.outfits.length === 1 ? 'outfit' : 'outfits'}`;
  closet.elements.outfitsGrid.replaceChildren();

  if (!closet.outfits.length) {
    closet.elements.outfitsGrid.append(createEmptyState('Save outfit photos and assign the clothes you wore.'));
    return;
  }

  closet.outfits.forEach((outfit) => {
    closet.elements.outfitsGrid.append(createOutfitCard(outfit));
  });
}

function createOutfitCard(outfit, piecesOnly = false) {
  const itemNames = outfit.itemIds
    .map((id) => closet.items.find((item) => item.id === id)?.name)
    .filter(Boolean)
    .join(', ');

  const card = createCard(outfit, {
    imageClass: 'card-image outfit-image',
    meta: itemNames || 'Saved outfit',
    actions: [createSmallButton('Delete', () => deleteOutfit(outfit), 'danger')]
  });
  if (piecesOnly || !outfit.imageUrl) {
    const layout = document.createElement('div');
    layout.className = 'flatlay';
    const pieces = closet.items.filter(item => outfit.itemIds.includes(item.id));
    if (outfit.layout) drawLayout(layout, pieces, outfit.layout);
    else layout.append(...pieces.map(piecePhoto));
    card.firstChild.replaceWith(layout);
  }
  return card;
}

function piecePhoto(item) {
  if (demo && samples[item.id]) {
    const [, , , x, y, w, h] = samples[item.id];
    const frame = document.createElement('span');
    frame.className = 'sample-photo';
    const photo = document.createElement('span');
    photo.style.width = 100 * w / Math.max(w, h) + '%';
    photo.style.height = 100 * h / Math.max(w, h) + '%';
    photo.style.backgroundSize = 217200 / w + '% ' + 72400 / h + '%';
    photo.style.backgroundPosition = 100 * x / (2172 - w) + '% ' + 100 * y / (724 - h) + '%';
    frame.append(photo);
    frame.setAttribute('role', 'img');
    frame.setAttribute('aria-label', item.name);
    return frame;
  }
  const image = new Image();
  image.src = item.imageUrl || createPlaceholderImage(item.category);
  image.alt = item.name;
  return image;
}

function renderWardrobe() {
  const grid = document.querySelector('#looks');
  grid.replaceChildren();
  const looks = closet.outfits.filter(look => closet.items.some(item => look.itemIds.includes(item.id)));
  document.querySelector('#look-count').textContent = looks.length ? String(looks.length) : 'Preview';
  for (const look of looks) grid.append(createOutfitCard(look, true));
  if (looks.length) return;
  ['Leather & denim', 'Soft neutrals', 'Coastal stripes'].forEach((name, i) => {
    const card = createCard({ name }, { meta: 'Look 0' + (i + 1) });
    const preview = document.createElement('div');
    preview.className = 'editorial';
    preview.style.backgroundPosition = ['left', 'center', 'right'][i];
    card.firstChild.replaceWith(preview);
    grid.append(card);
  });
}

async function saveLook() {
  if (closet.saving || !closet.selectedItemIds.size) return;
  const owner = closet.owner;
  closet.saving = true;
  document.querySelector('#save-look').disabled = true;
  try {
    const look = {
      owner, name: createNextOutfitName(), date: getTodayKey(),
      itemIds: Object.fromEntries([...closet.selectedItemIds].map(id => [id, true])),
      layout: Object.fromEntries([...closet.positions].map(([id, box]) => [id, { ...box }])),
      createdAt: demo ? Date.now() : serverTimestamp()
    };
    if (demo) {
      const records = { ...closet.records.outfits, [crypto.randomUUID()]: look };
      localStorage.setItem(demoKey, JSON.stringify(records));
      closet.records.outfits = records;
      refreshProfile();
    } else {
      await set(push(closet.refs.outfits), look);
    }
    if (owner === closet.owner) {
      clearSelectedItems();
      showView('wardrobe');
    }
  } catch {
    showToast('Could not save outfit.');
  } finally {
    closet.saving = false;
    updateSaveButton();
  }
}

function renderOutfitItemPicker() {
  const checked = new Set([...closet.elements.outfitItems.querySelectorAll(':checked')].map(input => input.value));
  closet.elements.outfitItems.replaceChildren();

  if (!closet.items.length) {
    closet.elements.outfitItems.append(createEmptyState('Add clothes first, then assign them to outfits.'));
    return;
  }

  closet.items.forEach((item) => {
    const label = document.createElement('label');
    label.className = 'picker-option';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.name = 'outfitItem';
    checkbox.value = item.id;
    checkbox.checked = checked.has(item.id);

    const text = document.createElement('span');
    text.textContent = item.name;

    label.append(checkbox, text);
    closet.elements.outfitItems.append(label);
  });
}

// All coordinates are fractions of the square, independent of device pixels.
const clamp = (n, low, high) => Math.max(low, Math.min(n, high));

function placePiece(node, box) {
  node.style.left = box.x * 100 + '%';
  node.style.top = box.y * 100 + '%';
  node.style.width = box.size * 100 + '%';
  node.style.zIndex = box.z;
}

function drawLayout(canvas, pieces, saved) {
  canvas.classList.add('arranged');
  canvas.replaceChildren();
  const positions = closet.positions;
  if (!saved) {
    for (const id of positions.keys()) {
      if (!closet.selectedItemIds.has(id)) positions.delete(id);
    }
  }
  const cols = Math.max(2, Math.ceil(Math.sqrt(pieces.length)));
  pieces.forEach((item, index) => {
    let box = saved ? saved[item.id] : positions.get(item.id);
    if (!box) {
      box = {
        x: (index % cols + .05) / cols, y: (Math.floor(index / cols) + .05) / cols,
        size: .9 / cols, z: index + 1
      };
      if (!saved) positions.set(item.id, box);
    }
    const node = document.createElement('div');
    node.className = 'look-piece';
    node.append(piecePhoto(item));
    placePiece(node, box);
    canvas.append(node);
    if (!saved) {
      enableGestures(canvas, node, box, item.name);
      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'remove-piece';
      removeButton.title = 'Remove ' + item.name + ' from outfit';
      removeButton.setAttribute('aria-label', removeButton.title);
      removeButton.textContent = '\u00d7';
      removeButton.onpointerdown = event => event.stopPropagation();
      removeButton.onclick = () => toggleSelectedItem(item.id);
      node.append(removeButton);
    }
  });
}

function enableGestures(canvas, node, box, name) {
  const handle = document.createElement('span');
  handle.className = 'resize-piece';
  handle.title = 'Resize ' + name;
  node.append(handle);
  const pointers = new Map();
  let start, resizing;
  function gesture() {
    const [a, b = a] = pointers.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }
  // Rebase when fingers change so lifting one finger never moves the piece.
  function rebase() {
    start = { ...gesture(), box: { ...box }, width: canvas.clientWidth };
  }
  node.onpointerdown = event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    node.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
    resizing = event.target === handle && pointers.size === 1;
    canvas.querySelector('.active-piece')?.classList.remove('active-piece');
    node.classList.add('active-piece');
    box.z = 1 + Math.max(...Array.from(closet.positions.values(), p => p.z));
    placePiece(node, box);
    rebase();
  };
  node.onpointermove = event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, event);
    const now = gesture();
    const dx = (now.x - start.x) / start.width;
    const dy = (now.y - start.y) / start.width;
    const old = start.box;
    if (resizing) {
      const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      box.size = clamp(old.size + delta, .15, 1 - Math.max(old.x, old.y));
    } else {
      if (pointers.size === 2) {
        box.size = clamp(old.size * now.distance / Math.max(1, start.distance), .15, 1);
      }
      const offset = (old.size - box.size) / 2;
      box.x = clamp(old.x + dx + offset, 0, 1 - box.size);
      box.y = clamp(old.y + dy + offset, 0, 1 - box.size);
    }
    placePiece(node, box);
  };
  node.onlostpointercapture = event => {
    pointers.delete(event.pointerId);
    resizing = false;
    if (pointers.size) rebase();
  };
}

function renderIdeaItems() {
  closet.elements.ideaItems.replaceChildren();
  const preview = document.querySelector('#composition');
  const pieces = closet.items.filter(item => closet.selectedItemIds.has(item.id));
  drawLayout(preview, pieces);
  preview.hidden = !pieces.length;

  if (!closet.items.length) {
    closet.elements.ideaItems.append(createSmallButton('+ Add clothing', () => {
      showView('outfits');
      if (closet.elements.itemForm.classList.contains('is-collapsed')) toggleItemForm();
    }));
    return;
  }

  closet.items.forEach((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `idea-item${closet.selectedItemIds.has(item.id) ? ' is-selected' : ''}`;
    button.setAttribute('aria-pressed', closet.selectedItemIds.has(item.id));
    button.textContent = `${item.name} · ${categoryLabels[item.category]}`;
    button.prepend(piecePhoto(item));
    button.addEventListener('click', () => toggleSelectedItem(item.id));
    closet.elements.ideaItems.append(button);
  });
}

function updateSaveButton() {
  document.querySelector('#save-look').disabled = !closet.selectedItemIds.size || Boolean(closet.saving);
}

function createCard(record, options) {
  const card = document.createElement('article');
  card.className = 'closet-card';

  const image = demo && record.category ? piecePhoto(record) : document.createElement('img');
  image.classList.add(...(options.imageClass || 'card-image').split(' '));
  image.src = record.imageUrl || createPlaceholderImage(record.category);
  image.alt = record.name;
  image.loading = 'lazy';

  const body = document.createElement('div');
  body.className = 'card-body';

  const title = document.createElement('h3');
  title.textContent = record.name;

  const meta = document.createElement('p');
  meta.className = 'card-meta';
  meta.textContent = options.meta;

  body.append(title, meta);

  if (options.notes) {
    const notes = document.createElement('p');
    notes.className = 'card-notes';
    notes.textContent = options.notes;
    body.append(notes);
  }

  if (options.actions?.length) {
    const actions = document.createElement('div');
    actions.className = 'card-actions';
    actions.append(...options.actions);
    body.append(actions);
  }

  card.append(image, body);
  return card;
}

function createSmallButton(label, onClick, variant = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `small-button ${variant}`.trim();
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

function createEmptyState(message) {
  const empty = document.createElement('p');
  empty.className = 'empty-state';
  empty.textContent = message;
  return empty;
}

function toggleSelectedItem(itemId) {
  if (closet.selectedItemIds.has(itemId)) {
    closet.selectedItemIds.delete(itemId);
  } else {
    closet.selectedItemIds.add(itemId);
  }

  renderCloset();
}

function clearSelectedItems() {
  closet.selectedItemIds.clear();
  renderCloset();
}

async function deleteItem(item) {
  if (!window.confirm(`Delete "${item.name}" from your closet?`)) return;

  const updates = {};
  closet.outfits.forEach((outfit) => {
    if (outfit.itemIds.includes(item.id)) updates[`closet/outfits/${outfit.id}/itemIds/${item.id}`] = null;
  });

  try {
    await remove(databaseRef(database, `closet/items/${item.id}`));
    if (Object.keys(updates).length) await update(databaseRef(database), updates);
    await deleteStoredImage(item.storagePath);
    closet.selectedItemIds.delete(item.id);
    showToast(`${item.name} deleted.`);
  } catch (error) {
    console.error('Clothing item could not be deleted:', error);
    showToast('Could not delete that item.');
  }
}

async function deleteOutfit(outfit) {
  if (!window.confirm(`Delete "${outfit.name}"?`)) return;
  if (demo) {
    delete closet.records.outfits[outfit.id];
    localStorage.setItem(demoKey, JSON.stringify(closet.records.outfits));
    refreshProfile();
    return;
  }

  try {
    await remove(databaseRef(database, `closet/outfits/${outfit.id}`));
    await deleteStoredImage(outfit.storagePath);
    showToast(`${outfit.name} deleted.`);
  } catch (error) {
    console.error('Outfit could not be deleted:', error);
    showToast('Could not delete that outfit.');
  }
}

async function deleteStoredImage(path) {
  if (!path) return;

  try {
    await deleteObject(storageRef(storage, path));
  } catch (error) {
    console.warn('Stored image could not be deleted:', error);
  }
}

function setFormBusy(form, isBusy) {
  form.querySelectorAll('button, input, select, textarea').forEach((control) => {
    control.disabled = isBusy;
  });
}

function createNextOutfitName() {
  return `Outfit ${closet.outfits.length + 1}`;
}

function cleanText(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function getTodayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createPlaceholderImage(label = 'closet') {
  const title = categoryLabels[label] || 'Closet';
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="480" height="600" viewBox="0 0 480 600">
      <rect width="480" height="600" fill="#eee8dc"/>
      <rect x="70" y="80" width="340" height="440" rx="18" fill="#fffdfa"/>
      <text x="240" y="300" text-anchor="middle" font-family="Arial" font-size="34" fill="#5f7568">${title}</text>
    </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function showToast(message) {
  window.clearTimeout(closet.toastTimer);
  closet.elements.toast.textContent = message;
  closet.elements.toast.classList.add('is-visible');
  closet.toastTimer = window.setTimeout(() => closet.elements.toast.classList.remove('is-visible'), 2600);
}
