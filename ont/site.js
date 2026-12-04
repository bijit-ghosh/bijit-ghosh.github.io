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
const stages = {
  triage: ['Define the work', 'A purpose before a process.', 'Capture the task, its constraints, and who owns the outcome before work enters the factory.', 'work-order.json', 'Intent · scope · accountable owner'],
  spec: ['Make acceptance explicit', 'Agree what a good change means.', 'Record requirements and acceptance criteria. Use the specification gate to make the next step reviewable.', 'specification.md', 'Requirements · acceptance checks · approval'],
  build: ['Bound the execution', 'Give the worker a clear contract.', 'A configured worker claims the task and returns artifacts. Execution permissions stay separate from workflow control.', 'change.patch', 'Configured runner · worker lease · artifacts'],
  review: ['Inspect the change', 'Review evidence before delivery.', 'Bring the proposed change and its artifacts to the review checkpoint. Approve, reject, or request another iteration.', 'review-record.json', 'Proposed change · reviewer decision'],
  verify: ['Check the outcome', 'Close with evidence, not a guess.', 'Record verification results against the agreed criteria. Integration setup determines which checks run in your environment.', 'verification.json', 'Acceptance outcome · artifact hashes · provenance']
};
const stageButtons = Array.from(document.querySelectorAll('[data-stage]'));
function selectStage(button) {
  const stage = stages[button.dataset.stage];
  if (!stage) return;
  stageButtons.forEach(b => { const chosen = b === button; b.setAttribute('aria-selected', String(chosen)); b.tabIndex = chosen ? 0 : -1; });
  ['stage-kicker', 'stage-title', 'stage-description', 'artifact-name', 'artifact-detail'].forEach((id, i) => { document.getElementById(id).textContent = stage[i]; });
  document.getElementById('stage-panel').setAttribute('aria-labelledby', button.id);
}
stageButtons.forEach(button => button.addEventListener('click', () => selectStage(button)));
tabKeys(stageButtons, selectStage);
const layers = {
  access: ['Access & delivery', 'Connect the operator console and delivery interfaces. Optional adapters support explicit draft PRs and allowlisted deployment actions.'],
  policy: ['Orchestration & policy', 'Move work through defined stages, approval checkpoints, cancellation, and worker lease boundaries.'],
  learning: ['Evaluation & learning', 'Compare candidate behavior with a baseline using paired holdout evaluation and recorded outcome evidence.'],
  inference: ['Inference', 'Connect your configured provider and compatible harness. Keep model execution separate from the control plane.'],
  compute: ['Compute', 'Use worker execution interfaces and optional container verification. Native planning supports resource-fit and bounded capacity recommendations.'],
  context: ['Data & context', 'Preserve work orders, configuration snapshots, run records, and artifact hashes. Context adapters retrieve scoped caller-supplied embeddings.'],
  definitions: ['Factory definitions', 'Version the workflow and configuration that describe how work should move through the factory.']
};
document.querySelectorAll('[data-layer]').forEach(button => button.addEventListener('click', () => {
  const layer = layers[button.dataset.layer];
  document.querySelectorAll('[data-layer]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  document.getElementById('layer-label').textContent = layer[0];
  document.getElementById('layer-description').textContent = layer[1];
}));

const walkthrough = document.querySelector('.factory-console');
const motionToggle = document.getElementById('motion-toggle');
if (walkthrough && motionToggle) {
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motionPreference.matches;
  let timer = null;
  let step = 0;
  const phases = ['Triage', 'Spec', 'Build', 'Review', 'Verify'];
  const traces = [
    'Reading the work order and its execution constraints',
    'Recording acceptance criteria and required approvals',
    'Collecting patch, test, and risk-review artifacts',
    'Waiting for the reviewer to inspect the proposed change',
    'Recording acceptance checks and evidence for the next run'
  ];
  function renderRun(index) {
    step = index;
    walkthrough.dataset.step = String(step);
    document.getElementById('run-phase').textContent = phases[step];
    document.getElementById('trace-line').textContent = traces[step];
    document.getElementById('trace-artifact').textContent = stages[Object.keys(stages)[step]][3];
    document.getElementById('walkthrough-status').textContent = phases[step] + ' · ' + stages[Object.keys(stages)[step]][0].toLowerCase();
    walkthrough.querySelector('.run-progress > span').style.width = ((step + 1) * 20) + '%';
    walkthrough.querySelectorAll('[data-evidence]').forEach(item => item.classList.toggle('is-ready', Number(item.dataset.evidence) <= step));
    selectStage(stageButtons[step]);
  }
  function syncMotion() {
    clearInterval(timer);
    timer = null;
    walkthrough.classList.toggle('is-paused', paused || document.hidden);
    motionToggle.textContent = paused ? 'Play animation' : 'Pause animation';
    motionToggle.setAttribute('aria-pressed', String(paused));
    if (!paused && !document.hidden) timer = setInterval(() => {
      // Do not move a tab while someone is reading it with the keyboard.
      if (!document.querySelector('.workbench').contains(document.activeElement)) renderRun((step + 1) % phases.length);
    }, 4200);
  }
  motionToggle.addEventListener('click', () => { paused = !paused; syncMotion(); });
  stageButtons.forEach((button, index) => button.addEventListener('click', () => { renderRun(index); paused = true; syncMotion(); }));
  motionPreference.addEventListener('change', event => { paused = event.matches; syncMotion(); });
  document.addEventListener('visibilitychange', syncMotion);
  renderRun(0);
  syncMotion();
}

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

const scenarioData = {
  inference: ['Improve inference resilience','Add bounded retries. Preserve latency and cancellation behavior.',['Implementation','Test coverage','Risk review'],['Bounded retry patch','Timeout & cancellation','Permissions & failure paths']],
  delivery: ['Prepare a reviewed software change','Implement the agreed change. Keep the patch, tests, and approval together.',['Change worker','Test worker','Review worker'],['Scoped implementation','Acceptance scenarios','Change evidence']],
  infra: ['Plan an infrastructure change','Propose a configuration update. Check resource fit and rollback requirements.',['Configuration worker','Validation worker','Policy reviewer'],['Versioned configuration','Resource-fit evidence','Approval & rollback plan']]
};
document.querySelectorAll('[data-scenario]').forEach(button => button.addEventListener('click', () => {
  const value = scenarioData[button.dataset.scenario];
  document.querySelectorAll('[data-scenario]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
  document.getElementById('scenario-title').textContent = value[0];
  document.querySelector('.mission-active').textContent = value[0];
  const intent = document.getElementById('scenario-intent');
  intent.replaceChildren();
  const label = document.createElement('span'); label.textContent = 'Intent';
  intent.append(label, document.createTextNode(value[1]));
  document.querySelectorAll('.agent-node>span').forEach((node,index) => {
    node.replaceChildren(document.createTextNode(value[2][index]));
    const detail = document.createElement('small'); detail.textContent = value[3][index]; node.append(detail);
  });
}));

const capabilityMotionButton = document.getElementById('capability-motion');
const capabilityDiagrams = Array.from(document.querySelectorAll('.feature-illustration'));
if (capabilityMotionButton && capabilityDiagrams.length) {
 const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
 let userPaused = preference.matches;
 let step = 0;
 let diagramTimer = null;
 const visible = new Set(capabilityDiagrams);
 const stories = [
  ['Work order defines the task','Implementation produces artifacts','Checks evaluate the change','Review decides the next step'],
  ['Capture configuration provenance','Link artifacts to the run','Record verification evidence','Keep commit and artifact hashes'],
  ['Accept the scoped work contract','Run inside execution boundaries','Enforce lease and resource limits','Return artifacts for inspection'],
  ['Keep a versioned baseline','Evaluate the candidate on holdout tasks','Review quality and safety outcomes','Approve or revise the proposed change']
 ];
 function drawDiagrams() {
  capabilityDiagrams.forEach((diagram,index) => {
   diagram.dataset.frame = String(step);
   const boxes = Array.from(diagram.querySelectorAll('.fg-box'));
   boxes.forEach((box,i) => box.classList.toggle('diagram-active', i === step % boxes.length));
   diagram.querySelector('.illustration-note').textContent = stories[index][step];
   diagram.querySelector('.diagram-progress span').style.width = ((step+1)*25)+'%';
  });
 }
 function syncDiagrams() {
  clearInterval(diagramTimer);
  diagramTimer = null;
  const paused = userPaused || document.hidden;
  capabilityMotionButton.textContent = userPaused ? 'Play diagrams' : 'Pause diagrams';
  capabilityMotionButton.setAttribute('aria-pressed',String(userPaused));
  capabilityDiagrams.forEach(diagram=>diagram.classList.toggle('diagrams-paused',paused));
  if (!paused && visible.size) diagramTimer=setInterval(()=>{step=(step+1)%4;drawDiagrams();},2400);
 }
 capabilityMotionButton.addEventListener('click',()=>{userPaused=!userPaused;syncDiagrams();});
 preference.addEventListener('change',event=>{userPaused=event.matches;syncDiagrams();});
 document.addEventListener('visibilitychange',syncDiagrams);
 if ('IntersectionObserver' in window) {
  const observer=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{
    if(entry.isIntersecting)visible.add(entry.target);else visible.delete(entry.target);
    entry.target.classList.toggle('diagram-outside',!entry.isIntersecting);
   });
   syncDiagrams();
  },{threshold:0.05});
  capabilityDiagrams.forEach(diagram=>observer.observe(diagram));
 }
 drawDiagrams();
 syncDiagrams();
}
