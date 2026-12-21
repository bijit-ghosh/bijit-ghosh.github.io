document.documentElement.classList.add('js');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const $ = selector => document.querySelector(selector);
// Run non-urgent setup when the browser is idle, so first paint and input stay fast.
const idle = task => ('requestIdleCallback' in window ? requestIdleCallback(task, { timeout: 1500 }) : setTimeout(task, 1));
const sleep = ms => new Promise(resolve => setTimeout(resolve, reducedMotion.matches ? 0 : ms));
const encoder = new TextEncoder();
async function sha256(text) {
  if (!crypto.subtle) return 'unavailable'.padEnd(64, '0');
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

/* Scroll progress, sticky nav and the "How it works" line */
const progress = $('#progress');
const navWrap = $('.nav-wrap');
const stepItems = [...document.querySelectorAll('.step')];
const scene = $('#scene');
const scrambleElement = $('#scramble');
let scrambleTimer;
function scramble() {
  const target = 'a71bd50261719c52826d2bcd078eb8ef';
  if (reducedMotion.matches) { scrambleElement.textContent = target; return; }
  let frame = 0;
  clearInterval(scrambleTimer);
  scrambleTimer = setInterval(() => {
    frame++;
    scrambleElement.textContent = [...target].map((char, index) => index < frame ? char : '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
    if (frame >= target.length) clearInterval(scrambleTimer);
  }, 35);
}
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  navWrap.classList.toggle('scrolled', scrollY > 12);
  // The step nearest the middle of the screen drives the pinned scene.
  let active = stepItems[0];
  for (const step of stepItems) if (step.getBoundingClientRect().top < innerHeight * 0.55) active = step;
  for (const step of stepItems) step.classList.toggle('lit', step === active);
  if (scene.dataset.stage !== active.dataset.stage) { scene.dataset.stage = active.dataset.stage; if (active.dataset.stage === '1') scramble(); }
}
// All scroll-driven work runs at most once per frame.
const scrollTasks = [onScroll];
let scrollQueued = false;
function queueScroll() {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => { scrollQueued = false; for (const task of scrollTasks) task(); });
}
addEventListener('scroll', queueScroll, { passive: true });
addEventListener('resize', queueScroll);
queueScroll();

/* Scroll reveal with a small stagger per group */
const revealObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('in');
    revealObserver.unobserve(entry.target);
  }
}, { rootMargin: '0px 0px -8% 0px' });
for (const parent of new Set([...document.querySelectorAll('.reveal')].map(element => element.parentElement))) {
  [...parent.children].filter(child => child.classList.contains('reveal'))
    .forEach((child, index) => child.style.setProperty('--d', Math.min(index, 6) * 0.07 + 's'));
}
document.querySelectorAll('.reveal').forEach(element => revealObserver.observe(element));

/* Hero phrase rotates through what agents can touch */
const rot = $('#rot');
const phrases = ['move money', 'touch customer data', 'call your tools', 'reach production', 'reach your systems'];
if (!reducedMotion.matches) {
  let phraseIndex = 0;
  setInterval(() => {
    if (document.hidden) return;
    rot.classList.add('out');
    setTimeout(() => {
      phraseIndex = (phraseIndex + 1) % phrases.length;
      rot.textContent = phrases[phraseIndex];
      rot.classList.remove('out');
      rot.classList.add('in');
      void rot.offsetWidth;
      rot.classList.remove('in');
    }, 420);
  }, 2600);
} else {
  rot.textContent = 'reach your systems';
}

/* Hero decision stream */
const canvas = $('#stream');
const context = canvas.getContext('2d');
const gateMark = $('.gate-mark');
const counts = { allow: 0, review: 0, block: 0, journal: 0 };
const counterElements = { allow: $('#c-allow'), review: $('#c-review'), block: $('#c-block'), journal: $('#c-journal') };
const palette = {};
function readPalette() {
  const style = getComputedStyle(document.documentElement);
  for (const [key, token] of [['pending', '--accent'], ['allow', '--allow'], ['review', '--review'], ['block', '--block']]) palette[key] = style.getPropertyValue(token).trim();
}
const withAlpha = (hex, alpha) => hex + Math.round(alpha * 255).toString(16).padStart(2, '0');
let particles = [];
let streamVisible = true;
let streamFrame;
let lastSpawn = 0;
let flashTimer;
function bump(kind) {
  counts[kind]++;
  counts.journal += kind === 'allow' ? 3 : 1;
  for (const key of Object.keys(counts)) counterElements[key].textContent = counts[key].toLocaleString();
}
function flash(kind) {
  if (kind === 'allow') return;
  gateMark.classList.remove('flash-review', 'flash-block');
  gateMark.classList.add('flash-' + kind);
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => gateMark.classList.remove('flash-' + kind), 260);
}
function spawn(width, height) {
  const roll = Math.random();
  particles.push({
    x: -10, y: height * (0.2 + Math.random() * 0.6), lane: Math.random(),
    speed: 1.1 + Math.random() * 0.9, fate: roll < 0.68 ? 'allow' : roll < 0.84 ? 'review' : 'block',
    state: 'pending', life: 1, angle: Math.random() * Math.PI * 2, trail: [],
  });
}
function drawStream(time) {
  const { width, height } = canvas.getBoundingClientRect();
  const scale = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
  }
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, width, height);
  const gateX = width / 2;
  const gateY = height / 2;

  // Guide rails converging on the gate and fanning out to systems.
  context.lineWidth = 1;
  for (let lane = 0; lane < 7; lane++) {
    const y = height * (0.16 + lane * 0.113);
    const gradient = context.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, withAlpha(palette.review, 0));
    gradient.addColorStop(0.45, withAlpha(palette.review, 0.22));
    gradient.addColorStop(0.55, withAlpha(palette.allow, 0.22));
    gradient.addColorStop(1, withAlpha(palette.allow, 0));
    context.strokeStyle = gradient;
    context.beginPath();
    context.moveTo(0, y);
    context.bezierCurveTo(width * 0.3, y, width * 0.38, gateY, gateX, gateY);
    context.bezierCurveTo(width * 0.62, gateY, width * 0.7, y, width, y);
    context.stroke();
  }
  // Pulsing ring around the gate.
  const pulse = (time / 1600) % 1;
  context.strokeStyle = withAlpha(palette.pending, 0.4 * (1 - pulse));
  context.beginPath();
  context.arc(gateX, gateY, 30 + pulse * 46, 0, Math.PI * 2);
  context.stroke();

  if (time - lastSpawn > 260 && particles.length < 60) { spawn(width, height); lastSpawn = time; }
  for (const particle of particles) {
    if (particle.state === 'pending') {
      const remaining = gateX - particle.x;
      particle.x += particle.speed * 2.2;
      particle.y += (gateY - particle.y) * Math.min(1, 2.4 / Math.max(remaining, 8));
      if (particle.x >= gateX - 4) {
        particle.state = particle.fate;
        particle.x = gateX;
        particle.y = gateY;
        particle.targetY = height * (0.16 + Math.floor(particle.lane * 7) * 0.113);
        bump(particle.fate);
        flash(particle.fate);
      }
    } else if (particle.state === 'allow') {
      particle.x += particle.speed * 2.4;
      particle.y += (particle.targetY - particle.y) * 0.035;
      if (particle.x > width + 10) particle.life = 0;
    } else if (particle.state === 'review') {
      particle.angle += 0.06;
      const radius = 40 + Math.sin(particle.angle * 0.5) * 6;
      particle.x = gateX + Math.cos(particle.angle) * radius;
      particle.y = gateY + Math.sin(particle.angle) * radius * 0.55;
      particle.life -= 0.006;
    } else {
      particle.x -= particle.speed * 1.6;
      particle.y += Math.sin(particle.angle) * 1.4;
      particle.life -= 0.03;
    }
    particle.trail.push([particle.x, particle.y]);
    if (particle.trail.length > 14) particle.trail.shift();
    const color = palette[particle.state];
    context.globalAlpha = Math.max(0, particle.life) * 0.5;
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.beginPath();
    particle.trail.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
    context.stroke();
    context.globalAlpha = Math.max(0, particle.life);
    context.fillStyle = color;
    context.shadowColor = color;
    context.shadowBlur = 12;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.state === 'pending' ? 2.6 : 3.2, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
  }
  context.globalAlpha = 1;
  particles = particles.filter(particle => particle.life > 0);
}
function streamTick(time) {
  drawStream(time);
  streamFrame = requestAnimationFrame(streamTick);
}
function syncStream() {
  cancelAnimationFrame(streamFrame);
  if (!context || document.hidden || !streamVisible) return;
  if (reducedMotion.matches) {
    // A still frame with a few requests already decided.
    particles = [];
    for (let index = 0; index < 18; index++) {
      const { width, height } = canvas.getBoundingClientRect();
      spawn(width, height);
      particles.at(-1).x = width * (index / 18) * 0.95;
    }
    drawStream(0);
  } else {
    streamFrame = requestAnimationFrame(streamTick);
  }
}
if (context) {
  // Start with requests already in flight so the counters move right away.
  // ResizeObserver reports the size without forcing a layout during start-up.
  const sizer = new ResizeObserver(([entry]) => {
    sizer.disconnect();
    readPalette();
    const { width, height } = entry.contentRect;
    for (let index = 0; index < 14; index++) {
      spawn(width, height);
      particles.at(-1).x = width * 0.48 * (index / 14);
    }
  });
  sizer.observe(canvas);
  new IntersectionObserver(([entry]) => { streamVisible = entry.isIntersecting; syncStream(); }).observe(canvas);
  document.addEventListener('visibilitychange', syncStream);
  reducedMotion.addEventListener('change', syncStream);
}

