'use strict';

const one = (selector, parent = document) => parent.querySelector(selector);
const many = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = one('dialog');
const library = one('#library');
const cards = many('.project');
const studies = many('.study');
const nav = one('#nav');
const menu = one('.menu');
const frame = one('.frame');
const render = one('.render');

function select(button) {
  for (const peer of many('button', button.parentElement)) {
    peer.setAttribute('aria-pressed', String(peer === button));
  }
}

function showNav(show) {
  nav.classList.toggle('show', show);
  menu.setAttribute('aria-expanded', String(show));
  one('use', menu).setAttribute('href', show ? '#i-close' : '#i-menu');
}
menu.onclick = () => showNav(!nav.classList.contains('show'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) showNav(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('show')) {
    showNav(false);
    menu.focus();
  }
});

// All three frame parts use the same orthographic camera as the two finished renders.
let frameTimer;
for (const button of many('.switch button')) {
  button.onclick = () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    select(button);
    const assembled = button.dataset.state === 'assembled';
    clearTimeout(frameTimer);
    const ready = many('.pieces img').every(img => img.complete && img.naturalWidth);
    const animate = !reduced.matches && ready;
    frame.classList.toggle('moving', animate);
    frame.classList.toggle('assembled', assembled);
    render.alt = (assembled ? 'Assembled' : 'Exploded') + ' view of the KEVIN external frame with orange end caps';
    render.src = 'assets/frame-' + button.dataset.state + '.webp';
    one('.team-frame .full').href = render.src;
    frame.parentElement.dataset.cad = assembled ? 'frame-front' : 'frame-exploded';
    frameTimer = setTimeout(() => frame.classList.remove('moving'), animate ? 705 : 0);
  };
}

// Suspend media outside the viewport without losing a visitor’s pause choice.
const loops = new Map();
// The cover shares the same visibility and reduced-motion rules as the videos.
const aircraft = one('.airview');
const views = many('.view-toggle button');
const renders = many('img', aircraft);
const playback = one('.view-playback');
const viewDuration = 5000;
let viewTimer;
let currentView = 0;

function showView(index) {
  currentView = index;
  select(views[index]);
  for (const image of renders) {
    image.setAttribute('aria-hidden', String(image.id !== views[index].getAttribute('aria-controls')));
  }
  slideshow.update();
}

const slideshow = {
  visible: false,
  paused: reduced.matches,
  update() {
    clearTimeout(viewTimer);
    const label = this.paused ? 'Play aircraft slideshow' : 'Pause aircraft slideshow';
    playback.title = label;
    playback.setAttribute('aria-label', label);
    one('use', playback).setAttribute('href', this.paused ? '#i-play' : '#i-pause');
    if (!this.visible || this.paused || document.hidden || dialog.open) return;
    if (!renders.every(image => image.complete && image.naturalWidth)) return;
    viewTimer = setTimeout(() => showView((currentView + 1) % views.length), viewDuration);
  }
};
for (const image of renders) image.addEventListener('load', () => slideshow.update());
views.forEach((button, index) => {
  button.onclick = () => showView(index);
});
playback.onclick = () => {
  slideshow.paused = !slideshow.paused;
  slideshow.update();
};
slideshow.update();
loops.set(aircraft, slideshow);

for (const button of many('.motion-btn')) {
  const media = one('video,[data-cycle]', button.parentElement);
  const movie = media.tagName === 'VIDEO';
  const poster = media.getAttribute('src');
  if (movie) {
    media.autoplay = false;
    media.controls = false;
    media.muted = true;
    media.pause();
  }
  const loop = { visible: false, paused: reduced.matches };
  loop.update = () => {
    const running = loop.visible && !loop.paused && !document.hidden && !dialog.open;
    one('use', button).setAttribute('href', loop.paused ? '#i-play' : '#i-pause');
    button.setAttribute('aria-label', (loop.paused ? 'Play ' : 'Pause ') + button.dataset.motion);
    if (movie) {
      if (!running) media.pause();
      else if (media.paused) media.play().catch(error => {
        if (error.name !== 'AbortError') {
          loop.paused = true;
          loop.update();
        }
      });
    } else {
      const url = running ? media.dataset.cycle : poster;
      if (media.getAttribute('src') !== url) media.src = url;
    }
  };
  button.onclick = () => {
    loop.paused = !loop.paused;
    loop.update();
  };
  loop.update();
  loops.set(media, loop);
}
const observer = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    const loop = loops.get(target);
    loop.visible = isIntersecting;
    loop.update();
  }
});
for (const media of loops.keys()) observer.observe(media);
function syncPlayback() {
  for (const loop of loops.values()) loop.update();
}
document.addEventListener('visibilitychange', syncPlayback);
reduced.addEventListener('change', () => {
  for (const loop of loops.values()) loop.paused = reduced.matches;
  syncPlayback();
  for (const video of many('dialog video')) if (reduced.matches) video.pause();
});

