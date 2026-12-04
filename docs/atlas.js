const examples = {
  graph: {
    title:'Graph',
    steps:[
      ['La pregunta','¿Por qué tarda tanto la primera búsqueda?', 'Ejemplo ficticio. El equipo tiene dos pistas: el navegador tarda en mostrar resultados y el servidor registra algunas consultas lentas.'],
      ['La investigación','Dos agentes siguen pistas distintas.', 'Uno compara los tiempos del navegador. Otro revisa cuánto tarda la consulta en la base de datos. Un verificador recibe ambos hallazgos por separado y comprueba si explican la misma petición.'],
      ['El informe','La espera ocurre antes de la consulta.', 'En este ejemplo, la primera búsqueda tarda 1,8 s y la base de datos solo ocupa 90 ms. Las consultas lentas pertenecen a otras peticiones. El informe propone medir la inicialización del servidor.']
    ]
  },
  'what-how': {
    title:'What–How',
    steps:[
      ['El encargo','«Pon Redis para que la búsqueda sea más rápida».','La petición incluye una solución concreta, pero aún falta saber qué búsqueda importa y cuánto tiempo de espera sería aceptable.'],
      ['La separación','Objetivo: resultados en menos de un segundo.', 'En el ejemplo, el usuario aclara que le importa la primera búsqueda del día. Redis es el método sugerido. Ahora puede pedir que se evalúe, conservarlo como sugerencia o trabajar solo con el objetivo.'],
      ['La elección','«Trabajemos solo con el objetivo».','El encargo resultante pide reducir a menos de un segundo la primera búsqueda del día. El agente recibe un criterio de éxito y puede investigar qué cambio lo consigue.']
    ]
  },
  unlead: {
    title:'Unlead',
    steps:[
      ['La pregunta','«¿Por qué Redis es la mejor forma de acelerar la búsqueda?»','Parece una investigación abierta. Intenta responder «Redis no ayudaría»: la frase suena fuera de lugar aunque las mediciones la respalden.'],
      ['La pista','«La mejor forma» adelanta el veredicto.','Quien responde recibe una invitación a defender Redis. Si lo que se busca es evaluar la idea, esa frase inclina la respuesta antes de mirar un solo dato.'],
      ['La reformulación','«¿Qué efecto tendría Redis en el tiempo de búsqueda frente a las alternativas?»','La pregunta conserva Redis y el tiempo de búsqueda. Ahora admite una mejora, un empate o un empeoramiento según lo que muestren las pruebas.']
    ]
  }
};