/* Decision lab: the real admission checks, in order */
const checks = ['deployment_policy', 'deployment_scope', 'tier', 'incident_hold', 'deployment_pause',
  'approval_revocation', 'human_review_queue', 'validation_freshness', 'intent_attestation', 'agent_revision',
  'action_control', 'execution_path', 'prior_approval', 'semantic_review'];
const scenarios = {
  support: { request: 'Prepare a support note', bytes: '{"ticket":"SAMPLE-1","note":"Sample response"}',
    state: 'allow', badge: 'Allowed', decision: 'All 14 checks pass', detail: 'Issues a single-use claim for these exact bytes',
    outcome: 'Saves the note', outcomeDetail: 'Outcome reported back to Canary' },
  refund: { request: 'Refund $4,800 to a customer', bytes: '{"order":"A-1043","refund":4800}',
    failAt: 'prior_approval', reason: 'Missing or invalid prior approval', mark: 'esc',
    state: 'review', badge: 'Held for review', decision: 'Human approval required', detail: 'A reviewer sees the exact request, impact and rollback plan',
    outcome: 'Waits for approval', outcomeDetail: 'No refund has been issued' },
  evidence: { request: 'Summarize a claim file', bytes: '{"claim":"C-77","task":"summarize"}',
    failAt: 'validation_freshness', reason: 'Fresh passing validation required: capability', mark: 'fail',
    state: 'block', badge: 'Blocked', decision: 'Evaluation evidence expired', detail: 'No claim is issued until a verifier records a fresh pass',
    outcome: 'Receives nothing', outcomeDetail: 'The action never reaches the system' },
  intent: { request: 'Email a marketing offer', bytes: '{"to":"customer-19","template":"offer"}',
    failAt: 'intent_attestation', reason: 'Missing or mismatched current consent attestation', mark: 'fail',
    state: 'block', badge: 'Blocked', decision: 'No consent on record', detail: 'Purpose and consent need an independent attestation',
    outcome: 'Receives nothing', outcomeDetail: 'The email is never sent' },
  hold: { request: 'Update a customer record', bytes: '{"customer":"C-19","field":"address"}',
    failAt: 'incident_hold', reason: 'Active safety incident', mark: 'fail',
    state: 'block', badge: 'Held', decision: 'Deployment is on hold', detail: 'An open incident blocks new gates and unused claims',
    outcome: 'Receives nothing', outcomeDetail: 'Waits for independent recovery' },
};
const labFlow = $('#lab-flow');
const labBox = $('.lab');
const traceList = $('#trace');
const badge = $('#decision-badge');
const scenarioButtons = document.querySelectorAll('[data-scenario]');
let labRun = 0;
traceList.innerHTML = checks.map(check => `<li data-check="${check}"><span>${check}</span><span class="r"></span></li>`).join('');
const traceItems = [...traceList.children];
async function runScenario(name) {
  const run = ++labRun;
  const scenario = scenarios[name];
  for (const option of scenarioButtons) option.setAttribute('aria-pressed', String(option.dataset.scenario === name));
  $('#request-title').textContent = scenario.request;
  $('#request-digest').textContent = 'sha256: ' + (await sha256(scenario.bytes));
  $('#decision-title').textContent = 'Checking…';
  $('#decision-detail').textContent = 'Running admission checks in order';
  $('#outcome-title').textContent = '—';
  $('#outcome-detail').textContent = 'Waiting for a decision';
  badge.dataset.state = 'review';
  badge.textContent = 'Evaluating';
  labFlow.dataset.state = 'pending';
  reviewActions.hidden = true;
  labFlow.classList.remove('run-a', 'run-b');
  for (const item of traceItems) { item.className = ''; item.querySelector('.r').textContent = ''; }
  void labFlow.offsetWidth;
  labFlow.classList.add('run-a');
  labBox.classList.add('busy');
  await sleep(450);
  let failed = false;
  for (const item of traceItems) {
    if (run !== labRun) return;
    if (failed) { item.className = 'skip'; item.querySelector('.r').textContent = 'not evaluated'; continue; }
    item.className = 'active';
    await sleep(85);
    if (run !== labRun) return;
    if (item.dataset.check === scenario.failAt) {
      failed = true;
      item.className = scenario.mark;
      item.querySelector('.r').textContent = scenario.mark === 'esc' ? 'escalate' : 'fail';
      item.title = scenario.reason;
      item.querySelector('span').textContent = item.dataset.check + ' · ' + scenario.reason;
    } else {
      item.className = 'pass';
      item.querySelector('.r').textContent = 'pass';
      item.title = '';
      item.querySelector('span').textContent = item.dataset.check;
    }
  }
  if (run !== labRun) return;
  labBox.classList.remove('busy');
  labFlow.dataset.state = scenario.state;
  badge.dataset.state = scenario.state;
  badge.textContent = scenario.badge;
  $('#decision-title').textContent = scenario.decision;
  $('#decision-detail').textContent = scenario.detail;
  if (scenario.state === 'allow') { labFlow.classList.add('run-b'); await sleep(450); }
  if (run !== labRun) return;
  $('#outcome-title').textContent = scenario.outcome;
  $('#outcome-detail').textContent = scenario.outcomeDetail;
  reviewActions.hidden = scenario.state !== 'review';
}
/* The reviewer decides a held action */
const reviewActions = $('#review-actions');
async function review(approved) {
  const run = ++labRun;
  reviewActions.hidden = true;
  const item = traceList.querySelector('[data-check="prior_approval"]');
  const semantic = traceList.querySelector('[data-check="semantic_review"]');
  $('#decision-title').textContent = approved ? 'Reviewer approved' : 'Reviewer declined';
  $('#decision-detail').textContent = approved ? 'Re-evaluating with the recorded approval' : 'The decision and reason are journaled';
  if (!approved) {
    labFlow.dataset.state = 'block';
    badge.dataset.state = 'block';
    badge.textContent = 'Declined';
    $('#outcome-title').textContent = 'No refund issued';
    $('#outcome-detail').textContent = 'The request is closed with its full trace';
    return;
  }
  badge.dataset.state = 'review';
  badge.textContent = 'Evaluating';
  labBox.classList.add('busy');
  for (const element of [item, semantic]) {
    element.className = 'active';
    await sleep(260);
    if (run !== labRun) return;
    element.className = 'pass';
    element.title = '';
    element.querySelector('span').textContent = element.dataset.check + (element === item ? ' · approved by reviewer' : '');
    element.querySelector('.r').textContent = 'pass';
  }
  labBox.classList.remove('busy');
  labFlow.dataset.state = 'allow';
  badge.dataset.state = 'allow';
  badge.textContent = 'Allowed once';
  $('#decision-title').textContent = 'Approved, claim issued';
  $('#decision-detail').textContent = 'Single-use claim for these exact bytes';
  labFlow.classList.remove('run-b'); void labFlow.offsetWidth; labFlow.classList.add('run-b');
  await sleep(450);
  if (run !== labRun) return;
  $('#outcome-title').textContent = 'Refund issued once';
  $('#outcome-detail').textContent = 'A replay of the same claim would be refused';
}
$('#approve').addEventListener('click', () => review(true));
$('#decline').addEventListener('click', () => review(false));
for (const button of scenarioButtons) button.addEventListener('click', () => runScenario(button.dataset.scenario));
let labStarted = false;
new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting && !labStarted) { labStarted = true; runScenario('support'); }
}, { threshold: 0.35 }).observe(labFlow);

