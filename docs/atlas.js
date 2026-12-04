const examples = {
  graph: {
    title: 'Graph',
    prompt: '/graph Why does the first search take 1.8 seconds?',
    result: [
      ['Browser trace', 'The request waits 1.6 s for its first byte.'],
      ['Server trace', 'SQL takes 90 ms. The slow queries in the log belong to other requests.'],
      ['Finding', 'Trace server startup on the first request. The two traces rule out SQL as the main delay.']
    ]
  },
  'what-how': {
    title: 'What–How',
    prompt: '/what-how Add Redis so the first search takes less than a second.',
    result: [
      ['Goal', 'Return the first search result in under one second.'],
      ['Proposed method', 'Cache results in Redis.'],
      ['With --what', 'The agent gets the latency target. Use --advisory to keep Redis as a suggestion or --weighed to evaluate it.']
    ]
  },
  unlead: {
    title: 'Unlead',
    prompt: '/unlead:unlead Why is Redis the best way to speed up search?',
    result: [
      ['Assumption', '“The best way” asks for a defense of Redis.'],
      ['Rewrite', 'How does search latency with Redis compare to the current implementation and other options?']
    ]
  }
};

const dialog = document.querySelector('#example');
let selected = 'graph';
const diagrams={
  graph:{
    nodes:[['Question',50,45],['Browser',160,23],['Server',160,67],['Verify',277,45],['Report',384,45]],
    edges:[[0,1],[0,2],[1,3],[2,3],[3,4]]
  },
  'what-how':{
    nodes:[['Request',54,45],['Goal',208,23],['Method',208,67],['Goal only',365,45]],
    edges:[[0,1],[0,2],[1,3]]
  }
};
const compactPositions={
  graph:[[41,32],[145,18],[145,62],[253,32],[253,81]],
  'what-how':[[43,48],[145,25],[145,73],[257,48]]
};
function drawDiagram(){
  const container=document.querySelector('#diagram');
  container.replaceChildren();
  if(!diagrams[selected]) return;
  const compact=matchMedia('(max-width:640px)').matches;
  const diagram=diagrams[selected];
  const nodes=compact ? diagram.nodes.map(([label],i)=>[label,...compactPositions[selected][i]]) : diagram.nodes;
  const edges=diagram.edges;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','flow');
  svg.setAttribute('viewBox',compact?'0 0 310 100':'0 0 436 90');
  svg.setAttribute('aria-hidden','true');
  const moving=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paths=edges.map(([from,to])=>{
    const [,x,y]=nodes[from];
    const [,endX,endY]=nodes[to];
    const middle=(x+endX)/2;
    const path='M'+x+' '+y+'C'+middle+' '+y+' '+middle+' '+endY+' '+endX+' '+endY;
    const signal=moving ? '<circle r="3.5" class="signal"><animateMotion path="'+path+'" dur="1.3s" repeatCount="2"/></circle>' : '';
    return '<g><path d="'+path+'"/>'+signal+'</g>';
  });
  const labels=nodes.map(([label,x,y])=>{
    const width=label.length*6.5+17;
    return '<g><rect x="'+(x-width/2)+'" y="'+(y-12)+'" width="'+width+'" height="24" rx="3"/><text x="'+x+'" y="'+y+'">'+label+'</text></g>';
  });
  svg.innerHTML=paths.join('')+labels.join('');
  container.append(svg);
}
function showExample(card) {
  selected = card.dataset.plugin;
  const example = examples[selected];
  dialog.dataset.plugin = selected;
  document.querySelector('#demo-title').textContent = example.title;
  document.querySelector('#invoke').textContent = example.prompt;
  drawDiagram();
  const result = document.querySelector('#result');
  result.replaceChildren();
  for (const [label, value] of example.result) {
    const term = document.createElement('dt');
    term.textContent = label;
    const detail = document.createElement('dd');
    detail.textContent = value;
    result.append(term, detail);
  }
  document.querySelector('#source').href = 'https://github.com/rkmax/claude-plugins/tree/main/plugins/' + selected;
  dialog.showModal();
}
document.querySelectorAll('.card').forEach(card => card.onclick = () => showExample(card));
matchMedia('(max-width:640px)').addEventListener('change', () => {
  if (dialog.open) drawDiagram();
});
document.querySelector('#close').onclick = () => dialog.close();
dialog.addEventListener('click',event=>{
  const rect=dialog.getBoundingClientRect();
  if(event.target===dialog && (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)) dialog.close();
});

const choice=document.querySelector('#install-choice');
choice.onchange=()=>{
  document.querySelector('#install-command').textContent='claude plugin install '+choice.value+'@rkmax-claude-plugins';
  choice.parentElement.querySelector('#install-command + button').textContent='Copy';
};
document.querySelectorAll('.copy').forEach(button=>{
  let reset;
  button.onclick=async()=>{
    const code=button.previousElementSibling;
    try{
      await navigator.clipboard.writeText(code.textContent);
      button.textContent='Copied';
      document.querySelector('#copy-status').textContent='Command copied.';
    }catch{
      const range=document.createRange();
      range.selectNodeContents(code);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      button.textContent='Press Ctrl/Cmd+C';
      document.querySelector('#copy-status').textContent='Command selected. Press Ctrl+C or Command+C to copy.';
    }
    clearTimeout(reset);
    reset=setTimeout(()=>{button.textContent='Copy'},2400);
  };
});
