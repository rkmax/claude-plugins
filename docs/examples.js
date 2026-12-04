(() => {
  'use strict';

  const request = 'Make the first search return results in under 500 ms. It currently takes 1,800 ms. Add Redis.';
  const objective = 'Make the first search return results in under 500 ms; it currently takes 1,800 ms.';
  const modes = {
    weighed: {
      label: 'Weighed',
      description: 'The agent must evaluate Redis.',
      assignment: objective + ' Compare adding Redis with at least one alternative. Adopt or reject Redis and explain why.'
    },
    advisory: {
      label: 'Advisory',
      description: 'Redis travels as an optional suggestion.',
      assignment: objective + ' Consider Redis if useful.'
    },
    what: {
      label: 'WHAT only',
      description: 'The agent receives only the outcome.',
      assignment: objective
    }
  };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function block(parent, label, text, className = '') {
    const section = element('section', 'ex-block ' + className);
    section.append(element('h4', 'ex-label', label), element('p', '', text));
    parent.append(section);
    return section;
  }

  function header(container, title, prompt) {
    container.append(element('h3', 'ex-title', title));
    const input = element('div', 'ex-input');
    input.append(element('p', 'ex-label', 'Prompt'));
    const code = element('code', 'ex-prompt', prompt);
    input.append(code);
    container.append(input);
    return code;
  }

  function graph(container) {
    header(container, 'Find what slows the first search', '/graph The first search takes 1,800 ms. Investigate how to get it under 500 ms, including whether Redis helps.');
    const result = element('div', 'ex-output');
    result.append(element('p', 'ex-lead', 'Two agents investigate in parallel. A third checks their claims against the traces.'));
    const findings = element('div', 'ex-split');
    block(findings, 'Timing agent', 'Opening a new connection takes 1,200 ms. Reusing one takes 20 ms.');
    block(findings, 'Query agent', 'SQL takes 450 ms in both runs. A result cache could save time on repeated searches.');
    result.append(findings);
    const traces = element('figure', 'ex-traces');
    traces.append(element('figcaption', '', 'Sample traces · same uncached search · milliseconds'));
    const traceData = [
      { label: 'New connection', values: [1200, 450, 150], total: 1800 },
      { label: 'Reused connection', values: [20, 450, 150], total: 620 }
    ];
    for (const trace of traceData) {
      const row = element('div', 'ex-trace');
      const heading = element('div', 'ex-trace-heading');
      heading.append(element('span', '', trace.label), element('strong', '', trace.total.toLocaleString('en-US') + ' ms'));
      const bar = element('div', 'ex-bar');
      bar.setAttribute('aria-hidden', 'true');
      ['connect', 'query', 'app'].forEach((part, index) => {
        const segment = element('span', 'ex-segment ex-' + part);
        segment.style.width = (trace.values[index] / 1800 * 100) + '%';
        bar.append(segment);
      });
      const detail = element('p', 'ex-trace-detail', 'Connect ' + trace.values[0].toLocaleString('en-US') + ' · SQL ' + trace.values[1] + ' · App ' + trace.values[2] + ' ms');
      row.append(heading, bar, detail);
      traces.append(row);
    }
    const legend = element('div', 'ex-legend');
    [['connect', 'Connection'], ['query', 'SQL'], ['app', 'App']].forEach(([type, name]) => {
      const item = element('span', '');
      item.append(element('i', 'ex-' + type), document.createTextNode(name));
      legend.append(item);
    });
    traces.append(legend);
    result.append(traces);
    block(result, 'Independent verifier', 'The traces confirm the 1,180 ms saving from connection reuse. Neither trace tests Redis, so its effect on repeat searches remains unverified.', 'ex-verifier');
    block(result, 'Report', 'Reuse connections first. At 620 ms, the first search still misses the 500 ms target. Inspect the SQL query next.', 'ex-conclusion');
    container.append(result);
  }

  function whatHow(container) {
    const prompt = header(container, 'Keep the goal. Choose what happens to Redis.', '');
    const result = element('div', 'ex-output');
    const split = element('div', 'ex-split');
    block(split, 'WHAT · success criterion', 'The first search returns results in under 500 ms.');
    block(split, 'HOW · proposed method', '“Add Redis.”');
    result.append(split);
    const fieldset = element('fieldset', 'ex-modes');
    fieldset.append(element('legend', 'ex-label', 'Choose what the agent receives'));
    const options = element('div', 'ex-mode-options');
    const description = element('p', 'ex-mode-description');
    const assignment = block(result, 'Request sent to the agent', '', 'ex-assignment');
    const output = assignment.querySelector('p');
    output.setAttribute('aria-live', 'polite');
    const groupName = 'example-mode-' + Math.random().toString(36).slice(2);
    function choose(mode) {
      const current = modes[mode];
      prompt.textContent = '/what-how --' + mode + ' ' + request;
      description.textContent = current.description;
      output.textContent = current.assignment;
    }
    for (const [mode, value] of Object.entries(modes)) {
      const label = element('label', 'ex-mode');
      const input = element('input', '');
      input.type = 'radio';
      input.name = groupName;
      input.value = mode;
      input.checked = mode === 'weighed';
      input.addEventListener('change', () => { if (input.checked) choose(mode); });
      label.append(input, element('span', '', value.label));
      options.append(label);
    }
    fieldset.append(options, description);
    result.insertBefore(fieldset, assignment);
    choose('weighed');
    container.append(result);
  }

  function unlead(container) {
    header(container, 'Review the question about Redis', '/unlead:unlead The first search takes 1,800 ms and must take under 500 ms. Why is Redis the best way to meet that target?');
    const result = element('div', 'ex-output');
    const section = element('section', 'ex-block ex-steering');
    section.append(element('h4', 'ex-label', 'Steering phrase'));
    const quote = element('p', 'ex-loaded');
    quote.append(element('mark', '', '“Why is Redis the best way”'));
    section.append(quote, element('p', '', 'Assumes Redis is the best choice.'));
    result.append(section);
    const rewrite = element('section', 'ex-block ex-rewrite');
    rewrite.append(element('h4', 'ex-label', 'Neutral rewrite'));
    rewrite.append(element('blockquote', '', 'The first search takes 1,800 ms and must take under 500 ms. How well would Redis meet that target compared with the current implementation and other approaches?'));
    const copy = element('button', 'copy ex-copy', 'Copy');
    copy.type = 'button';
    copy.setAttribute('aria-label', 'Copy rewritten question');
    rewrite.append(copy);
    result.append(rewrite);
    container.append(result);
  }

  const renderers = { graph, 'what-how': whatHow, unlead };
  window.renderPluginExample = (container, pluginId, title) => {
    if (!Object.hasOwn(renderers, pluginId)) return;
    container.replaceChildren();
    renderers[pluginId](container);
    const source = element('a', 'ex-source', 'Read the plugin source ↗');
    source.href = 'https://github.com/rkmax/claude-plugins/blob/main/plugins/' + pluginId + '/skills/' + pluginId + '/SKILL.md';
    const install = element('a', 'ex-install', 'Install ' + title);
    install.href = '#install';
    const actions = element('div', 'ex-actions');
    actions.append(install, source);
    container.append(actions);
  };
})();
