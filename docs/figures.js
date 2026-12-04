// A tubular engraving is a stack of cross-sections normal to a space curve.
// Painting the far sections first hides the wire behind each crossing.
(() => {
  const tau = 2 * Math.PI;
  const {sin, cos} = Math;
  const forms = [
    {id:'graph', ink:'#bce8ca', fill:'#254957'},
    {id:'what-how', ink:'#f6ae99', fill:'#513c47'},
    {id:'unlead', ink:'#afc9f3', fill:'#304b73'}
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

  function fit(element) {
    const w=element.clientWidth,h=element.clientHeight;
    const density=Math.min(window.devicePixelRatio||1,2);
    element.width=Math.round(w*density);
    element.height=Math.round(h*density);
    const ctx=element.getContext('2d');
    ctx.setTransform(density,0,0,density,0,0);
    return {w,h};
  }

  const plates = forms.map(({id, ink, fill}, form) => {
    const canvas = document.querySelector('[data-plugin="' + id + '"] canvas');
    return {canvas, context: canvas.getContext('2d'), rings: makeSections(form),
      form, ink, fill, size: {w: 0, h: 0}, visible: false};
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motion = document.querySelector('#motion');
  let playing = !reduced.matches;
  let phase = 0, previousTime = 0, raf = 0;

  function render({context, rings, form, ink, fill, size: {w, h}}) {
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
    const sections=rings.map(r=>({rim:r.rim,depth:rotate(r.c)[2]}));
    sections.sort((a,b)=>a.depth-b.depth);
    context.lineWidth=w<450?.85:1.05;
    context.fillStyle=fill;
    context.strokeStyle=ink;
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
    if (time - previousTime >= 1000 / 24) {
      phase += Math.min(time - previousTime, 70) * .00035;
      previousTime = time;
      for (const plate of plates) {
        if (plate.visible) render(plate);
      }
    }
    raf = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(raf);
    motion.textContent = playing ? 'Pause animations' : 'Play animations';
    if (playing && !document.hidden && plates.some(plate => plate.visible)) {
      previousTime = performance.now();
      raf = requestAnimationFrame(animate);
    }
  }
  for (const plate of plates) {
    new ResizeObserver(() => {
      plate.size = fit(plate.canvas);
      render(plate);
    }).observe(plate.canvas);
    new IntersectionObserver(([entry]) => {
      plate.visible = entry.isIntersecting;
      sync();
    }).observe(plate.canvas);
  }
  motion.onclick = () => { playing = !playing; sync(); };
  reduced.addEventListener('change', () => { playing = !reduced.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  sync();
})();
