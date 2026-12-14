import { JSDOM } from 'jsdom';

// ---- Errors capture ----
const errors = [];
let act;
const origError = console.error;
console.error = (...args) => { errors.push(args.map(String).join(' ')); origError(...args); };
process.on('uncaughtException', e => errors.push('uncaught: ' + e.message));
process.on('unhandledRejection', e => errors.push('unhandled: ' + String(e)));

// ---- jsdom setup ----
const dom = new JSDOM('<!DOCTYPE html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost:5173/',
  pretendToBeVisual: true,
});
const { window } = dom;
Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
Object.defineProperty(window, 'innerHeight', { value: 900, configurable: true });
for (const k of ['document', 'window', 'HTMLElement', 'HTMLCanvasElement', 'Element', 'Node', 'MouseEvent', 'KeyboardEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'localStorage', 'SVGElement', 'MutationObserver']) {
  try { globalThis[k] = window[k] ?? globalThis[k]; } catch { /* read-only */ }
}
globalThis.document = window.document;
globalThis.window = window;

// matchMedia + ResizeObserver stubs
window.matchMedia = () => ({ matches: false, media: '', onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false });
globalThis.matchMedia = window.matchMedia;
class ResizeObserverStub { observe() {} unobserve() {} disconnect() {} }
window.ResizeObserver = ResizeObserverStub;
globalThis.ResizeObserver = ResizeObserverStub;

// Canvas 2D context mock (permissive proxy)
const makeCtx = (el) => new Proxy({}, {
  get(t, p) {
    if (p === 'canvas') return el;
    if (p === 'createLinearGradient' || p === 'createRadialGradient' || p === 'createPattern') return () => ({ addColorStop() {} });
    if (p === 'measureText') return () => ({ width: 12, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 4 });
    if (p === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h });
    if (typeof p === 'symbol') return undefined;
    if (Object.prototype.hasOwnProperty.call(t, p)) return t[p];
    return () => undefined;
  },
  set(t, p, v) { t[p] = v; return true; },
});
window.HTMLCanvasElement.prototype.getContext = function () {
  if (!this.__ctx) this.__ctx = makeCtx(this);
  return this.__ctx;
};
window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Manual rAF pump (fast + frame budget)
const rafCallbacks = new Map();
let rafId = 1;
let rafTicks = 0;
const RAF_BUDGET = 260;
window.requestAnimationFrame = (cb) => { const i = rafId++; rafCallbacks.set(i, cb); return i; };
window.cancelAnimationFrame = (i) => { rafCallbacks.delete(i); };
globalThis.requestAnimationFrame = window.requestAnimationFrame;
globalThis.cancelAnimationFrame = window.cancelAnimationFrame;
async function pump(ms = 40) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (rafTicks < RAF_BUDGET) {
      rafTicks++;
      const cbs = [...rafCallbacks.values()];
      rafCallbacks.clear();
      for (const cb of cbs) {
        try { cb(Date.now()); } catch (e) { errors.push('rAF: ' + e.message + '\n' + e.stack); }
      }
    }
    await new Promise(r => setTimeout(r, 4));
  }
}