function filterBy(button) {
  const kind = button.textContent;
  one('.mobile-filter').value = kind;
  select(button);
  for (const card of cards) card.hidden = kind !== 'All' && card.dataset.kind !== kind;
  one('#count').textContent = String(cards.filter(card => !card.hidden).length).padStart(2, '0');
}
for (const button of many('.filters button')) button.onclick = () => filterBy(button);
one('.mobile-filter').onchange = event => {
  filterBy(many('.filters button').find(button => button.textContent === event.target.value));
};
const layouts = many('.layout button');
for (const button of layouts) {
  button.onclick = () => {
    select(button);
    one('.collection').classList.toggle('list', button === layouts[1]);
  };
}

// Place controls below the footage so they never cover SolarFly's landing gear.
function setupSolarPlayer(figure) {
  const video = one('video', figure);
  const play = one('.solar-play', figure);
  const seek = one('input', figure);
  const clock = one('.solar-time', figure);
  const rate = one('.solar-rate', figure);
  const fps = Number(video.dataset.fps);
  let tick;

  function syncPosition() {
    if (seek.disabled) return;
    const frame = Math.min(Number(seek.max), Math.floor(video.currentTime * fps));
    seek.value = frame;
    seek.setAttribute('aria-valuetext', 'Frame ' + (frame + 1) + ' of ' + (Number(seek.max) + 1));
    clock.textContent = video.currentTime.toFixed(2) + ' / ' + video.duration.toFixed(2) + ' s';
  }
  function track() {
    syncPosition();
    if (!video.paused && !video.ended) tick = requestAnimationFrame(track);
  }
  function syncPlaybackButton() {
    play.title = video.paused ? 'Play' : 'Pause';
    play.setAttribute('aria-label', play.title + ' folding cycle');
    one('use', play).setAttribute('href', video.paused ? '#i-play' : '#i-pause');
    cancelAnimationFrame(tick);
    track();
  }
  function toggle() {
    if (video.paused) video.play().catch(syncPlaybackButton);
    else video.pause();
  }
  video.addEventListener('loadedmetadata', () => {
    seek.max = Math.round(video.duration * fps) - 1;
    seek.disabled = false;
    syncPosition();
  });
  video.addEventListener('play', syncPlaybackButton);
  video.addEventListener('pause', syncPlaybackButton);
  video.addEventListener('seeked', syncPosition);
  play.onclick = video.onclick = toggle;
  seek.oninput = () => {
    video.pause();
    // Seek just inside the selected frame to avoid rounding to the previous one.
    video.currentTime = (seek.valueAsNumber + 0.01) / fps;
    syncPosition();
  };
  rate.onclick = () => {
    const half = video.playbackRate === 1;
    video.playbackRate = half ? 0.5 : 1;
    rate.setAttribute('aria-pressed', String(half));
    rate.textContent = half ? '0.5×' : '1×';
    rate.title = half ? 'Switch to normal speed' : 'Switch to half speed';
  };
  video.controls = false;
  syncPlaybackButton();
}
setupSolarPlayer(one('#solar-motion'));

function displayMedia(study, index) {
  const buttons = many('.choices button', study);
  if (buttons[index]) select(buttons[index]);
  many('.gallery figure', study).forEach((figure, i) => {
    figure.hidden = i !== index;
    if (!figure.hidden) {
      for (const image of many('img', figure)) image.loading = 'eager';
    }
    const video = one('video', figure);
    if (!video) return;
    if (!figure.hidden && video.dataset.fps) video.preload = 'metadata';
    if (figure.hidden || reduced.matches) video.pause();
    else video.play().catch(() => {}); // Visitors can still start playback manually.
  });
}
for (const study of studies) {
  many('.choices button', study).forEach((button, i) => {
    button.onclick = () => {
      displayMedia(study, i);
      const figure = many('.gallery figure', study)[i];
      const target = '#' + (figure.id || study.id);
      if (location.hash !== target) history.replaceState(history.state, '', target);
    };
  });
}

