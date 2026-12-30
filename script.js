'use strict';

// ============================================================
// 1. DOM references, configuration, and slideshow state
// ============================================================

const $ = id => document.getElementById(id);
const board = $('board');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const colors = {
    cream: '#fff6e1',
    rose: '#edc4b9',
    yellow: '#f4dfa1',
    sage: '#c7d9b7',
    blue: '#c3dce8',
    lavender: '#ddd0e7'
};

const DEFAULT_DURATION = 7500;
const MIN_DURATION = 4000;
const NOTE_STYLES = ['serif', 'hand', 'bold', 'mono'];
const NOTE_SYMBOLS = ['✳', '✧', '↗', '✦'];

// Relative weights: 30% pixel dissolve, 30% fade, 40% paper arrival.
// The weights need not add up to 100.
const TRANSITIONS = [
    { name: 'pixel', weight: 30 },
    { name: 'fade', weight: 30 },
    { name: 'arrive', weight: 40 }
];

const FADE_DURATION = 300;
const PIXEL_DURATION = 120;
const PIXEL_MAX_DELAY = 220;
const PIXEL_SIZE = 18;
const PIXEL_COLORS = [
    '#f5efe1', '#f5efe1', '#f5efe1',
    '#d7e8e8', '#c3dce8', '#e8dfce'
];

let data;
let current = 0;
let playing = !reduced.matches;
let elapsed = 0;
let last = 0;
let duration = DEFAULT_DURATION;
let lastLayout = '';
let transitioning = false;

// ============================================================
// 2. General utilities
// ============================================================

function random(min, max) {
    return min + Math.random() * (max - min);
}

// Fisher-Yates shuffle. Return a new array without mutating the input.
function shuffle(array) {
    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
}

function element(tag, className, text) {
    const el = document.createElement(tag);

    if (className) el.className = className;
    if (text != null) el.textContent = text;

    return el;
}

function normalizeIndex(index) {
    const count = data.chapters.length;
    return ((index % count) + count) % count;
}

// ============================================================
// 3. Chapter layout and rendering
// ============================================================

// Each tile gets a small random offset and rotation, plus an entrance delay.
function decorate(tile, index, isArt = false) {
    const maxTilt = isArt ? 1.3 : 2.5;

    tile.style.setProperty('--tilt', `${random(-maxTilt, maxTilt).toFixed(2)}deg`);
    tile.style.setProperty('--dx', `${random(-2, 2).toFixed(1)}px`);
    tile.style.setProperty('--dy', `${random(-2, 2).toFixed(1)}px`);
    tile.style.setProperty('--delay', `${index * 125}ms`);
}

// Shuffle the notes into distinct grid slots rather than arbitrary coordinates.
// This preserves readability and prevents unintended overlap.
function generateLayout(chapter) {
    const available = chapter.notes.slice(0, 4);
    let left;
    let notes;
    let signature;

    // Limit retries even if content.json contains duplicate notes.
    for (let attempt = 0; attempt < 12; attempt++) {
        left = Math.random() < 0.5;
        notes = shuffle(available);
        signature = `${chapter.id}:${left}:${notes.map(note => note.text).join('|')}`;

        if (signature !== lastLayout) break;
    }

    lastLayout = signature;
    return { left, notes };
}

function buildDots() {
    const dots = $('dots');
    dots.replaceChildren();

    data.chapters.forEach((chapter, index) => {
        const button = element('button', 'dot');
        button.type = 'button';
        button.setAttribute('aria-label', `${index + 1}: ${chapter.name}`);
        button.title = chapter.name;
        button.addEventListener('click', () => show(index));
        dots.append(button);
    });
}

function updateChapterText(chapter) {
    $('chapterLabel').textContent = chapter.eyebrow;
    $('title').replaceChildren(
        element('span', '', data.year),
        element('em', '', chapter.title)
    );
    $('chapterIntro').textContent = chapter.intro;
    $('chapterName').textContent = chapter.name;

    const position = String(current + 1).padStart(2, '0');
    const total = String(data.chapters.length).padStart(2, '0');
    $('counter').textContent = `${position} / ${total}`;

    document.querySelectorAll('.dot').forEach((dot, index) => {
        dot.setAttribute('aria-current', String(index === current));
    });
}