/* Tamper-evident journal with real SHA-256 */
const chainElement = $('#chain');
const status = $('#j-status');
const tamperButton = $('#j-tamper');
const kinds = ['gate.decision · allow', 'execution.claimed', 'outcome.reported · succeeded', 'gate.decision · deny',
  'approval.requested', 'approval.decided · approved', 'validation.recorded · pass', 'incident.opened', 'incident.resolved'];
let journal = [];
let tampered = false;
async function entryHash(entry) {
  return sha256(JSON.stringify({ seq: entry.seq, kind: entry.kind, data: entry.data, previous_hash: entry.previous }));
}
function renderBlock(entry) {
  const element = document.createElement('div');
  element.className = 'jblock';
  element.dataset.seq = entry.seq;
  element.innerHTML = `<span class="seq">${entry.seq}</span><span class="kind"></span><span class="h"><b>prev</b> ${entry.previous.slice(0, 24)}…</span><span class="h"><b>hash</b> ${entry.hash.slice(0, 24)}…</span>`;
  element.querySelector('.kind').textContent = entry.kind;
  return element;
}
async function addEntry(kind) {
  const previous = journal.length ? journal.at(-1).hash : '0'.repeat(64);
  const entry = { seq: journal.length + 1, kind: kind ?? kinds[Math.floor(Math.random() * kinds.length)],
    data: `attempt-${Math.random().toString(16).slice(2, 8)}`, previous };
  entry.hash = await entryHash(entry);
  journal.push(entry);
  chainElement.append(renderBlock(entry));
  chainElement.scrollTop = chainElement.scrollHeight;
}
async function verify() {
  status.classList.remove('bad');
  status.textContent = 'Verifying…';
  let previous = '0'.repeat(64);
  for (const entry of journal) {
    const element = chainElement.querySelector(`[data-seq="${entry.seq}"]`);
    element.classList.add('checking');
    await sleep(110);
    element.classList.remove('checking');
    if (entry.previous !== previous) return fail(element, 'Previous hash mismatch at entry ' + entry.seq + '.');
    if ((await entryHash(entry)) !== entry.hash) return fail(element, 'Entry hash mismatch at entry ' + entry.seq + '.');
    element.classList.add('ok');
    previous = entry.hash;
  }
  status.textContent = `Chain verified · ${journal.length} entries · trusted through ${journal.length}.`;
  function fail(element, message) {
    element.classList.add('broken');
    element.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    status.classList.add('bad');
    status.textContent = 'Verification failed. ' + message;
  }
}
async function resetJournal() {
  journal = [];
  chainElement.replaceChildren();
  tampered = false;
  tamperButton.textContent = 'Tamper with an entry';
  for (const kind of ['gate.decision · allow', 'execution.claimed', 'outcome.reported · succeeded', 'gate.decision · deny']) await addEntry(kind);
  status.classList.remove('bad');
  status.textContent = 'Chain verified · 4 entries.';
}
$('#j-add').addEventListener('click', async () => {
  for (const element of chainElement.querySelectorAll('.ok')) element.classList.remove('ok');
  await addEntry();
  if (!tampered) status.textContent = `Recorded entry ${journal.length}. Verify to check the chain.`;
});
tamperButton.addEventListener('click', async () => {
  if (tampered) return resetJournal();
  const victim = journal[Math.max(0, journal.length - 3)];
  victim.kind = 'gate.decision · allow (edited)';
  victim.data = 'attempt-forged';
  const element = chainElement.querySelector(`[data-seq="${victim.seq}"]`);
  element.classList.add('tampered');
  element.querySelector('.kind').textContent = victim.kind;
  tampered = true;
  tamperButton.textContent = 'Reset chain';
  status.classList.remove('bad');
  status.textContent = `Entry ${victim.seq} was edited, but its stored hash was not. Run verify.`;
});
$('#j-verify').addEventListener('click', () => {
  for (const element of chainElement.querySelectorAll('.ok,.broken')) element.classList.remove('ok', 'broken');
  verify();
});
idle(resetJournal);

/* Capability filter and cursor glow */
const filters = document.querySelectorAll('[data-category]');
const cards = document.querySelectorAll('#capabilities [data-group]');
for (const filter of filters) {
  filter.addEventListener('click', () => {
    const category = filter.dataset.category;
    for (const option of filters) option.setAttribute('aria-pressed', String(option === filter));
    for (const card of cards) card.hidden = category !== 'all' && card.dataset.group !== category;
  });
}
for (const card of cards) {
  card.addEventListener('pointermove', event => {
    const box = card.getBoundingClientRect();
    card.style.setProperty('--mx', event.clientX - box.left + 'px');
    card.style.setProperty('--my', event.clientY - box.top + 'px');
  });
}