// Open the same high-resolution orientation that the visitor is looking at.
const caseSource = one('#hydrophone-case source');
const portraitCase = matchMedia(caseSource.media);
function syncCaseLink() {
  one('#hydrophone-case .full').href = portraitCase.matches
    ? caseSource.srcset
    : one('#hydrophone-case img').src;
}
portraitCase.addEventListener('change', syncCaseLink);
syncCaseLink();

// Move the complete article into the dialog, retaining the same content offline.
const siteTitle = document.title;
let current = null;
let returnFocus;
let browse = studies;
function releaseStudy() {
  if (!current) return;
  for (const video of many('video', current)) video.pause();
  library.append(current);
  current = null;
}
function openStudy(study, index = 0) {
  if (current === study) {
    displayMedia(study, index);
    return;
  }
  if (!dialog.open) {
    returnFocus = document.activeElement;
    const visible = studies.filter((_, i) => !cards[i].hidden);
    browse = visible.includes(study) ? visible : studies;
    dialog.showModal();
    syncPlayback();
  }
  releaseStudy();
  current = study;
  one('.viewer').append(study);
  const title = one('h2', study);
  document.title = title.textContent + ' — Zhang Haozhe';
  dialog.setAttribute('aria-labelledby', title.id);
  one('.position', dialog).textContent = 'Project ' + (browse.indexOf(study) + 1) + ' / ' + browse.length;
  for (const button of many('.previous,.next', dialog)) button.hidden = browse.length === 1;
  displayMedia(study, index);
  dialog.scrollTop = 0;
}
function hideStudy() {
  if (!dialog.open) return;
  releaseStudy();
  dialog.close();
  document.title = siteTitle;
  syncPlayback();
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
}
function route() {
  const hash = location.hash.slice(1);
  const target = document.getElementById(hash);
  if (target?.matches('.study section[tabindex="-1"]')) {
    const project = target.closest('.study');
    if (current !== project) openStudy(project);
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
    return;
  }
  if (target?.matches('.study .gallery figure')) {
    const project = target.closest('.study');
    openStudy(project, many('.gallery figure', project).indexOf(target));
    return;
  }
  const study = studies.find(item => item.id === hash || (hash === 'micro-detail' && item.id === 'micro-drone-detail'));
  if (study) {
    openStudy(study);
    return;
  }
  hideStudy();
  const card = cards.find(item => item.id === hash);
  if (card?.hidden) {
    filterBy(one('.filters button'));
    card.scrollIntoView();
  }
}
function closeStudy() {
  if (history.state?.fromIndex) history.back();
  else {
    history.replaceState(null, '', location.pathname + location.search);
    hideStudy();
  }
}
function step(direction) {
  const index = (browse.indexOf(current) + direction + browse.length) % browse.length;
  history.replaceState({ fromIndex: history.state?.fromIndex }, '', '#' + browse[index].id);
  openStudy(browse[index]);
}

for (const link of many('a[href$="-detail"], .study-jump')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (link.matches('.study-jump')) history.replaceState(history.state, '', link.hash);
    else history.pushState({ fromIndex: true }, '', link.hash);
    route();
  });
}
one('.previous').onclick = () => step(-1);
one('.next').onclick = () => step(1);
one('.close').onclick = closeStudy;
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeStudy();
});
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) closeStudy();
});
dialog.addEventListener('keydown', event => {
  if (event.target.closest('video,.solar-controls,.fan-comparison,.flow-viewer,.cad-view') || event.altKey || event.ctrlKey || event.metaKey) return;
  const delta = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!delta) return;
  event.preventDefault();
  const choices = many('.choices button', current);
  if (choices.includes(event.target)) {
    const next = choices[(choices.indexOf(event.target) + delta + choices.length) % choices.length];
    next.click();
    next.focus();
  } else if (browse.length > 1) step(delta);
});
window.addEventListener('hashchange', route);
document.documentElement.classList.add('enhanced');
route();
