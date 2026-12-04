const titles = {graph: 'Graph', 'what-how': 'What–How', unlead: 'Unlead'};
const cards = [...document.querySelectorAll('.card')];
const choice = document.querySelector('#install-choice');
const panel = document.querySelector('#example');
const example = document.querySelector('.plugin-example');

function selectPlugin(id, announce = true) {
  cards.forEach(card => {
    const active = card.dataset.plugin === id;
    card.setAttribute('aria-pressed', String(active));
    card.querySelector('.card-action').textContent = active ? 'Selected' : 'Example';
  });
  choice.value = id;
  document.querySelector('#install-command').textContent = 'claude plugin install ' + id + '@rkmax-claude-plugins';
  document.querySelector('#install-command + button').textContent = 'Copy';
  document.querySelector('#example-title').textContent = titles[id];
  panel.dataset.plugin = id;
  window.renderPluginExample(example, id, titles[id]);
  if (announce) document.querySelector('#selection-status').textContent = titles[id] + ' example shown below the plugin choices.';
}
cards.forEach(card => card.addEventListener('click', () => selectPlugin(card.dataset.plugin)));
choice.addEventListener('change', () => selectPlugin(choice.value));
selectPlugin('graph', false);

const copyTimers = new WeakMap();
document.addEventListener('click', async event => {
  const button = event.target.closest('button.copy');
  if (!button) return;
  const source = button.previousElementSibling;
  const status = document.querySelector('#copy-status');
  try {
    await navigator.clipboard.writeText(source.textContent);
    button.textContent = 'Copied';
    status.textContent = 'Copied to clipboard.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(source);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    button.textContent = 'Selected';
    status.textContent = 'Text selected. Press Ctrl+C or Command+C to copy.';
  }
  clearTimeout(copyTimers.get(button));
  copyTimers.set(button, setTimeout(() => { button.textContent = 'Copy'; }, 2400));
});
