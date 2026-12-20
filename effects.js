(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const precise = matchMedia('(hover: hover) and (pointer: fine)');
  const lily = document.querySelector('#lily');
  const toggle = document.querySelector('#petal-switch');
  const pointer = document.querySelector('#petal-pointer');
  const tip = document.querySelector('#tip');
  const thread = document.querySelector('#thread');
  const pollen = document.querySelector('#pollen');
  const modal = document.querySelector('dialog');
  const drift = document.querySelector('#drift');
  const ctx = drift.getContext('2d');
  const random = Math.random;
  const tau = 2 * Math.PI;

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
  let width, height, travel = 0, speed = 0, prevY = scrollY, driftFrame = 0;
  function driftPaint() {
    ctx.clearRect(0,0,width,height);
    const mobile = width <= 720;
    const base = Math.max(.4, 1 - scrollY/height);
    for (const [x,y,r,o] of sparks) {
      ctx.fillStyle = '#f62018';
      ctx.globalAlpha = base * o * (x < .43 || mobile ? .34 : .83);
      const top = ((y + travel * (.2 + r*.3)) % 1 + 1) % 1;
      ctx.fillRect(x * width + Math.sin(top*12)*14,top*height,r,r*1.3);
    }
    for (const [x,y,size,angle,alpha,sprite] of petals) {
      const z = size / 70;
      const offset = motion.matches ? 0 : travel*(.55 + z);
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
    width = innerWidth;
    height = innerHeight;
    const dpr = Math.min(devicePixelRatio, 1.5);
    drift.width = width*dpr;
    drift.height = height*dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    driftPaint();
  }
  function driftTick() {
    travel += speed;
    speed *= .91;
    driftPaint();
    driftFrame = Math.abs(speed) > .00008 && !motion.matches ? requestAnimationFrame(driftTick) : 0;
  }
  addEventListener('resize',resizeDrift);
  addEventListener('scroll',() => {
    const delta = scrollY - prevY;
    prevY = scrollY;
    if (motion.matches) return;
    speed = Math.min(.025,Math.max(-.025, speed + delta * .000055));
    if (!driftFrame) driftFrame = requestAnimationFrame(driftTick);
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
    toggle.hidden = motion.matches || !precise.matches;
    speed = travel = 0;
    driftPaint();
  }
  precise.addEventListener('change', syncPointer);
  motion.addEventListener('change', syncPointer);
  toggle.addEventListener('click', () => {
    const on = toggle.getAttribute('aria-pressed') !== 'true';
    toggle.setAttribute('aria-pressed',String(on));
    toggle.querySelector('b').textContent = on ? 'вкл' : 'выкл';
    resetPointer();
  });
  document.addEventListener('pointermove', event => {
    if (!precise.matches || motion.matches || modal.open || event.pointerType === 'touch') return;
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
    if (!el || motion.matches || (event.type === 'click' && event.detail)) return;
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

// Find the bottom of real strokes after fonts load. The small visible canvas
// only covers the lower edge and the falling area below each line of text.
function attachDrops(label) {
  const word = label.querySelector('span');
  const signature = label.classList.contains('signature');
  const marker = document.createElement('i');
  marker.style.display = 'inline-block';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  label.append(marker,canvas);
  const ctx = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let drops = [], visible = false, frame, last = 0, width, height;

  function layout() {
    const style = getComputedStyle(word);
    const size = parseFloat(style.fontSize);
    const text = word.textContent;
    width = label.offsetWidth;
    const mask = document.createElement('canvas');
    mask.width = 2*width;
    mask.height = 2*label.offsetHeight;
    const stencil = mask.getContext('2d');
    stencil.scale(2,2);
    stencil.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    stencil.letterSpacing = style.letterSpacing;
    stencil.fillText(text,0,marker.offsetTop);
    const rgba = stencil.getImageData(0,0,mask.width,mask.height).data;
    const start = Math.floor(marker.offsetTop-size*.18);
    const space = signature ? 47 : label.id === 'contact-title' ? 50 : 37;
    height = label.offsetHeight - start + space;
    canvas.width = width*2;
    canvas.height = height*2;
    canvas.style.cssText = `width:${width}px;height:${height}px;top:${start}px`;
    ctx.scale(2,2);

    const isInk = (x,y) => rgba[(y*mask.width+x)*4+3]>165;
    drops = [];
    for (let i=0;i<text.length;i++) {
      if (text[i]===' ' || (i%4 === 1 && text[i]!=='?')) continue;
      const left = stencil.measureText(text.slice(0,i)).width;
      const right = stencil.measureText(text.slice(0,i+1)).width;
      const preferred = left+(right-left)*(.5+.18*Math.sin(i*17));
      let best = -Infinity, x, y;
      for (let px = Math.ceil(2*left+2); px<right*2-1; px++) {
        for (let py = mask.height-1; py>2*start; py--) {
          if (!isInk(px,py)) continue;
          // Prefer the middle of solid strokes, including descenders.
          const side = Math.max(2,Math.round(size*.058));
          const solid = isInk(px-side,py-2) && isInk(px+side,py-2);
          const score = py - .19*Math.abs(px-2*preferred) + (solid ? 6 : 0);
          if (score>best) {best=score; x=px*.5; y=py*.5-start;}
          break;
        }
      }
      if (x==null) continue;
      const k = drops.length;
      const r = Math.max(1.45,Math.min(4.4,size*(.037+.013*(k%2))));
      const length = Math.min(height-y-8, (signature ? 11 : 17) + Math.min(size,90)*.29*(.5+.5*Math.cos(k*11)));
      drops.push({x,y,r,k,length});
    }
    sync();
  }

  function draw(time) {
    if (!motion.matches) frame = requestAnimationFrame(draw);
    if (!motion.matches && time-last < 32) return;
    last = time;
    ctx.clearRect(0,0,width,height);
    for (const {x,y,r,k,length} of drops) {
      const phase = motion.matches ? .33+.38*(k%2) : (time/(4800+k*277)+k*.382) % 1;
      const stretch = Math.min(1,phase/.77);
      const fall = Math.min(1,Math.max(0,(phase-.77)/.19));
      const size = r*(.53+.47*stretch);
      const run = r+length*(.14+.86*stretch*stretch);
      const tip = y+run*(1-.83*Math.sqrt(fall));
      const neck = Math.max(.49,size*(1-.8*stretch));
      const dx = Math.sin(k*7.7)*size*.62;
      const paint = ctx.createLinearGradient(x-r,y,x+r,tip+4);
      paint.addColorStop(0,signature ? '#a61517' : '#dc2626');
      paint.addColorStop(.4,'#c01012');
      paint.addColorStop(.9,'#861014');
      paint.addColorStop(1,'#5d090b');
      ctx.fillStyle=paint;
      ctx.beginPath();
      ctx.moveTo(x-r*1.6,y-1);
      ctx.quadraticCurveTo(x,y-r*.87,x+r*1.6,y-1);
      ctx.bezierCurveTo(x+neck,y+1,x+dx+neck,tip-4,x+dx+neck,tip);
      ctx.quadraticCurveTo(x+dx,tip+2,x+dx-neck,tip);
      ctx.bezierCurveTo(x+dx-neck,tip-4,x-neck,y+1,x-r*1.6,y-1);
      ctx.fill();
      ctx.fillStyle='#ff777466';
      ctx.fillRect(x-neck*.52,y+1,.6,Math.max(0,(tip-y)*.77));
      const cy = y+run+(height-y-run+9)*fall*fall;
      ctx.globalAlpha=1-fall*fall;
      const bulb = ctx.createRadialGradient(x+dx-size*.35,cy,0,x+dx,cy,size*1.55);
      bulb.addColorStop(0,'#e42923');
      bulb.addColorStop(.51,'#aa0b10');
      bulb.addColorStop(1,'#570407');
      ctx.fillStyle=bulb;
      ctx.beginPath();
      ctx.ellipse(x+dx,cy,size,size*(1.38+fall),0,0,Math.PI*2);
      ctx.fill();
      ctx.fillStyle='#ffb3a5';
      ctx.beginPath();
      ctx.ellipse(x+dx-size*.44,cy-.5,size*.12,size*.45,.09,0,Math.PI*2);
      ctx.fill();
      ctx.globalAlpha=1;
    }
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && drops.length) draw(performance.now());
  }
  motion.addEventListener('change',sync);
  new IntersectionObserver(([entry]) => {visible=entry.isIntersecting;sync();}).observe(label);
  new ResizeObserver(layout).observe(label);
}
document.fonts.ready.then(() => document.querySelectorAll('.bleeds').forEach(attachDrops));
