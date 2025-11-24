const APPS_SCRIPT_URL = ''; // TODO: replace with deployed Google Apps Script Web App URL

const spotConfigs = {
  'can-i-kick-it': {
    title: 'Can I Kick It?',
    folder: '.',
    shots: [
      'Shot 1.gif',
      'Shot 2.png',
      'Shot 3.gif',
      'Shot 4.png',
      'Shot 5.png',
      'Shot 6.gif',
      'Shot 7.png',
      'Shot 8.gif',
      'Shot 9.gif',
      'Shot 10.gif',
      'Shot 11.gif',
      'Shot 12.gif',
      'Shot 13.gif',
    ],
  },
  call: {
    title: 'The Call',
    folder: '../Call',
    shots: [
      'Shot 1 .gif',
      'Shot 2.png',
      'shot 3.gif',
      'Shot 4.png',
      'Shot 5.png',
      'Shot 6.gif',
      'Shot 7.png',
      'Shot 8 .gif',
      'Shot 9 .gif',
      'Shot 10 .png',
      'Shot 11 .png',
    ],
  },
};

const fallbackRoster = {
  players: [],
  celebs: [],
};

document.addEventListener('DOMContentLoaded', () => {
  initStarfield();
  bootstrapExperience();
});

function initStarfield() {
  const canvas = document.getElementById('starfield');
  const ctx = canvas.getContext('2d');
  const starCount = 220;
  let stars = [];
  let frameId;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    stars = Array.from({ length: starCount }).map(() => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      radius: Math.random() * 1.2 + 0.3,
      twinkleOffset: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.02 + 0.005,
    }));
  }

  function render(time = 0) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const star of stars) {
      const twinkle = 0.4 + 0.6 * Math.sin(time * star.speed + star.twinkleOffset) ** 2;
      ctx.beginPath();
      ctx.fillStyle = `rgba(255, 255, 255, ${twinkle})`;
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    frameId = requestAnimationFrame(render);
  }

  window.addEventListener('resize', () => {
    cancelAnimationFrame(frameId);
    resize();
    render();
  });

  resize();
  render();
}

async function bootstrapExperience() {
  const statusText = document.getElementById('status-text');
  statusText.textContent = 'Calibrating constellations…';

  const roster = await loadRosterData().catch((error) => {
    console.warn('[Roster] Falling back to placeholder data.', error);
    return fallbackRoster;
  });

  statusText.textContent = 'Aligning mission files…';
  await delay(800);

  renderRoster(roster);
  await revealLaunchMessage();
  swapStage('loading-stage', 'launch-stage');
  focusLaunchBallSoon();
}

async function loadRosterData() {
  if (!APPS_SCRIPT_URL) {
    throw new Error('Apps Script URL missing.');
  }

  const response = await fetch(APPS_SCRIPT_URL, { mode: 'cors' });
  if (!response.ok) {
    throw new Error(`Fetch error: ${response.status}`);
  }

  const payload = await response.json();
  return {
    players: Array.isArray(payload.players) ? payload.players : [],
    celebs: Array.isArray(payload.celebs) ? payload.celebs : [],
  };
}

async function revealLaunchMessage() {
  const launchMessage = document.getElementById('launch-message');
  const message = 'Ready to Play?';
  launchMessage.textContent = '';

  for (const char of message) {
    launchMessage.textContent += char;
    await delay(char === '?' ? 180 : 90);
  }
}

function swapStage(hideId, showId) {
  const hideEl = document.getElementById(hideId);
  const showEl = document.getElementById(showId);
  if (!hideEl || !showEl) return;
  hideEl.hidden = true;
  showEl.hidden = false;
}

function focusLaunchBallSoon() {
  const launchButton = document.getElementById('launch-ball');
  setTimeout(() => launchButton.focus({ preventScroll: true }), 250);
  launchButton.addEventListener('click', enterExperience, { once: true });
}

function enterExperience() {
  swapStage('launch-stage', 'experience');
  bindExperienceEvents();
  const rosterBall = document.getElementById('roster-ball');
  rosterBall.classList.add('docked-bottom');
}

