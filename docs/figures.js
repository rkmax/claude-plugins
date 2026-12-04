// A tubular engraving is a stack of cross-sections normal to a space curve.
// Painting the far sections first hides the wire behind each crossing.
(() => {
  const tau = 2 * Math.PI;
  const {sin, cos} = Math;
  const canvas = document.querySelector('#sculpture');
  const context = canvas.getContext('2d');
  const forms = [
    {name:'Graph', caption:'CONVERGENCIA', ink:'#c7f7b4', fill:'#254a37'},
    {name:'What–How', caption:'SEPARACIÓN', ink:'#ded6ff', fill:'#3b374d'},
    {name:'Unlead', caption:'REFORMULACIÓN', ink:'#ffcfab', fill:'#503d34'}
  ];

  function center(t, form, strand) {
    if (form === 0) {
      const radius = 1.17 + .53 * cos(3*t);
      return [radius*cos(2*t), radius*sin(2*t), .73*sin(3*t)];
    }
    if (form === 1) {
      const side = strand ? 1 : -1;
      return [side*.68 + 1.03*cos(t), .95*sin(t), side*.77*sin(t)];
    }
    return [(t/Math.PI-1)*3, 1.07*cos(t*2.5)*(1-.6*t/tau), .95*sin(t*2.5)];
  }
  function unit(v) {
    const length = Math.hypot(...v);
    return v.map(x => x/length);
  }
  function cross(a,b) {
    return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  }
  function makeSections(form) {
    const rings = [];
    const count = form === 1 ? 144 : 255;
    for (let strand = 0; strand < (form === 1 ? 2 : 1); strand++) {
      for (let i=0; i<count; i++) {
        const t = tau*i/(form===2 ? count-1 : count);
        const c = center(t,form,strand);
        const next = center(t+.001,form,strand);
        const tangent = unit(next.map((v,j)=>v-c[j]));
        const reference = Math.abs(tangent[2])>.95 ? [0,1,0] : [0,0,1];
        const n = unit(cross(tangent,reference));
        const b = cross(tangent,n);
        const radius = form===0 ? .28+.045*cos(3*t) : .20;
        const rim = Array.from({length:30},(_,j)=>{
          const a = j*tau/30;
          return c.map((v,k)=>v+radius*(cos(a)*n[k]+sin(a)*b[k]));
        });
        rings.push({c,rim});
      }
    }
    return rings;
  }
  const sculptures = forms.map((_,index)=>makeSections(index));
  function fit(element) {
    const w=element.clientWidth,h=element.clientHeight;
    const density=Math.min(window.devicePixelRatio||1,2);
    element.width=Math.round(w*density);
    element.height=Math.round(h*density);
    const ctx=element.getContext('2d');
    ctx.setTransform(density,0,0,density,0,0);
    return {w,h};
  }

  let form=0, phase=0, previousTime=0, raf=0, inView=true;
  let size={w:0,h:0};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let playing=!reduced.matches;
  function render() {
    const {w,h}=size;
    if (!w || !h) return;
    context.clearRect(0,0,w,h);
    const yaw=.23+.28*sin(phase), tilt=.93+.12*sin(phase*.8), roll=-.24+.09*sin(phase*.65);
    const cy=cos(yaw),sy=sin(yaw),ct=cos(tilt),st=sin(tilt),cr=cos(roll),sr=sin(roll);
    const scale=form===2 ? Math.min(w*.135,h*.245) : Math.min(w*.219,h*.237);
    function rotate([x,y,z]) {
      const u=x*cy+z*sy, v=z*cy-x*sy;
      const ry=y*ct-v*st;
      return [w*.5+scale*(u*cr-ry*sr),h*.51-scale*(u*sr+ry*cr),y*st+v*ct];
    }
    const sections=sculptures[form].map(r=>({rim:r.rim,depth:rotate(r.c)[2]}));
    sections.sort((a,b)=>a.depth-b.depth);
    context.lineWidth=w<450?.85:1.05;
    context.fillStyle=forms[form].fill;
    context.strokeStyle=forms[form].ink;
    for (const {rim} of sections) {
      context.beginPath();
      rim.forEach((point,index)=>{
        const [x,y]=rotate(point);
        if(index===0) context.moveTo(x,y);
        else context.lineTo(x,y);
      });
      context.closePath();
      context.fill();
      context.stroke();
    }
  }
  function animate(time) {
    if (time-previousTime >= 1000/24) {
      phase+=Math.min(time-previousTime,70)*.00035;
      previousTime=time;
      render();
    }
    raf=requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(raf);
    const button=document.querySelector('#motion');
    button.textContent=playing?'Ⅱ':'▷';
    button.title=playing?'Pausar animación':'Animar la lámina';
    button.setAttribute('aria-label',button.title);
    if(playing && inView && !document.hidden){
      previousTime=performance.now();
      raf=requestAnimationFrame(animate);
    }
  }
  function select(offset) {
    form=(form+offset+forms.length)%forms.length;
    const number=String(form+1).padStart(2,'0');
    document.querySelector('#figure-no').textContent=number;
    document.querySelector('#plate-no').textContent=number;
    document.querySelector('#form-label').textContent=forms[form].caption;
    document.querySelector('#figure-title').textContent=forms[form].name;
    document.querySelector('#figure-example').setAttribute('aria-label','Ver ejemplo de '+forms[form].name);
    render();
  }
  function drawCard(element, index) {
    const {w,h}=fit(element);
    const ctx=element.getContext('2d');
    const scale=Math.min(w/350,h/166);
    ctx.translate(w/2,h/2);
    ctx.scale(scale,scale);
    ctx.lineWidth=1.15;
    ctx.strokeStyle=['#44644a','#605288','#915d40'][index];
    if(index===0) {
      // One origin, independent routes, one point of convergence.
      for(let j=-16;j<=16;j++){
        const y=j*3.1;
        ctx.beginPath();ctx.moveTo(-132,15);
        ctx.bezierCurveTo(-74,16,-89,y-35,-35,y-26);
        ctx.bezierCurveTo(17,y-20,30,59-y,78,25-y*.52);
        ctx.quadraticCurveTo(109,9,132,-16);ctx.stroke();
      }
    } else if(index===1) {
      for(let j=0;j<20;j++){
        const d=j*1.75;
        for(const side of [-1,1]){
          ctx.beginPath();ctx.moveTo(-105+d,side*16-d*.4);
          ctx.lineTo(-39+d,side*48-d*.4);ctx.lineTo(63+d,side*5-d*.4);
          ctx.lineTo(-3+d,-side*27-d*.4);ctx.closePath();ctx.stroke();
        }
      }
    } else {
      for(let j=0;j<26;j++){
        const d=j*1.3;
        ctx.beginPath();ctx.moveTo(-129,-13+d*.45);
        ctx.bezierCurveTo(-70,-13+d,-50,-75+d,4,-42+d);
        ctx.bezierCurveTo(73,9+d,-18,61-d*.3,-21,19-d*.25);
        ctx.bezierCurveTo(-23,-12-d*.4,28,10-d*.2,56,11-d*.2);
        ctx.lineTo(128,11-d*.2);ctx.stroke();
      }
    }
  }
  const cards=[...document.querySelectorAll('.art canvas')];
  new ResizeObserver(()=>{
    size=fit(canvas);
    render();
    cards.forEach(drawCard);
  }).observe(document.querySelector('main'));
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync()}).observe(canvas);
  document.querySelector('#motion').onclick=()=>{playing=!playing;sync()};
  reduced.addEventListener('change',()=>{playing=!reduced.matches;sync()});
  document.addEventListener('visibilitychange',sync);
  document.querySelector('#previous').onclick=()=>select(-1);
  document.querySelector('#next').onclick=()=>select(1);
  document.querySelector('#figure-example').onclick=()=>cards[form].closest('.card').click();
  sync();
})();
