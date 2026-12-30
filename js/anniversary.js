const countdownTimer = document.getElementById('countdown-timer');
let interval;

// Stop updating the clock while this tab is in the background.
function resumeCountdown() {
  clearInterval(interval);
  if (document.hidden) return;
  updateCountdownTimer();
  interval = setInterval(updateCountdownTimer, 1000);
}

document.addEventListener('visibilitychange', resumeCountdown);
resumeCountdown();

function updateCountdownTimer() {
  const now = new Date();
  const millisecondsLeft = getNextAnniversaryDate(now) - now;

  if (isAnniversaryDay(now)) {
    countdownTimer.textContent = 'Happy Anniversary! 🎉';
    return;
  }

  const dayMs = 1000 * 60 * 60 * 24;
  const hourMs = 1000 * 60 * 60;
  const minuteMs = 1000 * 60;
  const days = Math.floor(millisecondsLeft / dayMs);
  const hours = Math.floor((millisecondsLeft % dayMs) / hourMs);
  const minutes = Math.floor((millisecondsLeft % hourMs) / minuteMs);
  const seconds = Math.floor((millisecondsLeft % minuteMs) / 1000);

  countdownTimer.textContent =
    `${days} ${pluralise('day', days)}, ` +
    `${hours} ${pluralise('hour', hours)}, ` +
    `${minutes} ${pluralise('minute', minutes)}, ` +
    `${seconds} ${pluralise('second', seconds)} left.`;
}

/**
 * Returns the coming 19 November, so the countdown renews automatically
 * every year instead of remaining on an expired date.
 */
function getNextAnniversaryDate(now = new Date()) {
  const anniversary = new Date(now.getFullYear(), 10, 19, 0, 0, 0, 0);
  if (now > anniversary && !isAnniversaryDay(now)) {
    anniversary.setFullYear(anniversary.getFullYear() + 1);
  }
  return anniversary;
}

function isAnniversaryDay(date) {
  return date.getMonth() === 10 && date.getDate() === 19;
}

function pluralise(word, number) {
  return number === 1 ? word : `${word}s`;
}