function bindExperienceEvents() {
  document.querySelectorAll('.spot-card').forEach((card) => {
    card.addEventListener('click', () => selectSpot(card.dataset.spot));
    card.addEventListener('keyup', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectSpot(card.dataset.spot);
      }
    });
  });

  const rosterBall = document.getElementById('roster-ball');
  rosterBall.addEventListener('click', toggleRosterOverlay);

  document.getElementById('close-roster').addEventListener('click', hideRosterOverlay);

  document.getElementById('players-tab').addEventListener('click', () => setRosterTab('players'));
  document.getElementById('celebs-tab').addEventListener('click', () => setRosterTab('celebs'));
}

function selectSpot(spotKey) {
  const config = spotConfigs[spotKey];
  if (!config) return;

  document.querySelectorAll('.spot-card').forEach((card) => {
    const isActive = card.dataset.spot === spotKey;
    card.setAttribute('aria-pressed', String(isActive));
  });

  const titleEl = document.getElementById('experience-title');
  titleEl.textContent = config.title;

  const viewer = document.getElementById('shot-viewer');
  viewer.innerHTML = '';

  const shotList = document.createElement('ol');
  shotList.id = 'shot-list';

  config.shots.forEach((filename, index) => {
    const template = document.getElementById('shot-item-template').content.cloneNode(true);
    const li = template.querySelector('.shot-item');
    const title = template.querySelector('.shot-title');
    const img = template.querySelector('.shot-image');
    const dropzone = template.querySelector('.assignment-dropzone');

    const shotNumber = index + 1;
    title.textContent = `Shot ${String(shotNumber).padStart(2, '0')}`;
    const basePath = config.folder === '.' ? '' : config.folder;
    img.src = basePath ? `${basePath}/${filename}` : filename;
    img.alt = `${config.title} shot ${shotNumber}`;

    dropzone.dataset.spot = spotKey;
    dropzone.dataset.shot = String(shotNumber);
    dropzone.addEventListener('dragover', handleDragOver);
    dropzone.addEventListener('dragleave', handleDragLeave);
    dropzone.addEventListener('drop', handleDrop);

    li.dataset.spot = spotKey;
    li.dataset.shot = String(shotNumber);

    shotList.appendChild(template);
  });

  viewer.appendChild(shotList);
}

function renderRoster({ players, celebs }) {
  const playersContainer = document.getElementById('players-roster');
  const celebsContainer = document.getElementById('celebs-roster');
  playersContainer.innerHTML = '';
  celebsContainer.innerHTML = '';

  const template = document.getElementById('roster-card-template');

  if (!players.length) {
    playersContainer.innerHTML = '<li class="empty-roster">No players available</li>';
  } else {
    players.forEach((player) => {
      const clone = template.content.cloneNode(true);
      const card = clone.querySelector('.roster-card');
      const img = clone.querySelector('img');
      const nameEl = clone.querySelector('.roster-name');
      const metaEl = clone.querySelector('.roster-meta');

      img.src = player.image || '';
      img.alt = `${player.player || player.name || 'Player'} portrait`;
      nameEl.textContent = player.player || player.name || 'Unnamed';
      metaEl.textContent = [player.team, player.country].filter(Boolean).join(' • ');

      card.dataset.type = 'player';
      card.dataset.name = player.player || player.name || '';
      card.dataset.team = player.team || '';
      card.dataset.country = player.country || '';
      card.dataset.image = player.image || '';

      attachDragHandlers(card);
      playersContainer.appendChild(clone);
    });
  }

  if (!celebs.length) {
    celebsContainer.innerHTML = '<li class="empty-roster">No celebs available</li>';
  } else {
    celebs.forEach((celeb) => {
      const clone = template.content.cloneNode(true);
      const card = clone.querySelector('.roster-card');
      const img = clone.querySelector('img');
      const nameEl = clone.querySelector('.roster-name');
      const metaEl = clone.querySelector('.roster-meta');

      img.src = celeb.image || '';
      img.alt = `${celeb.name || 'Celeb'} portrait`;
      nameEl.textContent = celeb.name || 'Unnamed';
      metaEl.textContent = 'Celeb';

      card.dataset.type = 'celeb';
      card.dataset.name = celeb.name || '';
      card.dataset.team = '';
      card.dataset.country = '';
      card.dataset.image = celeb.image || '';

      attachDragHandlers(card);
      celebsContainer.appendChild(clone);
    });
  }
}