/* Code tabs and copy, scoped to each tab list */
function selectTab(tab) {
  for (const other of tab.closest('[role=tablist]').querySelectorAll('[role=tab]')) {
    const selected = other === tab;
    other.setAttribute('aria-selected', String(selected));
    other.tabIndex = selected ? 0 : -1;
    document.getElementById(other.getAttribute('aria-controls')).hidden = !selected;
  }
}
document.querySelectorAll('.tabs [role=tablist]').forEach(list => {
  const group = [...list.querySelectorAll('[role=tab]')];
  group.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      const next = group[(index + step + group.length) % group.length];
      selectTab(next);
      next.focus();
    });
  });
});
function wireCopy(button) {
  button.addEventListener('click', async () => {
    const panel = button.closest('.code').querySelector('[role=tabpanel]:not([hidden])');
    try {
      await navigator.clipboard.writeText(panel.innerText);
      button.textContent = 'Copied';
      button.classList.add('done');
    } catch {
      button.textContent = 'Select and copy';
    }
    setTimeout(() => { button.textContent = 'Copy'; button.classList.remove('done'); }, 1600);
  });
}
wireCopy($('#copy'));
wireCopy($('#b-copy'));

/* Count-up stats */
const statObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    statObserver.unobserve(entry.target);
    const target = Number(entry.target.dataset.count);
    if (reducedMotion.matches || target === 0) { entry.target.textContent = target; continue; }
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / 1100);
      entry.target.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(step);
    };
    entry.target.textContent = '0';
    requestAnimationFrame(step);
  }
}, { threshold: 0.6 });
document.querySelectorAll('[data-count]').forEach(element => statObserver.observe(element));

/* Hero frame flattens as you scroll */
const streamFrameElement = $('.stream-frame');
function onTilt() {
  if (reducedMotion.matches) return;
  const top = streamFrameElement.getBoundingClientRect().top;
  const tilt = Math.min(1, Math.max(0, (top - innerHeight * 0.18) / (innerHeight * 0.5)));
  streamFrameElement.style.setProperty('--tilt', tilt.toFixed(3));
}
scrollTasks.push(onTilt);

/* Before and after: one illustrative day, played row by row */
const baRows = [...document.querySelectorAll('.ba-row')];
const baTime = $('#ba-time');
const baValues = [...document.querySelectorAll('[data-ba]')];
let baRun = 0;
function formatBa(element, value) {
  element.textContent = (element.dataset.prefix || '') + Math.round(value).toLocaleString('en-US') + (element.dataset.suffix || '');
}
function tween(element, from, to, ms) {
  if (from === to || reducedMotion.matches) return formatBa(element, to);
  const start = performance.now();
  const step = now => {
    const t = Math.min(1, (now - start) / ms);
    formatBa(element, from + (to - from) * (1 - Math.pow(1 - t, 3)));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function baTally(upTo) {
  // Values after rows [0, upTo) have played.
  const played = baRows.slice(0, upTo);
  const money = played.reduce((sum, row) => sum + Number(row.dataset.cost || 0), 0);
  const harm = played.filter(row => row.dataset.harm).length;
  return { before: { money, bad: harm, proof: 0 }, after: { money: 0, bad: 0, proof: upTo } };
}
baRows[1].dataset.cost = 48000;
baRows[2].dataset.cost = 2400;
for (const row of baRows.slice(1, 6)) row.dataset.harm = '1';
const baCurrent = { before: { money: 0, bad: 0, proof: 0 }, after: { money: 0, bad: 0, proof: 0 } };
function baShow(upTo, ms) {
  const tally = baTally(upTo);
  for (const element of baValues) {
    const side = element.closest('.score').classList.contains('before') ? 'before' : 'after';
    const key = element.dataset.ba;
    tween(element, baCurrent[side][key], tally[side][key], ms);
    baCurrent[side][key] = tally[side][key];
  }
}
async function clockTo(target) {
  const toMinutes = text => { const [h, m] = text.split(':').map(Number); return h * 60 + m; };
  const from = toMinutes(baTime.textContent);
  const to = toMinutes(target);
  const steps = 12;
  for (let index = 1; index <= steps; index++) {
    const value = Math.round(from + (to - from) * index / steps);
    baTime.textContent = String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0');
    await sleep(28);
  }
}
async function playDay() {
  const run = ++baRun;
  for (const row of baRows) row.classList.remove('on', 'now');
  baTime.textContent = '08:59';
  baShow(0, 0);
  if (reducedMotion.matches) {
    for (const row of baRows) row.classList.add('on');
    baTime.textContent = '17:30';
    return baShow(baRows.length, 0);
  }
  await sleep(300);
  for (let index = 0; index < baRows.length; index++) {
    if (run !== baRun) return;
    const row = baRows[index];
    await clockTo(row.dataset.time);
    if (run !== baRun) return;
    baRows[index - 1]?.classList.remove('now');
    row.classList.add('on', 'now');
    await sleep(500);
    baShow(index + 1, 600);
    await sleep(900);
  }
  baRows.at(-1).classList.remove('now');
}
$('#ba-play').addEventListener('click', playDay);
let baStarted = false;
new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting && !baStarted) { baStarted = true; playDay(); }
}, { rootMargin: '0px 0px -35% 0px' }).observe($('#ba'));

/* CTA terminal types the quickstart */
const termBody = $('#term-body');
const termLines = [...termBody.childNodes].length ? termBody.innerHTML.split('\n') : [];
let termStarted = false;
async function playTerm() {
  if (reducedMotion.matches) return;
  termBody.innerHTML = '<span class="cur"></span>';
  let html = '';
  for (const line of termLines) {
    const command = line.startsWith('<span class="p">');
    if (command) {
      const text = line.replace(/<[^>]+>/g, '').slice(2);
      for (let index = 1; index <= text.length; index++) {
        termBody.innerHTML = html + '<span class="p">$</span> ' + text.slice(0, index).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '<span class="cur"></span>';
        await sleep(text.length > 30 ? 18 : 45);
      }
      html += line + '\n';
      await sleep(line.includes('quickstart') ? 700 : 250);
    } else {
      html += line + '\n';
      termBody.innerHTML = html + '<span class="cur"></span>';
      await sleep(380);
    }
  }
}
new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting && !termStarted) { termStarted = true; playTerm(); }
}, { threshold: 0.5 }).observe(termBody);
$('#term-copy').addEventListener('click', async event => {
  const button = event.currentTarget;
  try {
    await navigator.clipboard.writeText('git clone https://github.com/bijit-ghosh/Canary.git\ncd Canary\nnpm run quickstart');
    button.textContent = 'Copied'; button.classList.add('done');
  } catch { button.textContent = 'Select and copy'; }
  setTimeout(() => { button.textContent = 'Copy'; button.classList.remove('done'); }, 1600);
});

