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
