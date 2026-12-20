(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motion.matches;
  const precise = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 721px)');
  const lily = document.querySelector('#lily-frame');
  const toggle = document.querySelector('#petal-switch');
  const pointer = document.querySelector('#petal-pointer');
  const tip = document.querySelector('#tip');
  const thread = document.querySelector('#thread');
  const pollen = document.querySelector('#pollen');
  const modal = document.querySelector('dialog');
  const drift = document.querySelector('#drift');
  const ctx = drift.getContext('2d');
  const random = Math.random;

  // Reusable grain tiles for paper lettering and the dark background.
  function grain(name, paper) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 180;
    const t = tile.getContext('2d');
    const data = t.createImageData(180,180);
    for (let i = 0; i < data.data.length; i += 4) {
      if (!paper) data.data.fill(215, i, i+3);
      data.data[i+3] = paper ? random()**9 * (random() < .09 ? 142 : 43) : random()**2 * 9;
    }
    t.putImageData(data,0,0);
    document.documentElement.style.setProperty(name, 'url(' + tile.toDataURL() + ')');
  }
  grain('--ink', true);
  grain('--grain', false);

  // Cache the curl, shadow and soft focus of each falling petal off screen.
  function petalImage(blur) {
    const sheet = document.createElement('canvas');
    sheet.width = 140;
    sheet.height = 90;
    const p = sheet.getContext('2d');
    const g = p.createLinearGradient(29,20,80,65);
    g.addColorStop(0,'#ff2b23');
    g.addColorStop(.45,'#b20b0c');
    g.addColorStop(.68,'#700208');
    g.addColorStop(.7,'#e21c12');
    g.addColorStop(1,'#550307');
    p.fillStyle = g;
    p.filter = 'blur(' + blur + 'px)';
    p.fill(new Path2D('M16 31Q35 23 56 38C78 50 107 48 123 34Q105 57 75 63C39 72 41 36 16 31'));
    return sheet;
  }
  const sprites = [0,3,7].map(petalImage);
  const petals = [
    [.04,.73,40,-1,.53,2],[.13,.14,16,-.5,.68,1],[.42,.18,28,2.35,.8,0],
    [.58,.11,12,-.6,.8,1],[.89,.19,54,2.46,.85,1],[.967,.27,17,-.8,.7,0],
    [.49,.74,41,-.5,.94,0],[.57,.86,25,.56,.7,0],[.64,.94,76,-.48,.72,2],
    [.855,.78,22,-.82,.83,1],[.92,.72,58,-.8,.83,1],[.99,.91,79,.65,.56,2],
    [.355,.835,15,-.9,.6,0],[.38,.33,15,-.35,.55,1],[.76,.22,10,.66,.64,0]
  ];
  const sparks = Array.from({length:235}, () => [random(),random(),random()**3*1.5+.27, random()]);
  let width, height, travel = 0, speed = 0, prevY = scrollY, driftFrame = 0, driftTime = 0;
  function driftPaint() {
    ctx.clearRect(0,0,width,height);
    const mobile = width <= 720;
    const base = Math.max(.4, 1 - scrollY/height);
    ctx.fillStyle = '#f62018';
    const count = Math.min(sparks.length,Math.ceil(width*height/4350));
    for (let i=0;i<count;i++) {
      const [x,y,r,o] = sparks[i];
      ctx.globalAlpha = base * o * (x < .43 || mobile ? .34 : .83);
      const top = ((y + travel * (.2 + r*.3)) % 1 + 1) % 1;
      ctx.fillRect(x * width + Math.sin(top*12)*14,top*height,r,r*1.3);
    }
    for (const [x,y,size,angle,alpha,sprite] of petals) {
      const z = size / 70;
      const offset = reduced ? 0 : travel*(.55 + z);
      const top = ((y + offset) % 1 + 1) % 1;
      const w = size*Math.min(1.3,Math.max(.6,width/1400));
      ctx.save();
      ctx.translate(x*width + Math.sin(offset*8)*32,top*height);
      ctx.rotate(angle + offset*4);
      ctx.scale(1, .7 + .27*Math.cos(top*17));
      ctx.globalAlpha = alpha*base*(mobile ? .68 : 1);
      ctx.drawImage(sprites[sprite],-w*.5,-w*.32,w,w*.64);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  function resizeDrift() {
    width = drift.clientWidth;
    height = drift.clientHeight;
    const dpr = Math.min(devicePixelRatio,width <= 720 ? 1 : 1.5,Math.sqrt(2200000/(width*height)));
    const w = Math.round(width*dpr), h = Math.round(height*dpr);
    if (drift.width === w && drift.height === h) return;
    drift.width = w;
    drift.height = h;
    ctx.setTransform(w/width,0,0,h/height,0,0);
    driftPaint();
  }
  function driftTick(time) {
    driftFrame = 0;
    if (reduced || document.hidden) return;
    const dt = Math.min(65,time-driftTime);
    if (dt >= 15) {
      // Integrate the decay over elapsed time so fast screens don't speed
      // up the petals or force a full-screen redraw on every refresh.
      const decay = .91 ** (dt*.06);
      travel += speed*(1-decay)/.09;
      speed *= decay;
      driftTime = time;
      driftPaint();
    }
    if (Math.abs(speed) > .00008) driftFrame = requestAnimationFrame(driftTick);
  }
  new ResizeObserver(resizeDrift).observe(drift);
  addEventListener('scroll',() => {
    const delta = scrollY - prevY;
    prevY = scrollY;
    if (reduced || document.hidden) return;
    speed = Math.min(.025,Math.max(-.025, speed + delta * .000055));
    if (!driftFrame) {
      driftTime = performance.now() - 17;
      driftFrame = requestAnimationFrame(driftTick);
    }
  },{passive:true});
  resizeDrift();

  let targetX, targetY, x, y, tracking = 0;
  function move() {
    x += (targetX - x)*.24;
    y += (targetY - y)*.24;
    const dx = x-targetX, dy = y-targetY;
    const damp = 1/(1+Math.hypot(dx,dy)/58);
    const tx = dx*damp, ty = dy*damp;
    // The tip stays exactly under the pointer. Only the filament lags.
    const tailX = 30+tx, tailY = 30+ty;
    thread.setAttribute('d',`M2 2C5 26 ${34+tx*.7} ${9+ty*.7} ${tailX} ${tailY}`);
    pollen.setAttribute('cx',tailX);
    pollen.setAttribute('cy',tailY);
    tip.style.transform = `rotate(${(ty-tx)*.48}deg)`;
    tracking = Math.hypot(targetX-x,targetY-y) > .15 ? requestAnimationFrame(move) : 0;
  }
  function resetPointer() {
    document.documentElement.classList.remove('tracking');
    lily.style.translate = '';
    x = y = undefined;
    cancelAnimationFrame(tracking);
    tracking = 0;
  }
  function syncPointer() {
    resetPointer();
    toggle.hidden = reduced || !precise.matches;
    speed = travel = 0;
    driftPaint();
  }
  precise.addEventListener('change', syncPointer);
  motion.addEventListener('change', event => {
    reduced = event.matches;
    syncPointer();
  });
  toggle.addEventListener('click', () => {
    const on = toggle.getAttribute('aria-pressed') !== 'true';
    toggle.setAttribute('aria-pressed',String(on));
    toggle.querySelector('b').textContent = on ? 'вкл' : 'выкл';
    resetPointer();
  });
  document.addEventListener('pointermove', event => {
    if (!precise.matches || reduced || modal.open || event.pointerType === 'touch') return;
    const {clientX:cx,clientY:cy} = event;
    if (scrollY < height) lily.style.translate = `${(cx/width - .5)*-20}px ${(cy/height - .5)*-14}px`;
    if (toggle.getAttribute('aria-pressed') !== 'true') return;
    targetX = cx;
    targetY = cy;
    x ??= cx;
    y ??= cy;
    pointer.style.transform = `translate3d(${cx}px,${cy}px,0)`;
    pointer.classList.toggle('hot', !!event.target.closest('a,button,.project'));
    document.documentElement.classList.add('tracking');
    if (!tracking) move();
  });
  document.addEventListener('pointerleave',resetPointer);
  document.addEventListener('keydown',resetPointer);
  addEventListener('blur',resetPointer);
  new MutationObserver(resetPointer).observe(modal,{attributes:true,attributeFilter:['open']});
  syncPointer();

  function wave(event) {
    const el = event.target.closest('.ripple');
    if (!el || reduced || (event.type === 'click' && event.detail)) return;
    const rect = el.getBoundingClientRect();
    const px = event.type === 'click' ? rect.width/2 : event.clientX-rect.x;
    const py = event.type === 'click' ? rect.height/2 : event.clientY-rect.y;
    const size = 2*Math.hypot(Math.max(px,rect.width-px),Math.max(py,rect.height-py));
    const dot = document.createElement('i');
    dot.className = 'wave';
    dot.style.cssText = `width:${size}px;height:${size}px;left:${px-size/2}px;top:${py-size/2}px`;
    el.append(dot);
    const anim = dot.animate([
      {transform:'scale(.02)',background:'rgba(220,38,38,.35)',opacity:1},
      {transform:'scale(1)',background:'rgba(153,27,27,0)',opacity:0}
    ],{duration:630,easing:'ease-out'});
    anim.onfinish = anim.oncancel = () => dot.remove();
  }
  document.addEventListener('pointerdown', wave);
  document.addEventListener('click',wave);
})();
