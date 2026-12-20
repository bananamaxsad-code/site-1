// The text stays selectable. Use browser-shaped glyph positions, including
// kerning and Cyrillic font fallback, instead of accumulating advance widths.
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motion.matches;
  const clamp = t => Math.max(0, Math.min(1,t));
  const ease = t => clamp(t)**2 * (3-2*clamp(t));
  // Character, desired place on its stroke, relative length, phase.
  const patterns = {
    'eng-title': [[0,.82,1,.57],[2,.48,.36,.19],[3,.49,.79,.77],[6,.2,1.08,.41],[8,.78,.5,.02]],
    'contact-title': [[0,.51,.73,.38],[3,.34,1.1,.64],[6,.84,.42,.14],[9,.17,.81,.52],[11,.53,.46,.91],[14,.41,.88,.25]],
    signature: [[0,.13,.8,.36],[2,.43,1,.68],[5,.49,.6,.23],[6,.4,.7,.84],[10,.18,.86,.54]]
  };

  function anchors(label, baseline, size, style) {
    const node = label.querySelector('span').firstChild;
    const rect = label.getBoundingClientRect();
    const range = document.createRange();
    const mask = document.createElement('canvas');
    const scale = 2;
    mask.width = Math.ceil(rect.width*scale);
    mask.height = Math.ceil(rect.height*scale);
    const ctx = mask.getContext('2d',{willReadFrequently:true});
    ctx.scale(scale,scale);
    ctx.font = style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
    const parts = [];
    for (const [i,fraction,length,phase] of patterns[label.id || 'signature']) {
      if (i>=node.length || !node.data[i].trim()) continue;
      range.setStart(node,i);
      range.setEnd(node,i+1);
      const box = range.getBoundingClientRect();
      const left = box.left-rect.left;
      ctx.fillText(node.data[i],left,baseline);
      parts.push({left,width:box.width,fraction,length,phase});
    }
    const ink = ctx.getImageData(0,0,mask.width,mask.height).data;
    const filled = (x,y) => ink[(y*mask.width+x)*4+3]>130;
    const points = [];
    for (const {left,width,fraction,length,phase} of parts) {
      // Prefer the lowest continuous run of ink, keeping the neck a few
      // physical pixels away from the edges of a straight or curved stroke.
      const ideal = (left+width*fraction)*scale;
      const lo = Math.max(0,Math.round(left*scale));
      const hi = Math.min(mask.width,Math.round((left+width)*scale));
      const inset = Math.max(1,Math.round(size*.039*scale));
      const bottom = Math.floor((baseline-size*.06)*scale);
      for (let y=mask.height-1;y>=bottom;y--) {
        let best=Infinity, x, half;
        for (let a=lo;a<hi;a++) {
          if (!filled(a,y)) continue;
          let b=a;
          while(b+1<hi && filled(b+1,y)) b++;
          if (b-a>=2*inset) {
            const middle=(a+b)/2;
            if (Math.abs(middle-ideal)<best) {
              x=middle;
              half=(b-a)/(2*scale);
              best=Math.abs(middle-ideal);
            }
          }
          a=b;
        }
        if (x==null) continue;
        const radius=Math.min(3.55,Math.max(1.48,size*.044))*(.8+.23*length);
        points.push({x:x/scale,y:(y+.5)/scale,radius,length,phase,
          root:Math.min(half*.78,radius*1.42)});
        break;
      }
    }
    return points;
  }

  // A single outline runs from the wet edge through a narrow neck to the
  // rounded end. A separate bead only appears after the neck breaks.
  function trail(ctx, root, neck, y, r, color) {
    const shoulder = Math.min(root*1.1,y*.34);
    const bend = Math.max(shoulder,y-r*2.35);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-root,-1.7);
    ctx.lineTo(-root,0);
    ctx.bezierCurveTo(-neck,0,-neck,shoulder*.6,-neck,shoulder);
    ctx.bezierCurveTo(-neck,bend,-r,y-r*1.04,-r,y);
    ctx.bezierCurveTo(-r,y+r*1.53,r,y+r*1.53,r,y);
    ctx.bezierCurveTo(r,y-r*1.04,neck,bend,neck,shoulder);
    ctx.bezierCurveTo(neck,shoulder*.6,neck,0,root,0);
    ctx.lineTo(root,-1.7);
    ctx.closePath();
    ctx.fill();
    if (y>r*3) {
      ctx.fillStyle='#ff77724d';
      ctx.fillRect(-neck*.55,shoulder,.42,y-1.6*r-shoulder);
    }
    glint(ctx,y,r);
  }
  function glint(ctx,y,r) {
    ctx.fillStyle = '#ffc4a5b0';
    ctx.beginPath();
    ctx.ellipse(-r*.45,y-r*.14,.13*r,.42*r,.14,0,Math.PI*2);
    ctx.fill();
  }

  function attach(label) {
    const word = label.querySelector('span');
    const marker = document.createElement('i');
    marker.style.display = 'inline-block';
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    label.append(marker,canvas);
    const ctx = canvas.getContext('2d');
    let points=[], visible=false, last=0, frame, width, height, top;
    function layout() {
      const style = getComputedStyle(word);
      const size = parseFloat(style.fontSize);
      const rect = label.getBoundingClientRect();
      if (!rect.width) return;
      const baseline = marker.getBoundingClientRect().top-rect.top;
      top = Math.floor(baseline-size*.09);
      width = Math.ceil(rect.width);
      height = Math.ceil(rect.height-top) + (label.id==='eng-title' ? 34 : 47);
      canvas.width=width*2;
      canvas.height=height*2;
      canvas.style.cssText=`top:${top}px;width:${width}px;height:${height}px`;
      ctx.scale(2,2);
      points = anchors(label,baseline,size,style);
      for (const p of points) {
        p.y-=top;
        const space = height-p.y;
        p.run=Math.min(size*.38*p.length,space*.57);
        p.period=5400+p.phase*3100;
        const r=p.radius;
        p.color=ctx.createLinearGradient(-r,0,r,0);
        p.color.addColorStop(0,'#72070a');
        p.color.addColorStop(.31,'#df1e20');
        p.color.addColorStop(.6,'#b20b11');
        p.color.addColorStop(1,'#570408');
      }
      sync();
    }
    function draw(time) {
      if (!reduced) frame=requestAnimationFrame(draw);
      if (!reduced && time-last < 28) return;
      last=time;
      ctx.clearRect(0,0,width,height);
      for (const p of points) {
        const phase = reduced ? p.phase*.72+.08 : (time/p.period+p.phase)%1;
        const stretch = ease(phase/.84);
        const fall = clamp((phase-.84)/.14);
        const pullback = 1-ease(fall*3);
        const r = p.radius;
        const bulb = r*(.5+.5*stretch);
        const neck = Math.max(.44,Math.min(p.root*.7,r*(.58-.39*stretch)));
        const tip = r + p.run*(.18+.82*stretch);
        ctx.save();
        ctx.translate(p.x,p.y);
        if (fall===0) {
          trail(ctx,p.root,neck,tip,bulb,p.color);
        } else {
          const left=r+p.run*(.18+.72*pullback);
          trail(ctx,p.root,neck+(1-pullback)*r*.39,left,r*(.5-.26*pullback),p.color);
          const cy=tip+(height-p.y-tip)*fall*fall;
          ctx.globalAlpha=1-ease((fall-.58)/.4);
          ctx.fillStyle=p.color;
          ctx.beginPath();
          ctx.ellipse(0,cy,r,r*(1.15+.7*fall),0,0,Math.PI*2);
          ctx.fill();
          glint(ctx,cy,r);
        }
        ctx.restore();
      }
    }
    function sync() {
      cancelAnimationFrame(frame);
      last=0;
      if (visible && points.length && !document.hidden) draw(performance.now());
    }
    motion.addEventListener('change', event => {
      reduced = event.matches;
      sync();
    });
    document.addEventListener('visibilitychange',sync);
    new IntersectionObserver(([entry]) => {visible=entry.isIntersecting;sync();}).observe(label);
    new ResizeObserver(layout).observe(label);
  }

  document.fonts.ready.then(() => document.querySelectorAll('.bleeds').forEach(attach));
})();