const dialog=document.querySelector('#example');
const content=document.querySelector('#step-content');
const advance=document.querySelector('#advance');
let selected='graph', step=0;
// Each node appears on the step where the example introduces it.
const diagrams={
  graph:{
    nodes:[['Pregunta',50,45,0],['Navegador',160,23,1],['Servidor',160,67,1],['Verificación',277,45,1],['Informe',384,45,2]],
    edges:[[0,1],[0,2],[1,3],[2,3],[3,4]]
  },
  'what-how':{
    nodes:[['Encargo',54,45,0],['Objetivo',208,23,1],['Método',208,67,1],['Solo objetivo',365,45,2]],
    edges:[[0,1],[0,2],[1,3]]
  },
  unlead:{
    nodes:[['Pregunta',54,45,0],['«La mejor»',196,45,1],['Pregunta abierta',355,45,2]],
    edges:[[0,1],[1,2]]
  }
};
const compactPositions={
  graph:[[41,32],[145,18],[145,62],[253,32],[253,81]],
  'what-how':[[43,48],[145,25],[145,73],[257,48]],
  unlead:[[42,48],[145,48],[253,48]]
};
function stepDiagram(stage){
  const compact=matchMedia('(max-width:640px)').matches;
  const diagram=diagrams[selected];
  const nodes=compact ? diagram.nodes.map(([label,,,appears],i)=>[label,...compactPositions[selected][i],appears]) : diagram.nodes;
  const edges=diagram.edges;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','flow');
  svg.setAttribute('viewBox',compact?'0 0 310 100':'0 0 436 90');
  svg.setAttribute('aria-hidden','true');
  const moving=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paths=edges.map(([from,to])=>{
    const [,x,y]=nodes[from];
    const [,endX,endY,appears]=nodes[to];
    const middle=(x+endX)/2;
    const path='M'+x+' '+y+'C'+middle+' '+y+' '+middle+' '+endY+' '+endX+' '+endY;
    const signal=moving && appears===stage ? '<circle r="3.5" class="signal"><animateMotion path="'+path+'" dur="1.3s" repeatCount="2"/></circle>' : '';
    return '<g class="'+(appears>stage?'ghost':'')+'"><path d="'+path+'"/>'+signal+'</g>';
  });
  const labels=nodes.map(([label,x,y,appears])=>{
    const width=label.length*6.5+17;
    return '<g class="'+(appears>stage?'ghost':'')+'"><rect x="'+(x-width/2)+'" y="'+(y-12)+'" width="'+width+'" height="24" rx="3"/><text x="'+x+'" y="'+y+'">'+label+'</text></g>';
  });
  svg.innerHTML=paths.join('')+labels.join('');
  return svg;
}
function makeStep([label,heading,detail],index){
  const meter=document.createElement('div');
  meter.className='stage-line';
  meter.setAttribute('aria-hidden','true');
  for(let i=0;i<examples[selected].steps.length;i++){
    const segment=document.createElement('i');
    if(i<=index) segment.className='active';
    meter.append(segment);
  }
  const tag=document.createElement('p');
  tag.className='category';
  tag.textContent=(index+1)+' / 3 · '+label.toUpperCase();
  const title=document.createElement('h3');
  title.textContent=heading;
  const paragraph=document.createElement('p');
  paragraph.textContent=detail;
  const article=document.createElement('article');
  article.append(meter,tag,stepDiagram(index),title,paragraph);
  article.inert=index!==step;
  article.classList.toggle('current',index===step);
  return article;
}
function displayStep(){
  content.replaceChildren(...examples[selected].steps.map(makeStep));
  document.querySelector('#back').disabled=step===0;
  advance.textContent=step===2?'Terminar':'Siguiente →';
  const title=content.querySelector('.current h3');
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    title.animate([{opacity:.2,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:260});
  }
}
document.querySelectorAll('.card').forEach(card=>card.onclick=()=>{
  selected=card.dataset.plugin;
  step=0;
  dialog.dataset.plugin=selected;
  document.querySelector('#demo-title').textContent=examples[selected].title;
  document.querySelector('#invoke').textContent=selected==='unlead'?'/unlead:unlead':'/'+selected;
  document.querySelector('#source').href='https://github.com/rkmax/claude-plugins/tree/main/plugins/'+selected;
  displayStep();
  dialog.showModal();
});
advance.onclick=()=>{if(step===2) dialog.close();else{step++;displayStep()}};
matchMedia('(max-width:640px)').addEventListener('change',()=>{if(dialog.open) displayStep()});
document.querySelector('#back').onclick=()=>{if(step>0){step--;displayStep()}};
document.querySelector('#close').onclick=()=>dialog.close();
dialog.addEventListener('click',event=>{
  const rect=dialog.getBoundingClientRect();
  if(event.target===dialog && (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)) dialog.close();
});

const choice=document.querySelector('#install-choice');
choice.onchange=()=>{
  document.querySelector('#install-command').textContent='claude plugin install '+choice.value+'@rkmax-claude-plugins';
  choice.parentElement.querySelector('#install-command + button').textContent='Copiar';
};
document.querySelectorAll('.copy').forEach(button=>{
  let reset;
  button.onclick=async()=>{
    const code=button.previousElementSibling;
    try{
      await navigator.clipboard.writeText(code.textContent);
      button.textContent='Copiado';
      document.querySelector('#copy-status').textContent='Comando copiado.';
    }catch{
      const range=document.createRange();
      range.selectNodeContents(code);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      button.textContent='Usa Ctrl/Cmd+C';
      document.querySelector('#copy-status').textContent='Comando seleccionado para copiar.';
    }
    clearTimeout(reset);
    reset=setTimeout(()=>{button.textContent='Copiar'},2400);
  };
});
