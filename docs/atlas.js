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
  window.renderPluginExample(example, id);
  if (announce) document.querySelector('#selection-status').textContent = titles[id] + ' example shown below the plugin choices.';
}
cards.forEach(card => card.addEventListener('click', () => selectPlugin(card.dataset.plugin)));
choice.addEventListener('change', () => selectPlugin(choice.value));
selectPlugin('graph', false);

document.querySelectorAll('.copy').forEach(button => {
  let reset;
  button.addEventListener('click', async () => {
    const code = button.previousElementSibling;
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = 'Copied';
      document.querySelector('#copy-status').textContent = 'Command copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      button.textContent = 'Selected';
      document.querySelector('#copy-status').textContent = 'Command selected. Press Ctrl+C or Command+C to copy.';
    }
    clearTimeout(reset);
    reset = setTimeout(() => { button.textContent = 'Copy'; }, 2400);
  });
});
