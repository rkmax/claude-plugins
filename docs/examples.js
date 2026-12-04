(() => {
  'use strict';

  const objective = 'A new contributor should be able to run the app locally within ten minutes of cloning the repo.';
  const method = 'Write a setup script.';
  const request = method + ' ' + objective;
  const modes = {
    weighed: {
      label: 'Weighed',
      description: 'Evaluate the suggested method.',
      assignment: objective + ' Compare a setup script with another approach and explain which you would use.'
    },
    advisory: {
      label: 'Advisory',
      description: 'Keep the method as a suggestion.',
      assignment: objective + ' Consider a setup script if it helps.'
    },
    what: {
      label: 'WHAT only',
      description: 'Pass on just the goal.',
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

  const workflows = {
    graph: {
      stages: [['Question'], ['Agent A', 'Agent B'], ['Verifier'], ['Report']],
      caption: 'Agents investigate different angles in parallel. A separate verifier checks which findings the evidence supports.'
    },
    'what-how': {
      stages: [['Request'], ['Keep the goal', 'Choose the method’s role'], ['Brief']],
      caption: 'The brief always includes the goal. You can ask the agent to evaluate the proposed method, keep it as a suggestion, or drop it.'
    },
    unlead: {
      stages: [['Prompt'], ['Check the premise'], ['Revised prompt']],
      caption: 'Identify the answer the wording favors. For an open inquiry, rewrite the question so the evidence can decide.'
    }
  };

  // Each connector joins the centers of adjacent stages in both layouts.
  const wires = {
    forward: ['M0 50 H97 M84 43 L97 50 L84 57', 'M50 0 V96 M47 72 L50 96 L53 72'],
    split: ['M0 50 C50 50 50 25 97 25 M84 18 L97 25 L84 32 M0 50 C50 50 50 75 97 75 M84 68 L97 75 L84 82',
            'M50 0 C50 50 25 50 25 96 M22 72 L25 96 L28 72 M50 0 C50 50 75 50 75 96 M72 72 L75 96 L78 72'],
    merge: ['M0 25 C50 25 50 50 97 50 M0 75 C50 75 50 50 97 50 M84 43 L97 50 L84 57',
            'M25 0 C25 50 50 50 50 96 M75 0 C75 50 50 50 50 96 M47 72 L50 96 L53 72']
  };

  function connector(shape) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'ex-wire');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    for (const [i, orientation] of ['wide', 'narrow'].entries()) {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('class', 'ex-' + orientation);
      path.setAttribute('d', wires[shape][i]);
      svg.append(path);
    }
    return svg;
  }

  function workflow(container, id) {
    const {stages, caption} = workflows[id];
    const figure = element('figure', 'ex-workflow');
    figure.append(element('h3', 'ex-label', 'How it works'));
    const chart = element('div', 'ex-chart');
    chart.setAttribute('role', 'img');
    chart.setAttribute('aria-label', stages.map(labels => labels.join(' and ')).join(', then '));
    stages.forEach((labels, index) => {
      if (index) {
        const shape = labels.length > 1 ? 'split' : stages[index - 1].length > 1 ? 'merge' : 'forward';
        chart.append(connector(shape));
      }
      const stage = element('div', labels.length > 1 ? 'ex-stage ex-pair' : 'ex-stage');
      for (const label of labels) stage.append(element('span', '', label));
      chart.append(stage);
    });
    figure.append(chart, element('figcaption', '', caption));
    container.append(figure);
  }

  function header(container, title, prompt) {
    container.append(element('p', 'ex-label', 'Example'), element('h3', 'ex-title', title));
    const input = element('div', 'ex-input');
    input.append(element('p', 'ex-label', 'Prompt'));
    const code = element('code', 'ex-prompt', prompt);
    input.append(code);
    container.append(input);
    return code;
  }

  function graph(container) {
    header(container, 'Investigate a late release', '/graph Friday’s release took 23 minutes. Thursday’s took 8. What caused the delay?');
    const result = element('div', 'ex-output');
    const findings = element('div', 'ex-split');
    block(findings, 'Build logs', 'One agent checks the job logs. The build and tests took seven minutes on both days.');
    block(findings, 'Runner history', 'Another agent finds that all eligible runners were busy when Friday’s release entered the queue.');
    result.append(findings);
    const traces = element('figure', 'ex-traces');
    traces.append(element('figcaption', '', 'Sample CI runs · time from queue entry to completion'));
    const phases = ['Queue', 'Build', 'Tests'];
    const runs = [
      { label: 'Thursday', minutes: [1, 3, 4] },
      { label: 'Friday', minutes: [16, 3, 4] }
    ];
    const total = run => run.minutes.reduce((sum, minutes) => sum + minutes, 0);
    const scale = Math.max(...runs.map(total));
    for (const run of runs) {
      const row = element('div', 'ex-trace');
      const heading = element('div', 'ex-trace-heading');
      heading.append(element('span', '', run.label), element('strong', '', total(run) + ' min'));
      const bar = element('div', 'ex-bar');
      bar.setAttribute('aria-hidden', 'true');
      phases.forEach((phase, i) => {
        const segment = element('span', 'ex-segment ex-' + phase.toLowerCase());
        segment.style.width = (run.minutes[i] / scale * 100) + '%';
        bar.append(segment);
      });
      const detail = phases.map((phase, i) => phase + ' ' + run.minutes[i] + ' min').join(' · ');
      row.append(heading, bar, element('p', 'ex-trace-detail', detail));
      traces.append(row);
    }
    const legend = element('div', 'ex-legend');
    for (const phase of phases) {
      const item = element('span', '');
      item.append(element('i', 'ex-' + phase.toLowerCase()), document.createTextNode(phase));
      legend.append(item);
    }
    traces.append(legend);
    result.append(traces);
    block(result, 'Independent verifier', 'Friday’s job started as soon as a runner freed up. The extra 15 minutes all came before the build.', 'ex-verifier');
    block(result, 'Report', 'Friday spent 15 extra minutes waiting for a runner. Check whether that wait recurs before adding capacity.', 'ex-conclusion');
    container.append(result);
  }

  function whatHow(container) {
    const prompt = header(container, 'Get a new contributor running locally', '');
    const result = element('div', 'ex-output');
    const split = element('div', 'ex-split');
    block(split, 'WHAT · success criterion', objective);
    block(split, 'HOW · proposed method', method);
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
    header(container, 'Review a user interview question', '/unlead:unlead How much easier was it to edit a document in the new editor than in the old one?');
    const result = element('div', 'ex-output');
    const section = element('section', 'ex-block ex-steering');
    section.append(element('h4', 'ex-label', 'Steering phrase'));
    const quote = element('p', 'ex-loaded');
    quote.append(element('mark', '', '“How much easier”'));
    section.append(quote, element('p', '', 'Someone who found the new editor harder has to reject the premise before answering.'));
    result.append(section);
    const rewrite = element('section', 'ex-block ex-rewrite');
    rewrite.append(element('h4', 'ex-label', 'Neutral rewrite'));
    rewrite.append(element('blockquote', '', 'How did editing a document in the new editor compare with editing it in the old one?'));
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
    workflow(container, pluginId);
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