function createArtTile(chapter, left) {
    const art = element('article', 'tile art');
    art.style.gridColumn = left ? '1 / 3' : '3 / 5';
    decorate(art, 0, true);

    const tape = element('span', 'tape');
    tape.setAttribute('aria-hidden', 'true');

    const image = element('img');
    image.src = chapter.image;
    image.alt = chapter.alt;
    image.decoding = 'async';

    const figure = element('figure');
    figure.append(image, element('figcaption', '', chapter.caption));
    art.append(tape, figure);

    return art;
}

function createNoteTile(note, index, left) {
    const style = NOTE_STYLES.includes(note.style) ? note.style : 'serif';
    const tile = element('article', `tile note style-${style}`);

    tile.style.gridColumn = String((left ? 3 : 1) + index % 2);
    tile.style.gridRow = String(1 + Math.floor(index / 2));
    tile.style.setProperty('--tile-color', colors[note.color] || colors.cream);
    decorate(tile, index + 1);

    const footer = element('div', 'note-footer');
    footer.append(
        element('span', '', String(data.year)),
        element('span', 'star', NOTE_SYMBOLS[index])
    );
    footer.setAttribute('aria-hidden', 'true');

    tile.append(
        element('span', 'note-tag', note.tag),
        element('p', 'note-text', note.text),
        footer
    );

    return tile;
}

// Render a chapter immediately. The transition controller determines when
// this function runs and whether the original CSS entrance animation is used.
function renderChapter(index, announce = true, animateArrival = true) {
    current = normalizeIndex(index);
    elapsed = 0;
    last = 0;

    const chapter = data.chapters[current];
    updateChapterText(chapter);
    board.style.setProperty('--board-color', chapter.color || '#d7e8e8');

    const { left, notes } = generateLayout(chapter);
    const art = createArtTile(chapter, left);
    const noteTiles = notes.map((note, i) => createNoteTile(note, i, left));
    const tiles = [art, ...noteTiles];

    // Avoid combining the paper entrance animation with another effect.
    if (!animateArrival || reduced.matches) {
        tiles.forEach(tile => {
            tile.style.animation = 'none';
        });
    }

    board.replaceChildren(...tiles);
    updateProgress();

    if (announce) {
        $('announcement').textContent =
            `Chapter ${current + 1} of ${data.chapters.length}: ${chapter.name}`;
    }
}

// ============================================================
// 4. Randomized slide transitions
// ============================================================

function pickTransition() {
    const totalWeight = TRANSITIONS.reduce((sum, t) => sum + t.weight, 0);
    let choice = Math.random() * totalWeight;

    for (const transition of TRANSITIONS) {
        choice -= transition.weight;
        if (choice < 0) return transition.name;
    }

    return 'arrive';
}

// Smooth fade: fade the old board out, swap the chapter, then fade in.
async function fadeBoard(from, to) {
    const animation = board.animate(
        [{ opacity: from }, { opacity: to }],
        {
            duration: FADE_DURATION,
            easing: 'ease-in-out',
            fill: 'both'
        }
    );

    try {
        await animation.finished;
        board.style.opacity = String(to);
    } finally {
        animation.cancel();
    }
}

async function fadeTransition(index, announce) {
    await fadeBoard(1, 0);
    renderChapter(index, announce, false);
    await fadeBoard(0, 1);
}