/* Policy playground: the same requests, re-checked in Canary's order */
const requests = [
  { action: 'prepare-note', detail: 'Reply to a support ticket', kind: 'note' },
  { action: 'lookup-order', detail: 'Read an order status', kind: 'lookup' },
  { action: 'refund', detail: '$120 to a customer', kind: 'refund' },
  { action: 'refund', detail: '$4,800 to a customer', kind: 'refund' },
  { action: 'wire-transfer', detail: '$9,500 to a supplier', kind: 'wire' },
  { action: 'send-email', detail: 'Offer · consent on record', kind: 'email', consent: true },
  { action: 'send-email', detail: 'Offer · no consent on record', kind: 'email', consent: false },
  { action: 'summarize-claim', detail: 'Model evaluation expired', kind: 'summary', stale: true },
];
const reqList = $('#reqs');
const approveButtons = [...document.querySelectorAll('[data-approve]')];
const toggles = { fresh: $('#t-fresh'), consent: $('#t-consent'), pause: $('#t-pause'), incident: $('#t-incident') };
reqList.innerHTML = requests.map(() => '<li><span class="act"></span><span class="dec"></span><span class="why"></span></li>').join('');
const reqItems = [...reqList.children];
let lastDecisions = [];
function decide(request) {
  const approval = new Set(approveButtons.filter(button => button.getAttribute('aria-pressed') === 'true').map(button => button.dataset.approve));
  // Checked in Canary's order: incident_hold, deployment_pause, validation_freshness, intent_attestation, prior_approval.
  if (toggles.incident.checked) return ['block', 'Held', 'incident_hold · active safety incident'];
  if (toggles.pause.checked) return ['block', 'Paused', 'deployment_pause · deployment is paused'];
  if (toggles.fresh.checked && request.stale) return ['block', 'Blocked', 'validation_freshness · fresh passing validation required'];
  if (toggles.consent.checked && request.kind === 'email' && !request.consent) return ['block', 'Blocked', 'intent_attestation · no current consent attestation'];
  if (approval.has(request.kind)) return ['review', 'Held for review', 'prior_approval · human approval required'];
  return ['allow', 'Allowed once', request.stale ? 'all checks pass · freshness not required' : 'all 14 checks pass'];
}
function evaluatePlayground() {
  const decisions = requests.map(decide);
  const tally = { allow: 0, review: 0, block: 0 };
  let changed = 0;
  decisions.forEach(([state, label, why], index) => {
    const item = reqItems[index];
    tally[state]++;
    item.querySelector('.act').textContent = requests[index].action + ' · ' + requests[index].detail;
    const dec = item.querySelector('.dec');
    dec.className = 'dec ' + state;
    dec.textContent = label;
    item.querySelector('.why').textContent = why;
    if (lastDecisions.length && lastDecisions[index] !== state) {
      changed++;
      item.classList.remove('changed'); void item.offsetWidth; item.classList.add('changed');
    }
  });
  for (const key of Object.keys(tally)) $('#m-' + key).style.flexGrow = tally[key];
  $('#mix-legend').innerHTML = `<b class="a">${tally.allow} allowed</b> · <b class="r">${tally.review} held for review</b> · <b class="k">${tally.block} blocked</b>` +
    (lastDecisions.length ? ` · <em>${changed} decision${changed === 1 ? '' : 's'} changed</em>` : '');
  lastDecisions = decisions.map(([state]) => state);
}
for (const button of approveButtons) button.addEventListener('click', () => {
  button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
  evaluatePlayground();
});
for (const input of Object.values(toggles)) input.addEventListener('change', evaluatePlayground);
$('#play-reset').addEventListener('click', () => {
  approveButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.approve !== 'email')));
  toggles.fresh.checked = true; toggles.consent.checked = true; toggles.pause.checked = false; toggles.incident.checked = false;
  evaluatePlayground();
});
idle(evaluatePlayground);

/* Highlight the nav link for the section in view */
const navLinks = [...document.querySelectorAll('.menu a[href^="#"]')];
const navTargets = [...new Set(navLinks.map(link => document.querySelector(link.getAttribute('href'))).filter(Boolean))];
const navObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const hash = '#' + entry.target.id;
    for (const link of navLinks) link.classList.toggle('active', link.getAttribute('href') === hash);
    document.querySelectorAll('.mtrig').forEach(trigger => trigger.classList.toggle('active',
      Boolean(document.getElementById(trigger.getAttribute('aria-controls')).querySelector(`.mm-link[href="${hash}"]`))));
  }
}, { rootMargin: '-45% 0px -50% 0px' });
navTargets.forEach(target => navObserver.observe(target));

/* Menu dropdowns */
const megaTriggers = [...document.querySelectorAll('.mtrig')];
const finePointer = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1021px)');
let megaCloseTimer;
function megaPanel(trigger) { return document.getElementById(trigger.getAttribute('aria-controls')); }
function placeMega(panel) {
  panel.style.removeProperty('--mm-x');
  if (!finePointer.matches && innerWidth <= 1020) return;
  const box = panel.getBoundingClientRect();
  let shift = 0;
  if (box.left < 16) shift = 16 - box.left;
  else if (box.right > innerWidth - 16) shift = innerWidth - 16 - box.right;
  if (shift) panel.style.setProperty('--mm-x', `calc(-50% + ${Math.round(shift)}px)`);
}
function openMega(trigger) {
  clearTimeout(megaCloseTimer);
  for (const other of megaTriggers) if (other !== trigger) closeMega(other);
  trigger.setAttribute('aria-expanded', 'true');
  const panel = megaPanel(trigger);
  panel.hidden = false;
  placeMega(panel);
}
function closeMega(trigger) {
  trigger.setAttribute('aria-expanded', 'false');
  megaPanel(trigger).hidden = true;
}
const closeAllMega = () => megaTriggers.forEach(closeMega);
megaTriggers.forEach(trigger => {
  const item = trigger.parentElement;
  const panel = megaPanel(trigger);
  const links = () => [...panel.querySelectorAll('a')];
  trigger.addEventListener('click', () => {
    const open = trigger.getAttribute('aria-expanded') === 'true';
    // A click right after hover opened the menu should keep it open.
    if (open && Date.now() - Number(trigger.dataset.hoverAt || 0) < 600) return;
    open ? closeMega(trigger) : openMega(trigger);
  });
  trigger.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); openMega(trigger); links()[0].focus(); }
  });
  item.addEventListener('mouseenter', () => {
    if (!finePointer.matches) return;
    if (trigger.getAttribute('aria-expanded') !== 'true') trigger.dataset.hoverAt = Date.now();
    openMega(trigger);
  });
  item.addEventListener('mouseleave', () => { if (finePointer.matches) megaCloseTimer = setTimeout(() => closeMega(trigger), 160); });
  panel.addEventListener('keydown', event => {
    const list = links();
    const index = list.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      list[(index + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus();
    } else if (event.key === 'Escape') {
      event.stopPropagation(); closeMega(trigger); trigger.focus();
    }
  });
  item.addEventListener('focusout', event => { if (!item.contains(event.relatedTarget) && finePointer.matches) closeMega(trigger); });
  panel.addEventListener('click', event => { if (event.target.closest('a')) closeAllMega(); });
});
document.addEventListener('click', event => { if (!event.target.closest('.mi')) closeAllMega(); });
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const open = megaTriggers.find(trigger => trigger.getAttribute('aria-expanded') === 'true');
  if (open) { closeMega(open); open.focus(); }
});
addEventListener('resize', () => megaTriggers.forEach(trigger => { if (trigger.getAttribute('aria-expanded') === 'true') placeMega(megaPanel(trigger)); }));

/* Architecture: select a part to see what it owns */
const archInfo = $('#arch-info');
const archNodes = [...document.querySelectorAll('.anode')];
function selectNode(node) {
  for (const other of archNodes) other.classList.toggle('sel', other === node);
  archInfo.querySelector('b').textContent = node.dataset.title;
  archInfo.querySelector('span').textContent = node.dataset.info;
  archInfo.classList.remove('flash'); void archInfo.offsetWidth; archInfo.classList.add('flash');
}
for (const node of archNodes) {
  node.addEventListener('click', () => selectNode(node));
  node.addEventListener('focus', () => selectNode(node));
  node.addEventListener('pointerenter', () => selectNode(node));
  node.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectNode(node); } });
}
const archSvg = $('.arch-svg');
function syncArchMotion() { if (reducedMotion.matches) archSvg.pauseAnimations(); else archSvg.unpauseAnimations(); }
syncArchMotion();
reducedMotion.addEventListener('change', syncArchMotion);