function attachDragHandlers(card) {
  card.addEventListener('dragstart', (event) => {
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData(
      'application/json',
      JSON.stringify({
        type: card.dataset.type,
        name: card.dataset.name,
        team: card.dataset.team,
        country: card.dataset.country,
        image: card.dataset.image,
      })
    );
    card.classList.add('dragging');
  });

  card.addEventListener('dragend', () => {
    card.classList.remove('dragging');
  });
}

function handleDragOver(event) {
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
  event.currentTarget.closest('.shot-item').classList.add('drag-over');
}

function handleDragLeave(event) {
  event.currentTarget.closest('.shot-item').classList.remove('drag-over');
}

function handleDrop(event) {
  event.preventDefault();
  const dropzone = event.currentTarget;
  const shotItem = dropzone.closest('.shot-item');
  shotItem.classList.remove('drag-over');

  let data;
  try {
    data = JSON.parse(event.dataTransfer.getData('application/json'));
  } catch (error) {
    console.warn('Invalid drag payload', error);
    return;
  }

  const chip = createAssignmentChip(data);
  dropzone.appendChild(chip);
}

function createAssignmentChip({ name, team, country, image }) {
  const chip = document.createElement('div');
  chip.className = 'assignment-chip';

  if (image) {
    const avatar = document.createElement('img');
    avatar.src = image;
    avatar.alt = `${name || 'Talent'} headshot`;
    chip.appendChild(avatar);
  }

  const label = document.createElement('span');
  label.textContent = name || 'Unnamed';
  chip.appendChild(label);

  if (team || country) {
    const meta = document.createElement('span');
    meta.className = 'chip-meta';
    meta.textContent = [team, country].filter(Boolean).join(' • ');
    chip.appendChild(meta);
  }

  const removeButton = document.createElement('button');
  removeButton.type = 'button';
  removeButton.className = 'chip-remove';
  removeButton.setAttribute('aria-label', `Remove ${name || 'talent'} from shot`);
  removeButton.textContent = '✕';
  removeButton.addEventListener('click', () => chip.remove());
  chip.appendChild(removeButton);

  return chip;
}

function toggleRosterOverlay() {
  const roster = document.getElementById('roster-overlay');
  const rosterBall = document.getElementById('roster-ball');
  const willShow = !roster.classList.contains('visible');

  roster.classList.toggle('visible', willShow);
  roster.hidden = !willShow;
  roster.setAttribute('aria-hidden', String(!willShow));
  rosterBall.setAttribute('aria-expanded', String(willShow));

  if (willShow) {
    rosterBall.classList.remove('docked-bottom');
    rosterBall.classList.add('docked-top');
    roster.querySelector('.roster-tab.active')?.focus({ preventScroll: true });
  } else {
    rosterBall.classList.remove('docked-top');
    rosterBall.classList.add('docked-bottom');
    rosterBall.focus({ preventScroll: true });
  }
}

function hideRosterOverlay() {
  const roster = document.getElementById('roster-overlay');
  if (!roster.classList.contains('visible')) return;
  toggleRosterOverlay();
}

function setRosterTab(key) {
  const isPlayers = key === 'players';
  const playersTab = document.getElementById('players-tab');
  const celebsTab = document.getElementById('celebs-tab');
  const playersPanel = document.getElementById('players-panel');
  const celebsPanel = document.getElementById('celebs-panel');

  playersTab.classList.toggle('active', isPlayers);
  playersTab.setAttribute('aria-selected', String(isPlayers));
  celebsTab.classList.toggle('active', !isPlayers);
  celebsTab.setAttribute('aria-selected', String(!isPlayers));

  playersPanel.classList.toggle('active', isPlayers);
  playersPanel.toggleAttribute('hidden', !isPlayers);
  celebsPanel.classList.toggle('active', !isPlayers);
  celebsPanel.toggleAttribute('hidden', isPlayers);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