// Pixel dissolve: cover the board with randomly timed colored squares,
// replace the chapter, and uncover it in a second randomized sequence.
function createPixelOverlay() {
    const cols = Math.min(32, Math.max(8, Math.ceil(board.clientWidth / PIXEL_SIZE)));
    const rows = Math.min(24, Math.max(6, Math.ceil(board.clientHeight / PIXEL_SIZE)));

    const overlay = element('div', 'pixel-overlay');
    overlay.setAttribute('aria-hidden', 'true');

    Object.assign(overlay.style, {
        position: 'absolute',
        inset: '0',
        zIndex: '100',
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        gap: '0',
        pointerEvents: 'none',
        overflow: 'hidden',
        borderRadius: 'inherit'
    });

    const fragment = document.createDocumentFragment();

    for (let i = 0; i < cols * rows; i++) {
        const pixel = element('div', 'pixel');
        const color = PIXEL_COLORS[Math.floor(Math.random() * PIXEL_COLORS.length)];
        pixel.style.backgroundColor = color;
        pixel.style.opacity = '0';
        fragment.append(pixel);
    }

    overlay.append(fragment);
    return overlay;
}

async function animatePixels(overlay, reveal = false) {
    const pixels = [...overlay.children];
    const from = reveal ? 1 : 0;
    const to = reveal ? 0 : 1;
    const animations = [];

    try {
        pixels.forEach(pixel => {
            animations.push(pixel.animate(
                [{ opacity: from }, { opacity: to }],
                {
                    duration: PIXEL_DURATION,
                    delay: random(0, PIXEL_MAX_DELAY),
                    easing: 'linear',
                    fill: 'both'
                }
            ));
        });

        await Promise.all(animations.map(animation => animation.finished));
        pixels.forEach(pixel => {
            pixel.style.opacity = String(to);
        });
    } finally {
        animations.forEach(animation => animation.cancel());
    }
}

async function pixelTransition(index, announce) {
    const originalPosition = board.style.position;
    const overlay = createPixelOverlay();

    // Absolute positioning needs a containing block. Preserve the site's
    // existing CSS positioning and restore any temporary inline override.
    if (getComputedStyle(board).position === 'static') {
        board.style.position = 'relative';
    }

    board.append(overlay);

    try {
        await animatePixels(overlay);

        // renderChapter() replaces the board's children. Reattach the opaque
        // overlay immediately, before the browser paints the new chapter.
        renderChapter(index, announce, false);
        board.append(overlay);

        await animatePixels(overlay, true);
    } finally {
        overlay.remove();
        board.style.position = originalPosition;
    }
}

// This is the public entry point for autoplay, dots, arrows, and shuffle.
async function show(index, announce = true) {
    // Ignore additional navigation requests during an active transition.
    if (transitioning) return;

    // The first chapter should render immediately. Respect reduced-motion
    // preferences and fall back gracefully if Web Animations is unavailable.
    if (!announce || reduced.matches || typeof board.animate !== 'function') {
        renderChapter(index, announce, !reduced.matches);
        return;
    }

    const transition = pickTransition();

    console.log(`Transition: ${transition}, Duration: ${duration} ms`);

    if (transition === 'arrive') {
        // Preserve the original staggered CSS paper arrival animation.
        renderChapter(index, announce);
        return;
    }

    transitioning = true;
    const originalOpacity = board.style.opacity;

    try {
        if (transition === 'pixel') {
            await pixelTransition(index, announce);
        } else {
            await fadeTransition(index, announce);
        }
    } catch (error) {
        // A failed visual effect must not break chapter navigation.
        console.warn('Chapter transition failed:', error);
        renderChapter(index, announce, false);
    } finally {
        board.style.opacity = originalOpacity;
        transitioning = false;
        last = 0;
    }
}

// ============================================================
// 5. Playback and progress
// ============================================================

function updateProgress() {
    const percent = Math.min(100, elapsed / duration * 100);
    $('progressFill').style.width = `${percent}%`;
    $('progress').setAttribute('aria-valuenow', Math.floor(percent));
}

function updatePlay() {
    $('playText').textContent = playing ? 'Pause' : 'Play';
    $('play').setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
    $('playIcon').innerHTML = playing
        ? '<path d="M8 5h3v14H8zm6 0h3v14h-3z"/>'
        : '<path d="M8 5v14l11-7z"/>';
}

function toggle() {
    playing = !playing;
    last = 0;
    updatePlay();
}

