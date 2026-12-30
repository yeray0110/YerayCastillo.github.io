import verses from './passages.js';
import { getLocalDateKey } from './date.js';

const box = document.getElementById('versicle-box');
let timer;

function refreshVerse() {
  clearTimeout(timer);
  if (document.hidden) return;
  const now = new Date();
  renderVersicle(getDailyRandomVerse(verses, now));
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  timer = setTimeout(refreshVerse, midnight - now);
}

document.addEventListener('visibilitychange', refreshVerse);
refreshVerse();

/**
 * The date hash makes the verse feel random while staying the same all day.
 */
function getDailyRandomVerse(verses, date = new Date()) {
  return verses[hashStringToIndex(getLocalDateKey(date), verses.length)];
}

function hashStringToIndex(value, max) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash % max;
}

function renderVersicle(verse) {
  box.replaceChildren();

  const title = document.createElement('h3');
  const content = document.createElement('p');

  title.textContent = verse.reference;
  content.textContent = verse.content;
  box.append(title, content);
}