// ---- helpers ----
async function click(el, label) {
  if (!el) { errors.push('CLICK_TARGET_MISSING: ' + label); return false; }
  try {
    await act(async () => {
      el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    return true;
  } catch (e) { errors.push('click ' + label + ': ' + e.message); return false; }
}
function byText(sel, txt) {
  const matches = [...document.querySelectorAll(sel)].filter(el => el.textContent.includes(txt));
  return matches[matches.length - 1] || null; // deepest match
}
function report(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${name}`);
  if (!ok) errors.push('ASSERT_FAIL: ' + name);
}

// ---- boot app ----
const { createServer } = await import('vite');
const server = await createServer({
  root: process.cwd(),
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const chartjs = await import('chart.js');
  const CJ = chartjs.ChartJS || chartjs.Chart || chartjs.default;
  CJ.defaults.animation = false;
  const { default: App } = await server.ssrLoadModule('/src/App.jsx');
  const { createRoot } = await import('react-dom/client');
  const React = (await import('react')).default;
  ({ act } = await import('react'));

  const root = createRoot(document.getElementById('root'));
  await act(async () => { root.render(React.createElement(App)); });
  await pump(60);

  report('Dashboard renders (hero + continue card)', !!byText('h1', 'MathRL Agent') && !!byText('div', 'Continue Learning'));
  report('Streak stat visible', !!byText('div', 'Day Streak'));

  // --- Open first lesson from Continue card ---
  await click(byText('div', 'Continue Learning'), 'continue card');
  await act(async () => {});
  await pump(80);
  report('Lesson panel opens with formula', !!byText('div', 'Key Formula'));
  report('Lesson shows vector visual canvas', document.querySelectorAll('canvas').length >= 1);

  // --- Take quiz ---
  await click(byText('button', 'Take Quiz'), 'take quiz');
  await act(async () => {});
  await pump(30);
  report('Quiz starts', !!byText('span', 'Q 1/3'));

  for (let q = 0; q < 3; q++) {
    const opts = [...document.querySelectorAll('button')].filter(b =>
      b.firstElementChild && /^[ABCD]$/.test(b.firstElementChild.textContent.trim()));
    if (opts.length >= 2) {
      await click(opts[0], `option ${q}`);
      await act(async () => {});
      await pump(15);
      const nextBtn = byText('button', 'Next Question') || byText('button', 'See Results');
      await click(nextBtn, `next ${q}`);
      await act(async () => {});
      await pump(15);
    } else {
      errors.push('quiz options not found at q' + q);
    }
  }
  report('Quiz results screen', !!byText('div', 'XP Earned') || !!byText('button', 'Complete & Earn XP'));

  // --- Complete lesson (confetti + streak + toast) ---
  await click(byText('button', 'Complete & Earn XP'), 'complete');
  await act(async () => {});
  await pump(60);
  report('XP toast appears', !!byText('div', 'XP Earned') || !!byText('div', 'Rank Up'));
  report('Back on lesson list after complete', !!byText('h2', 'All Lessons'));

  // --- Visualizer: mount every new visual ---
  await click(byText('nav button', 'Visualizer'), 'nav visualizer');
  await act(async () => {});
  await pump(60);
  for (const tab of ['Loss Landscape', 'Eigen Vectors', 'Dot Product', 'Derivative', 'Normal Dist', "Bayes", 'MDP', 'Matrix', 'Vector Addition', 'Gradient Descent']) {
    await click(byText('button', tab), 'viz tab ' + tab);
    await act(async () => {});
    await pump(45);
  }
  report('All visualizer tabs mounted without errors', true);

  // --- Progress view: charts + Q heatmap ---
  await click(byText('nav button', 'Progress'), 'nav progress');
  await act(async () => {});
  await pump(80);
  report('XP Journey chart renders', !!byText('div', 'XP Journey'));
  report('Topic Mastery chart renders', !!byText('div', 'Topic Mastery'));
  report('Q-table heatmap renders', !!byText('div', 'Live Q-Learning Table') && !!byText('div', 'Beginner'));

  // --- Learn view: topic jump flash ---
  await click(byText('nav button', 'Dashboard'), 'nav dashboard');
  await act(async () => {});
  await pump(40);
  const topicCard = [...document.querySelectorAll('.glass-card')].find(el => el.textContent.includes('XP total') && el.textContent.includes('Linear Algebra'));
  await click(topicCard, 'topic card');
  await act(async () => {});
  await pump(60);
  const topicEl = document.getElementById('topic-linear-algebra');
  report('Topic card jumps to Learn list', !!byText('h2', 'All Lessons') && !!topicEl);

  // --- Tutor chat toggle ---
  await click(byText('button', 'Tutor'), 'tutor toggle');
  await act(async () => {});
  await pump(20);
  const panel = document.querySelector('.tutor-panel');
  report('Tutor panel toggles closed', !!panel && panel.classList.contains('tutor-closed'));
  await click(byText('button', 'Tutor'), 'tutor toggle back');
  await act(async () => {});
  await pump(20);

  await pump(120); // extra frames for animation loops

  // ---- verdict ----
  const fatal = errors.filter(e =>
    !e.includes('Warning:') && // react dev warnings about act etc are ok? keep them visible though
    !e.includes('not wrapped in act') &&
    !e.includes('ReactDOM.render') &&
    !e.includes('Each child in a list') &&
    !e.includes('key='));
  console.log('\n--- captured console.error count:', errors.length, '---');
  errors.filter(e => !e.includes('not wrapped in act')).forEach(e => console.log('  •', e.split('\n').slice(0, 5).join(' | ').slice(0, 500)));
  if (fatal.length) {
    console.log('\nRESULT: FAIL (' + fatal.length + ' issues)');
    process.exitCode = 1;
  } else {
    console.log('\nRESULT: PASS — no runtime errors');
  }
} catch (e) {
  console.error('TEST_BOOT_FAIL:', e);
  process.exitCode = 1;
} finally {
  await server.close();
  process.exit(process.exitCode || 0);
}