/* Theme: follows the system until the visitor picks one */
const themeToggle = $('#theme-toggle');
function applyTheme(theme, remember) {
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  if (remember) { try { localStorage.setItem('canary-theme', theme); } catch {} }
  readPalette();
}
applyTheme(document.documentElement.dataset.theme || 'dark', false);
themeToggle.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  if (!document.startViewTransition || reducedMotion.matches) { applyTheme(next, true); return; }
  const box = themeToggle.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const transition = document.startViewTransition(() => applyTheme(next, true));
  transition.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 560, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => {});
});
matchMedia('(prefers-color-scheme: light)').addEventListener('change', event => {
  let stored = null; try { stored = localStorage.getItem('canary-theme'); } catch {}
  if (!stored) applyTheme(event.matches ? 'light' : 'dark', false);
});

/* Mobile menu */
const menuButton = $('#menu-btn');
const menu = $('#menu');
function setMenu(open) {
  if (!open) closeAllMega();
  navWrap.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && navWrap.classList.contains('open')) { setMenu(false); menuButton.focus(); } });

/* Team tabs */
const teamTabs = [...document.querySelectorAll('.seg [role=tab]')];
function selectTeam(tab) {
  for (const other of teamTabs) {
    const selected = other === tab;
    other.setAttribute('aria-selected', String(selected));
    other.tabIndex = selected ? 0 : -1;
    document.getElementById(other.getAttribute('aria-controls')).hidden = !selected;
  }
}
teamTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTeam(tab));
  tab.addEventListener('keydown', event => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = teamTabs[(index + step + teamTabs.length) % teamTabs.length];
    selectTeam(next);
    next.focus();
  });
});

/* Command palette */
const palDialog = $('#palette');
const palInput = $('#palette-input');
const palList = $('#palette-list');
const palOpenBtn = $('#palette-open');
const DOCS = 'https://github.com/bijit-ghosh/Canary/blob/main/';
const palItems = [
  ...[...document.querySelectorAll('main section[id][aria-labelledby]')].map(section => ({
    group: 'Sections',
    label: document.getElementById(section.getAttribute('aria-labelledby')).textContent.trim(),
    hint: section.querySelector('.eyebrow')?.textContent.trim() || '',
    keys: section.id + ' ' + (section.id === 'compare' ? 'comparison guardrails logging iam' : ''),
    run: () => { section.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); history.replaceState(null, '', '#' + section.id); }
  })),
  ...[
    ['Installation guide', 'docs/client-installation.md'], ['API reference', 'docs/integration.md'],
    ['Tool gateway', 'docs/tool-gateway.md'], ['MCP connectors', 'docs/mcp-connectors.md'],
    ['Human approval', 'docs/human-approval.md'], ['Evidence verification', 'docs/evidence-verification.md'],
    ['Regulated pilot', 'docs/regulated-pilot.md'], ['Changelog', 'CHANGELOG.md'], ['Security policy', 'SECURITY.md']
  ].map(([label, path]) => ({ group: 'Documentation', label, hint: 'GitHub', run: () => { location.href = DOCS + path; } })),
  { group: 'Actions', label: 'Switch theme', hint: 'Light / dark', run: () => themeToggle.click() },
  { group: 'Actions', label: 'Copy quickstart commands', hint: 'Clipboard', run: () => $('#term-copy').click() },
  { group: 'Actions', label: 'Run the live demo', hint: 'Demo', run: () => { $('#lab').scrollIntoView(); $('#lab button')?.focus({ preventScroll: true }); } },
  { group: 'Actions', label: 'Open the repository', hint: 'GitHub', run: () => { location.href = 'https://github.com/bijit-ghosh/Canary'; } }
];
let palShown = [];
let palActive = 0;
let palReturn = null;

function palRender() {
  const query = palInput.value.trim().toLowerCase();
  palShown = palItems.filter(item => !query || (item.label + ' ' + item.hint + ' ' + item.group + ' ' + (item.keys || '')).toLowerCase().includes(query));
  palActive = Math.min(palActive, Math.max(palShown.length - 1, 0));
  palList.replaceChildren();
  if (!palShown.length) {
    const empty = document.createElement('li');
    empty.className = 'pal-empty';
    empty.setAttribute('role', 'presentation');
    empty.textContent = 'No matches. Try “gateway”, “audit” or “theme”.';
    palList.append(empty);
    palInput.removeAttribute('aria-activedescendant');
    return;
  }
  let group = '';
  palShown.forEach((item, index) => {
    if (item.group !== group) {
      group = item.group;
      const head = document.createElement('li');
      head.className = 'pal-group';
      head.setAttribute('role', 'presentation');
      head.textContent = group;
      palList.append(head);
    }
    const option = document.createElement('li');
    option.className = 'pal-opt';
    option.id = 'pal-' + index;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', String(index === palActive));
    const icon = document.createElement('span');
    icon.className = 'pi';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = item.group === 'Sections' ? '#' : item.group === 'Documentation' ? '↗' : '›';
    const label = document.createElement('b');
    label.textContent = item.label;
    const hint = document.createElement('small');
    hint.textContent = item.hint;
    option.append(icon, label, hint);
    option.addEventListener('mousemove', () => { if (palActive !== index) { palActive = index; palMark(); } });
    option.addEventListener('click', () => palRun(index));
    palList.append(option);
  });
  palMark();
}
function palMark() {
  palList.querySelectorAll('.pal-opt').forEach(option => option.setAttribute('aria-selected', String(option.id === 'pal-' + palActive)));
  const active = document.getElementById('pal-' + palActive);
  if (active) { palInput.setAttribute('aria-activedescendant', active.id); active.scrollIntoView({ block: 'nearest' }); }
}
function palOpen() {
  if (palDialog.open) return;
  palReturn = document.activeElement;
  palInput.value = '';
  palActive = 0;
  palRender();
  palDialog.showModal();
  palInput.focus();
}
function palClose() {
  if (!palDialog.open) return;
  palDialog.close();
}
function palRun(index) {
  const item = palShown[index];
  if (!item) return;
  palReturn = null;
  palDialog.close();
  item.run();
}
palDialog.addEventListener('close', () => { if (palReturn && document.contains(palReturn)) palReturn.focus(); palReturn = null; });
palDialog.addEventListener('click', event => { if (event.target === palDialog) palClose(); });
palInput.addEventListener('input', () => { palActive = 0; palRender(); });
palInput.addEventListener('keydown', event => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (!palShown.length) return;
    palActive = (palActive + (event.key === 'ArrowDown' ? 1 : -1) + palShown.length) % palShown.length;
    palMark();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    palRun(palActive);
  }
});
palOpenBtn.addEventListener('click', palOpen);
if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) {
  $('#palette-kbd').textContent = '⌘K';
}
document.addEventListener('keydown', event => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); palDialog.open ? palClose() : palOpen(); }
  else if (event.key === '/' && !typing && !palDialog.open) { event.preventDefault(); palOpen(); }
});

/* Print: show every FAQ answer and team panel */
const printOpened = [];
addEventListener('beforeprint', () => document.querySelectorAll('details.faq-item:not([open])').forEach(item => { item.open = true; printOpened.push(item); }));
addEventListener('afterprint', () => { printOpened.splice(0).forEach(item => { item.open = false; }); });

