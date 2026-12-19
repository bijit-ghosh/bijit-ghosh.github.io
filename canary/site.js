const form = document.querySelector('#workspace-form');
const input = document.querySelector('#workspace-url');
const message = document.querySelector('#workspace-message');
form.querySelector('button').disabled = false;

form.addEventListener('submit', event => {
  event.preventDefault();
  let workspace;
  try {
    workspace = new URL(input.value.trim());
  } catch {
    message.textContent = 'Enter the full workspace URL, including https://.';
    return;
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(workspace.hostname);
  if ((workspace.protocol !== 'https:' && !(local && workspace.protocol === 'http:')) ||
      workspace.username || workspace.password || workspace.search || workspace.hash) {
    message.textContent = 'Use an HTTPS workspace URL without credentials, query parameters, or a fragment. HTTP is available for localhost.';
    return;
  }
  if (workspace.origin === window.location.origin && workspace.pathname.replace(/\/$/, '') === '/canary') {
    message.textContent = 'Use the dashboard address provided by your administrator.';
    return;
  }
  window.location.assign(workspace.href);
});

const scenarios = {
  support: ['Prepare a support note', 'Policy and evidence pass', 'Issues a single-use authorization',
    'Saves the note', 'Returns the outcome', 'allow', 'Allowed', 'Journal records the decision, claim, and outcome.'],
  refund: ['Issue a high-value refund', 'Human review required', 'Shows the amount, impact, and rollback plan',
    'Waits for approval', 'No refund has been issued', 'review', 'Pending review', 'The review request appears in the operator queue.'],
  evidence: ['Use a model with expired evidence', 'Required evaluation has expired', 'Refuses execution authorization',
    'Receives no request', 'The action is blocked', 'block', 'Blocked', 'Journal records which evidence needs renewal.'],
  hold: ['Send a tool request during a hold', 'Deployment hold is active', 'Refuses a new execution claim',
    'Receives no request', 'Waits for incident resolution', 'block', 'Held', 'Operators can record containment and verifiers can review recovery.'],
};
const flow = document.querySelector('#decision-flow');
const badge = document.querySelector('#decision-badge');
const scenarioButtons = document.querySelectorAll('[data-scenario]');
const fields = ['request-title', 'decision-title', 'decision-detail', 'outcome-title', 'outcome-detail']
  .map(id => document.getElementById(id));
let flowAnimation;
for (const button of scenarioButtons) {
  button.addEventListener('click', () => {
    const values = scenarios[button.dataset.scenario];
    for (const option of scenarioButtons) option.setAttribute('aria-pressed', String(option === button));
    fields.forEach((element, index) => { element.textContent = values[index]; });
    flow.dataset.state = values[5];
    badge.dataset.state = values[5];
    badge.textContent = values[6];
    document.querySelector('#evidence-detail').textContent = values[7];
    flow.classList.remove('is-running');
    cancelAnimationFrame(flowAnimation);
    flowAnimation = requestAnimationFrame(() => {
      flowAnimation = requestAnimationFrame(() => flow.classList.add('is-running'));
    });
  });
}

const filters = document.querySelectorAll('[data-category]');
const cards = document.querySelectorAll('#capabilities [data-group]');
for (const filter of filters) {
  filter.addEventListener('click', () => {
    const category = filter.dataset.category;
    for (const option of filters) option.setAttribute('aria-pressed', String(option === filter));
    for (const card of cards) card.hidden = category !== 'all' && card.dataset.group !== category;
  });
}

const canvas = document.querySelector('#signal-field');
const context = canvas.getContext('2d');
if (context) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const particles = Array.from({ length: 72 }, (_, index) => ({
    phase: (index * .61803398875) % 1,
    layer: index % 3,
    offset: Math.sin(index * 12.9) * 29,
  }));
  let frame;
  let visible = true;
  function paint(time) {
    const { width, height } = canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 2);
    const pixelWidth = Math.round(width * scale);
    const pixelHeight = Math.round(height * scale);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    const colors = ['#baa0ff', '#ffe18b', '#8fe4d3'];
    for (const particle of particles) {
      const phase = (particle.phase + time * (.000055 + particle.layer * .000019)) % 1;
      const x = width * phase;
      const wave = Math.sin(phase * Math.PI * 2 + particle.layer) * height * .13;
      const y = height * (.42 + particle.layer * .15) + wave + particle.offset;
      context.globalAlpha = Math.sin(phase * Math.PI) * .54;
      context.fillStyle = colors[particle.layer];
      context.beginPath();
      context.arc(x, y, particle.layer === 1 ? 1.8 : 1.2, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }
  function tick(time) {
    paint(time);
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (document.hidden || !visible) return;
    if (reducedMotion.matches) paint(0);
    else frame = requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  reducedMotion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('resize', () => { if (reducedMotion.matches && visible) paint(0); });
  sync();
}
