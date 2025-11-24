const spotConfigs = {
  'can-i-kick-it': {
    title: 'Can I Kick It?',
    folder: 'Can I Kick It',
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
    folder: 'Call',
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

let activeSpotKey = null;
let activeShotIndex = 0;
let lastActivatedCard = null;

let modal;
let modalImage;
let modalCaption;
let modalClose;
let modalNavButtons;
let spotStage;
let introBall;

document.addEventListener('DOMContentLoaded', () => {
  initStarfield();
  cacheElements();
  bootstrapExperience().catch((error) => {
    console.error('Initialization error', error);
  });
});

function cacheElements() {
  modal = document.getElementById('shot-modal');
  modalImage = modal?.querySelector('.modal-image');
  modalCaption = modal?.querySelector('.modal-caption');
  modalClose = document.getElementById('close-modal');
  modalNavButtons = modal?.querySelectorAll('.modal-nav');
  spotStage = document.getElementById('spot-stage');
  introBall = document.getElementById('intro-ball');

  modalClose?.addEventListener('click', closeShotModal);
  modal?.addEventListener('click', (event) => {
    if (event.target === modal) {
      closeShotModal();
    }
  });

  modalNavButtons?.forEach((button) => {
    button.addEventListener('click', () => {
      const direction = button.dataset.direction === 'prev' ? -1 : 1;
      changeShot(direction);
    });
  });

  window.addEventListener('keydown', (event) => {
    if (modal?.hidden) return;
    if (event.key === 'Escape') {
      closeShotModal();
    } else if (event.key === 'ArrowLeft') {
      changeShot(-1);
    } else if (event.key === 'ArrowRight') {
      changeShot(1);
    }
  });
}

function initStarfield() {
  const canvas = document.getElementById('starfield');
  const ctx = canvas.getContext('2d');
  const starCount = 320;
  let stars = [];
  let frameId;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    stars = Array.from({ length: starCount }).map(() => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      radius: Math.random() * 1.6 + 0.2,
      twinkleOffset: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.03 + 0.01,
    }));
  }

  function render(time = 0) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const star of stars) {
      const twinkle = 0.35 + 0.65 * Math.sin(time * star.speed + star.twinkleOffset) ** 2;
      const radius = star.radius * (0.85 + twinkle * 0.35);

      ctx.save();
      ctx.beginPath();
      ctx.fillStyle = `rgba(255, 255, 255, ${twinkle})`;
      ctx.shadowBlur = 8;
      ctx.shadowColor = `rgba(255, 255, 255, ${twinkle})`;
      ctx.arc(star.x, star.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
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
  await delay(1600);
  armIntroBall();
}

function swapStage(hideId, showId) {
  const hideEl = document.getElementById(hideId);
  const showEl = document.getElementById(showId);
  if (!hideEl || !showEl) return;
  hideEl.hidden = true;
  showEl.hidden = false;
}

function armIntroBall() {
  if (!introBall) return;
  introBall.classList.add('ready');
  
  // Ensure click handler is attached
  introBall.addEventListener('click', handleIntroBall, { once: true });
  
  // Also allow keyboard activation
  introBall.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleIntroBall();
    }
  }, { once: true });
  
  setTimeout(() => introBall.focus({ preventScroll: true }), 200);
}

function handleIntroBall(event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  enterExperience();
}

function enterExperience() {
  if (introBall) {
    introBall.classList.add('fade-out');
    introBall.classList.remove('ready');
  }
  setTimeout(() => {
    const experienceSection = document.getElementById('experience');
    if (experienceSection) {
      experienceSection.hidden = false;
      document.getElementById('loading-stage').hidden = true;
      // Force reflow to trigger animations
      void experienceSection.offsetWidth;
      experienceSection.classList.add('visible');
      bindSpotCards();
    }
  }, 400);
}

function bindSpotCards() {
  document.querySelectorAll('.spot-card').forEach((card) => {
    card.addEventListener('click', () => selectSpot(card.dataset.spot));
    card.addEventListener('keyup', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectSpot(card.dataset.spot);
      }
    });
  });
}

function selectSpot(spotKey) {
  const config = spotConfigs[spotKey];
  if (!config) return;

  document.querySelectorAll('.spot-card').forEach((card) => {
    const isActive = card.dataset.spot === spotKey;
    card.setAttribute('aria-pressed', String(isActive));
    if (isActive) {
      lastActivatedCard = card;
    }
  });

  activeSpotKey = spotKey;
  activeShotIndex = 0;
  openShotModal();
}

function openShotModal() {
  if (!modal || !spotStage || !activeSpotKey) return;
  const config = spotConfigs[activeSpotKey];
  if (!config) return;

  spotStage.hidden = true;
  modal.hidden = false;
  modal.setAttribute('aria-hidden', 'false');
  updateModalContent(config, activeShotIndex);
  modalClose?.focus({ preventScroll: true });
}

function closeShotModal() {
  if (!modal || !spotStage) return;
  modal.hidden = true;
  modal.setAttribute('aria-hidden', 'true');
  spotStage.hidden = false;
  if (lastActivatedCard) {
    lastActivatedCard.focus({ preventScroll: true });
  }
}

function changeShot(direction) {
  const config = spotConfigs[activeSpotKey];
  if (!config) return;

  const total = config.shots.length;
  activeShotIndex = (activeShotIndex + direction + total) % total;
  updateModalContent(config, activeShotIndex);
}

function updateModalContent(config, index) {
  if (!modalImage || !modalCaption) return;

  const filename = config.shots[index];
  const shotNumber = index + 1;
  const formattedNumber = String(shotNumber).padStart(2, '0');

  modalImage.src = `${config.folder}/${filename}`;
  modalImage.alt = `${config.title} shot ${shotNumber}`;
  modalCaption.textContent = `${config.title} — Shot ${formattedNumber}`;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}