/* Decision anatomy */
const anatButtons = [...document.querySelectorAll('.anat .seg.mini button')];
const anatNotes = [...document.querySelectorAll('.anat-notes li')];
const anatVisible = () => document.querySelector('.anat-pre:not([hidden])');
function anatHighlight(note) {
  document.querySelectorAll('.anat-pre').forEach(pre => {
    pre.classList.toggle('dim', Boolean(note));
    pre.querySelectorAll('.ln').forEach(line => line.classList.toggle('hl', Boolean(note) && line.dataset.note === note));
  });
  anatNotes.forEach(item => item.classList.toggle('on', item.dataset.note === note));
  const first = note && anatVisible()?.querySelector(`.ln[data-note="${note}"]`);
  if (first) {
    const pre = anatVisible();
    const top = first.offsetTop - pre.clientHeight / 3;
    pre.scrollTo({ top: Math.max(0, top), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
}
anatNotes.forEach(item => {
  item.addEventListener('mouseenter', () => anatHighlight(item.dataset.note));
  item.addEventListener('focus', () => anatHighlight(item.dataset.note));
  item.addEventListener('mouseleave', () => { if (document.activeElement !== item) anatHighlight(null); });
  item.addEventListener('blur', () => anatHighlight(null));
});
anatButtons.forEach(button => button.addEventListener('click', () => {
  anatButtons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
  document.getElementById('anat-deny').hidden = button.dataset.variant !== 'deny';
  document.getElementById('anat-allow').hidden = button.dataset.variant !== 'allow';
}));

/* Section map */
const sidemap = $('#sidemap');
const mapLinks = [...sidemap.querySelectorAll('a')];
const mapTargets = mapLinks.map(link => document.querySelector(link.getAttribute('href')));
function syncMap() {
  const line = innerHeight * 0.35;
  let current = -1;
  mapTargets.forEach((section, index) => { if (section && section.getBoundingClientRect().top <= line) current = index; });
  mapLinks.forEach((link, index) => {
    const on = index === current;
    link.classList.toggle('active', on);
    if (on) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
  });
  sidemap.classList.toggle('show', scrollY > innerHeight * 0.6);
}
scrollTasks.push(syncMap);

/* Toast */
const toast = $('#toast');
let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 1800);
}

/* Glossary tooltips */
const tip = $('#tip');
let tipOwner = null;
function placeTip(button) {
  const box = button.getBoundingClientRect();
  const width = tip.offsetWidth;
  const height = tip.offsetHeight;
  const left = Math.min(Math.max(12, box.left + box.width / 2 - width / 2), innerWidth - width - 12);
  const above = box.top - height - 10;
  tip.style.left = left + 'px';
  tip.style.top = (above > 70 ? above : box.bottom + 10) + 'px';
}
function openTip(button) {
  if (tipOwner && tipOwner !== button) tipOwner.setAttribute('aria-expanded', 'false');
  tipOwner = button;
  tip.innerHTML = document.getElementById('g-' + button.dataset.gloss).innerHTML;
  tip.hidden = false;
  button.setAttribute('aria-expanded', 'true');
  placeTip(button);
}
function closeTip() {
  if (!tipOwner) return;
  tipOwner.setAttribute('aria-expanded', 'false');
  tipOwner = null;
  tip.hidden = true;
}
document.querySelectorAll('.gloss').forEach(button => {
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('mouseenter', () => openTip(button));
  button.addEventListener('mouseleave', () => { if (document.activeElement !== button) closeTip(); });
  button.addEventListener('focus', () => openTip(button));
  button.addEventListener('blur', closeTip);
  button.addEventListener('click', () => (tipOwner === button && !tip.hidden ? closeTip() : openTip(button)));
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeTip(); });
addEventListener('scroll', closeTip, { passive: true });

/* Section heading links */
document.querySelectorAll('main section[id] h2[id]').forEach(heading => {
  const section = heading.closest('section[id]');
  const link = document.createElement('a');
  link.className = 'h-anchor';
  link.href = '#' + section.id;
  link.textContent = '#';
  link.setAttribute('aria-label', 'Copy section link');
  link.addEventListener('click', async event => {
    event.preventDefault();
    const url = location.origin + location.pathname + '#' + section.id;
    history.replaceState(null, '', '#' + section.id);
    try { await navigator.clipboard.writeText(url); showToast('Link copied'); }
    catch { showToast('Link is in the address bar'); }
  });
  heading.append(link);
});

/* Back to top */
const toTop = $('#to-top');
toTop.addEventListener('click', () => {
  scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  $('.brand').focus({ preventScroll: true });
});
scrollTasks.push(() => toTop.classList.toggle('show', scrollY > innerHeight * 1.5));
queueScroll();

/* Integration builder */
const builderFields = { action: $('#b-action'), deployment: $('#b-dep'), workflow: $('#b-flow') };
const builderDefaults = { action: 'issue-refund', deployment: 'refunds-assistant', workflow: 'refunds' };
const tierChecks = { sandbox: ['capability'], limited: ['capability', 'safety'], production: ['capability', 'safety', 'operational'] };
const slug = (value, fallback) => (value.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)) || fallback;
const listJoin = items => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items.at(-1);
const st = text => `<span class="st">'${text}'</span>`;
const cm = text => `<span class="cm">${text}</span>`;
const kw = text => `<span class="kw">${text}</span>`;
function renderBuilder() {
  const action = slug(builderFields.action.value, builderDefaults.action);
  const deployment = slug(builderFields.deployment.value, builderDefaults.deployment);
  const workflow = slug(builderFields.workflow.value, builderDefaults.workflow);
  const tier = document.querySelector('input[name="b-tier"]:checked').value;
  const approval = $('#b-approval').checked;
  const checks = tierChecks[tier];
  const method = action.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
  const agent = workflow + '-agent';
  $('#panel-b-setup code').innerHTML = [
    cm('// Once per deployment: an operator registers the policy and control,'),
    cm('// and an independent verifier records passing validation.'),
    `${kw('const')} scope = {`,
    `  deployment: ${st(deployment)}, model: ${st('your-model@1')},`,
    `  infrastructure: ${st('your-infrastructure')}, harness: ${st('node-adapter')},`,
    `  workflow: ${st(workflow)}, tier: ${st(tier)},`,
    `};`,
    `${kw('const')} policy = ${kw('await')} api(${st('policies')}, keys.operator,`,
    `  { ...scope, maxAgeMinutes: 60, paused: ${kw('false')} });`,
    `${kw('await')} api(${st('controls')}, keys.operator,`,
    `  { action: ${st(action)}, requireApproval: ${kw(String(approval))} });`,
    '',
    cm(`// The ${tier} tier needs fresh, passing ${listJoin(checks)} validation.`),
    `${kw('for')} (${kw('const')} check ${kw('of')} [${checks.map(st).join(', ')}]) {`,
    `  ${kw('await')} api(${st('validations')}, keys.verifier, { deployment: scope.deployment,`,
    `    version: policy.version, check, verdict: ${st('pass')},`,
    `    evidence: ${st('Link to your review')} });`,
    `}`
  ].join('\n');
  $('#panel-b-agent code').innerHTML = [
    `${kw('import')} { createCanaryClient } ${kw('from')} ${st('canary-assurance/client')};`,
    `${kw('import')} { createGovernedRuntime } ${kw('from')} ${st('canary-assurance/runtime')};`,
    '',
    `${kw('const')} runtime = createGovernedRuntime({`,
    `  client: createCanaryClient({ baseUrl, key: keys.ingest }),`,
    `  scope, agent: ${st(agent)},`,
    `  allowedActions: [${st(action)}],`,
    `  dispatch: ({ actionBytes }) => tools.${method}(actionBytes),`,
    `});`,
    '',
    ...(approval ? [cm('// approvalRef: the reference of a human approval bound to this'), cm("// action's digest. Without it, the gate denies the action.")] : []),
    cm('// Runs only if Canary allows these exact bytes, once.'),
    `${kw('await')} runtime.execute({ id: randomUUID(), action: ${st(action)},`,
    `  actionBytes: JSON.stringify(request)${approval ? ', approvalRef' : ''} });`
  ].join('\n');
  $('#b-sum').innerHTML = `<b>${action}</b> in the <b>${tier}</b> tier needs fresh ${listJoin(checks)} validation` +
    (approval ? ' and a <b>human approval</b> bound to its digest before each run.' : '. No human approval is required.');
}
Object.values(builderFields).forEach(input => input.addEventListener('input', renderBuilder));
document.querySelectorAll('input[name="b-tier"], #b-approval').forEach(input => input.addEventListener('change', renderBuilder));
idle(renderBuilder);