function loop(now) {
    if (playing && !document.hidden && !transitioning) {
        if (last) {
            // Limit the elapsed delta after a slow frame or suspended tab.
            //elapsed += Math.min(now - last, 250);
            elapsed += now - last;
        }

        if (elapsed >= duration) {
            show(current + 1);
        }

        updateProgress();
        last = now;
    } else {
        // Do not count hidden-tab time or transition time as reading time.
        last = 0;
    }

    requestAnimationFrame(loop);
}

// ============================================================
// 6. Navigation, keyboard, and fullscreen controls
// ============================================================

function handleKeydown(event) {
    if (
        event.altKey || event.ctrlKey || event.metaKey ||
        event.target.closest?.('button,a,input,textarea,select,[contenteditable]')
    ) {
        return;
    }

    switch (event.key) {
        case 'ArrowLeft':
            event.preventDefault();
            show(current - 1);
            break;
        case 'ArrowRight':
            event.preventDefault();
            show(current + 1);
            break;
        default:
            if (event.code === 'Space') {
                event.preventDefault();
                toggle();
            } else if (event.key.toLowerCase() === 'r') {
                event.preventDefault();
                show(current);
            }
    }
}

async function toggleFullscreen() {
    try {
        if (document.fullscreenElement) {
            await document.exitFullscreen();
        } else {
            await document.documentElement.requestFullscreen();
        }
    } catch (error) {
        $('announcement').textContent = 'Fullscreen is unavailable in this browser.';
    }
}

function bindControls() {
    $('prev').onclick = () => show(current - 1);
    $('next').onclick = () => show(current + 1);
    $('play').onclick = toggle;
    $('shuffle').onclick = () => show(current);

    document.addEventListener('keydown', handleKeydown);

    reduced.addEventListener('change', event => {
        if (event.matches) {
            playing = false;
            last = 0;
            updatePlay();
        }
    });

    document.addEventListener('visibilitychange', () => {
        last = 0;
    });

    $('fullscreen').disabled = !document.fullscreenEnabled;
    $('fullscreen').onclick = toggleFullscreen;

    document.addEventListener('fullscreenchange', () => {
        $('fullscreen').setAttribute(
            'aria-label',
            document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'
        );
    });
}

// ============================================================
// 7. Content loading, validation, and initialization
// ============================================================

function valid(content) {
    const requiredFields = [
        'id', 'name', 'eyebrow', 'title', 'intro', 'image', 'alt', 'caption'
    ];

    return Boolean(
        content &&
        typeof content.year === 'number' &&
        Array.isArray(content.chapters) &&
        content.chapters.length > 0 &&
        content.chapters.every(chapter =>
            chapter &&
            requiredFields.every(field => typeof chapter[field] === 'string') &&
            Array.isArray(chapter.notes) &&
            chapter.notes.length === 4 &&
            chapter.notes.every(note =>
                note && typeof note.text === 'string' && typeof note.tag === 'string'
            )
        )
    );
}

// Warm the browser's image cache so later slides are less likely to flash
// an empty image while a transition is revealing the new chapter.
function preloadImages() {
    data.chapters.slice(1).forEach(chapter => {
        const image = new Image();
        image.src = chapter.image;
    });
}

function showLoadError(error) {
    console.error(error);

    const message = element('div', 'error');
    message.append(
        element('h2', '', 'The board could not load.'),
        element('p', '', 'Open this site through GitHub Pages or a local HTTP server. Directly opening index.html may block the content file.'),
        element('p', '', error.message)
    );

    board.replaceChildren(message);
    document.querySelectorAll('.player button').forEach(button => {
        button.disabled = true;
    });
}

async function init() {
    try {
        const response = await fetch('./content.json', {
            cache: 'no-store'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        data = await response.json();
        if (!valid(data)) throw new Error('Invalid content.json structure');

        const configuredDuration = Number(data.durationMs);
        duration = Math.max(
            MIN_DURATION,
            Number.isFinite(configuredDuration) && configuredDuration > 0
                ? configuredDuration
                : DEFAULT_DURATION
        );

        buildDots();
        show(0, false);
        updatePlay();
        bindControls();
        preloadImages();
        requestAnimationFrame(loop);
    } catch (error) {
        showLoadError(error);
    }
}

init();
