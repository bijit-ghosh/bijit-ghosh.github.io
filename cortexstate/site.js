'use strict';
const menuButton = document.querySelector('.menu-toggle');
const menu = document.querySelector('#navigation');
if (menuButton && menu) {
  menuButton.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('open', open);
  });
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    menuButton.setAttribute('aria-expanded', 'false');
    menu.classList.remove('open');
  }));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      menuButton.setAttribute('aria-expanded', 'false');
      menu.classList.remove('open');
      menuButton.focus();
    }
  });
}
document.querySelectorAll('[data-copy]').forEach(button => {
  const initial = button.textContent;
  button.addEventListener('click', async () => {
    const source = document.getElementById(button.dataset.copy);
    if (!source) return;
    const status = document.getElementById('copy-status');
    try {
      await navigator.clipboard.writeText(source.textContent);
      button.textContent = 'Copied';
      if (status) status.textContent = 'Copied to clipboard.';
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(source);
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = 'Selected';
      if (status) status.textContent = 'Clipboard unavailable. Text selected; copy it with your keyboard.';
    }
    setTimeout(() => { button.textContent = initial; }, 2200);
  });
});
function tabKeys(buttons, select) {
  buttons.forEach((button, index) => button.addEventListener('keydown', event => {
    let target;
    if (event.key === 'ArrowRight') target = (index + 1) % buttons.length;
    if (event.key === 'ArrowLeft') target = (index - 1 + buttons.length) % buttons.length;
    if (event.key === 'Home') target = 0;
    if (event.key === 'End') target = buttons.length - 1;
    if (target === undefined) return;
    event.preventDefault();
    select(buttons[target]);
    buttons[target].focus();
  }));
}
const illustrations = {
  remember: ['Confirmed fact', 'revision 1', 'Use Python 3.12 for this project.', 'Source: maintainer-confirmed', 'A confirmed fact carries its source and revision.'],
  recall: ['Scoped retrieval', 'revision 1', 'Use Python 3.12 for this project.', 'Scope: demo / coding-agent', 'Retrieve relevant context within the request’s scope. This example illustrates the result; it does not run a search engine.'],
  correct: ['Corrected fact', 'revision 2', 'Use Python 3.13 for this project.', 'Source: maintainer correction', 'A revision-checked update changes the active fact. Previous versions remain inspectable until deletion.'],
  forget: ['Record removed', 'no active record', 'Some context should be left behind.', 'Explicit deletion', 'Deletion removes the current memory, its revision history, and replay receipts. Backups and logs need their own retention policy.']
};
document.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', () => {
  const value = illustrations[button.dataset.action];
  if (!value) return;
  document.querySelectorAll('[data-action]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  ['record-state', 'record-revision', 'record-text', 'record-source', 'memory-caption'].forEach((id, i) => { document.getElementById(id).textContent = value[i]; });
}));
const snippets = {
  python: `from cortexstate import Memory, Scope\n\nmemory = Memory("agent-memory.db")\nscope = Scope("my-team", "me", "assistant")\n\nmemory.add(\n    "Use Python 3.12 for this project",\n    scope=scope,\n    metadata={"source": "maintainer-confirmed"},\n)\n\ncontext = memory.context(\n    "project runtime", scope=scope,\n    max_chars=1200,\n)`,
  javascript: `// From the cloned CortexState repository\nimport {CortexState} from './sdk/javascript/index.mjs';\n\nconst memory = new CortexState({\n  apiKey: process.env.CORTEXSTATE_API_KEY\n});\n\nconst facts = await memory.call('search', {\n  scope: {user: 'me', agent: 'assistant'},\n  query: 'project runtime',\n  limit: 5\n});\n\n// The private HTTP service must be configured.\nconsole.log(facts);`
};
const codeButtons = Array.from(document.querySelectorAll('[data-language]'));
function selectCode(button) {
  const language = button.dataset.language;
  if (!snippets[language]) return;
  codeButtons.forEach(b => { const chosen = b === button; b.setAttribute('aria-selected', String(chosen)); b.tabIndex = chosen ? 0 : -1; });
  document.getElementById('sdk-code').textContent = snippets[language];
  document.getElementById('sdk-panel').setAttribute('aria-labelledby', button.id);
}
codeButtons.forEach(button => button.addEventListener('click', () => selectCode(button)));
tabKeys(codeButtons, selectCode);

const reducedVisualMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.remove('reveal-pending'); revealObserver.unobserve(entry.target); }
  }), {threshold: 0.08});
  document.querySelectorAll('.capability,.memory-features article,.context-observatory,.architecture-grid').forEach(element => {
    element.classList.add('motion-reveal');
    if (!reducedVisualMotion.matches) { element.classList.add('reveal-pending'); revealObserver.observe(element); }
  });
  const motionObserver = new IntersectionObserver(entries => entries.forEach(entry => entry.target.classList.toggle('motion-offscreen', !entry.isIntersecting)));
  document.querySelectorAll('.factory-console,.context-map,.memory-studio').forEach(element => motionObserver.observe(element));
}

const contextStories = {
  coding: ['project / coding-agent','What should the next change remember?','Load confirmed runtime requirements, repository decisions, and reviewed lessons from earlier runs.','Repository facts','Architecture decisions','Task context','Reviewed lessons'],
  personal: ['user / personal-assistant','What has changed since the last conversation?','Recall confirmed preferences, revise outdated facts, and keep another user’s context outside this scope.','Confirmed preferences','Revision history','Relevant context','Reviewed routines'],
  enterprise: ['tenant / team-agent','Which evidence supports this decision?','Retrieve scoped operational knowledge with source metadata. Keep proposed lessons behind your evaluation and approval process.','Operational facts','Decision records','Scoped evidence','Approved procedures']
};
document.querySelectorAll('[data-context]').forEach(button => button.addEventListener('click', () => {
  const values = contextStories[button.dataset.context];
  document.querySelectorAll('[data-context]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
  ['context-scope','context-question','context-answer','map-source','map-history','map-query','map-lesson'].forEach((id,index) => { document.getElementById(id).textContent = values[index]; });
}));
const contextMotionButton = document.getElementById('context-motion');
let contextMotionPaused = reducedVisualMotion.matches;
function updateContextMotion() {
  document.body.classList.toggle('cortex-motion-paused', contextMotionPaused || document.hidden);
  contextMotionButton.textContent = contextMotionPaused ? 'Play motion' : 'Pause motion';
  contextMotionButton.setAttribute('aria-pressed', String(contextMotionPaused));
}
contextMotionButton.addEventListener('click', () => { contextMotionPaused = !contextMotionPaused; updateContextMotion(); });
reducedVisualMotion.addEventListener('change', event => { contextMotionPaused = event.matches; updateContextMotion(); });
document.addEventListener('visibilitychange', updateContextMotion);
updateContextMotion();

const atlas = document.querySelector('.memory-atlas');
const atlasToggle = document.getElementById('atlas-motion');
let atlasPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function syncAtlasMotion() {
 atlas.classList.toggle('is-paused', atlasPaused || document.hidden);
 atlasToggle.textContent = atlasPaused ? 'Play' : 'Pause';
 atlasToggle.setAttribute('aria-pressed', String(atlasPaused));
}
document.querySelectorAll('[data-atlas]').forEach(button => button.addEventListener('click', () => {
 document.querySelectorAll('[data-atlas]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
 atlas.dataset.view = button.dataset.atlas;
 document.getElementById('atlas-explanation').textContent = ({
 ingest: 'Ingest context with its scope, source, and revision.',
 retrieve: 'Retrieve relevant facts within a bounded context budget.',
 learn: 'Evaluate candidate lessons. Approve what the next run can reuse.'
 })[button.dataset.atlas];
}));
atlasToggle.addEventListener('click', () => {atlasPaused = !atlasPaused;syncAtlasMotion();});
document.addEventListener('visibilitychange',syncAtlasMotion);
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', event => {atlasPaused=event.matches;syncAtlasMotion();});
syncAtlasMotion();