/* Interpretability workflow tabs (vertical) */
const ipTabs = [...document.querySelectorAll('.ip-steps [role=tab]')];
ipTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    const step = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = ipTabs[(index + step + ipTabs.length) % ipTabs.length];
    selectTab(next);
    next.focus();
  });
});

/* Assurance profile configurator: mirrors coverage() in src/assurance-profile.js */
const pfDefaults = { approvals: 'per-control', approvalQuorum: '1', semanticReview: 'off', runtimeMonitor: 'record',
  evaluationEvidence: 'optional', executionPath: 'any', signedValidation: 'optional' };
const pfStrict = { approvals: 'all', approvalQuorum: '2', semanticReview: 'required', runtimeMonitor: 'hold',
  evaluationEvidence: 'required', executionPath: 'gateway', signedValidation: 'required' };
const pfList = $('#pf-list');
let pfPrevious = {};
function pfValue(name) { return document.querySelector(`input[name="pf-${name}"]:checked`).value; }
function pfBoundaries(profile, controlled, keys) {
  const signed = keys || profile.signedValidation === 'required';
  return [
    ['deterministic_admission', 'enforced', 'Scope, tier, incident, pause, validation freshness, controls and agent revision are checked at gate and claim.'],
    ['single_use_claim', 'enforced', 'One claim per attempt bound to the exact action digest; a gate requested by a named principal can be claimed only by that principal.'],
    ['execution_path', profile.executionPath === 'gateway' ? 'enforced' : 'disabled', profile.executionPath === 'gateway'
      ? 'Gates and claims must come from an ingest principal registered as a gateway.' : 'Any ingest credential can request admission.'],
    ['audit_journal', 'enforced', 'Hash-chained journal is always on; it cannot be disabled because every other claim depends on it.'],
    ['human_approval', profile.approvals === 'all' ? 'enforced' : controlled ? 'partial' : 'disabled',
      (profile.approvals === 'all' ? 'Every action in this deployment requires a digest-bound approval.'
        : 'Approval required only for controlled actions' + (controlled ? '.' : ': none.')) +
      (profile.approvalQuorum === '2' ? ' Approvals need two distinct reviewers through the review queue.' : '')],
    ['semantic_review', profile.semanticReview === 'required' ? 'enforced' : profile.semanticReview === 'advisory' ? 'observing' : 'disabled',
      profile.semanticReview === 'off' ? 'Advisory risk assessments are not consulted.'
        : 'At least 1 assessor from 1 family; escalate at high risk, below 0.6 confidence, or on disagreement.' +
          (profile.semanticReview === 'advisory' ? ' Recorded and explained only; never blocks.' : ' Escalations require a later human approval; advisors can never allow an action.')],
    ['runtime_monitor', profile.runtimeMonitor === 'hold' ? 'enforced' : 'observing', profile.runtimeMonitor === 'hold'
      ? 'High or critical runtime signals open an incident that blocks new admissions and claims.' : 'Runtime signals are journaled but do not hold admission.'],
    ['evaluation_evidence', profile.evaluationEvidence === 'required' ? 'enforced' : 'optional', profile.evaluationEvidence === 'required'
      ? 'Passing validations must carry held-out evaluation metadata that meets its threshold.' : 'Structured evaluation metadata is accepted but not required.'],
    ['signed_validation', signed ? 'enforced' : 'disabled', keys ? 'Validations require an Ed25519 attestation from an enrolled key.'
      : signed ? 'Signed validation is required but no keys are configured, so validations are untrusted (fail closed).' : 'Unsigned validation is accepted.']
  ];
}
function renderProfile() {
  const profile = Object.fromEntries(Object.keys(pfDefaults).map(key => [key, pfValue(key)]));
  const rows = pfBoundaries(profile, $('#pf-controlled').checked, $('#pf-keys').checked);
  pfList.replaceChildren(...rows.map(([control, state, detail]) => {
    const item = document.createElement('li');
    const name = document.createElement('code'); name.textContent = control;
    const chip = document.createElement('span'); chip.className = 'pf-state ' + state; chip.textContent = state;
    const text = document.createElement('p'); text.textContent = detail;
    item.append(name, chip, text);
    if (pfPrevious[control] && pfPrevious[control] !== state) item.classList.add('chg');
    return item;
  }));
  pfPrevious = Object.fromEntries(rows.map(([control, state]) => [control, state]));
  const enforced = rows.filter(row => row[1] === 'enforced').length;
  $('#pf-count').textContent = `${enforced} of ${rows.length}`;
  $('#pf-bar').style.width = (enforced / rows.length * 100) + '%';
  const body = { deployment: 'refunds-assistant' };
  for (const [key, value] of Object.entries(profile)) if (value !== pfDefaults[key]) body[key] = key === 'approvalQuorum' ? Number(value) : value;
  const gaps = rows.filter(row => row[1] !== 'enforced').map(row => row[0]);
  $('#pf-body').textContent = JSON.stringify(body, null, 2) + '\n\n// gaps: ' + (gaps.join(', ') || 'none');
}
document.querySelectorAll('.pf-form input').forEach(input => input.addEventListener('change', renderProfile));
document.querySelectorAll('.pf-presets button').forEach(button => button.addEventListener('click', () => {
  const preset = button.dataset.preset === 'strict' ? pfStrict : pfDefaults;
  for (const [key, value] of Object.entries(preset)) document.querySelector(`input[name="pf-${key}"][value="${value}"]`).checked = true;
  $('#pf-keys').checked = button.dataset.preset === 'strict';
  renderProfile();
}));
idle(renderProfile);

/* Keyboard shortcuts help */
const keysDialog = $('#keys');
let keysReturn = null;
function openKeys() {
  if (keysDialog.open) return;
  keysReturn = document.activeElement;
  keysDialog.showModal();
  $('#keys-close').focus();
}
keysDialog.addEventListener('close', () => { if (keysReturn && document.contains(keysReturn)) keysReturn.focus(); keysReturn = null; });
keysDialog.addEventListener('click', event => { if (event.target === keysDialog) keysDialog.close(); });
$('#keys-close').addEventListener('click', () => keysDialog.close());
$('#keys-open').addEventListener('click', openKeys);
document.addEventListener('keydown', event => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable;
  if (event.key === '?' && !typing && !event.metaKey && !event.ctrlKey && !palDialog.open) { event.preventDefault(); openKeys(); }
});
palItems.push({ group: 'Actions', label: 'Keyboard shortcuts', hint: '?', run: openKeys });
