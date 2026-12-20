// Lycoris radiata. Cache each tepal as a transparent, tightly cropped sprite.
// The stem, six joints and filaments are posed separately on every frame.
(() => {
  const canvas = document.getElementById('lily');
  const flower = document.querySelector('#flower');
  // Bake the petal textures once. Resize only the compositing surface.
  const scale = Math.min(1.24, Math.max(.85, canvas.clientWidth * devicePixelRatio / 900));
  canvas.width = Math.round(1000 * scale);
  canvas.height = Math.round(1100 * scale);
  const ctx = canvas.getContext('2d');
  function resize() {
    const cap = innerWidth <= 720 ? 780 : 1260;
    const w = Math.min(cap, Math.ceil(canvas.clientWidth * devicePixelRatio));
    if (canvas.width !== w) {
      canvas.width = w;
      canvas.height = Math.round(w * 1.1);
    }
    ctx.setTransform(w/1000,0,0,canvas.height/1100,0,0);
    ctx.lineCap = 'round';
  }
  const {sin, cos, abs, PI} = Math;
  let seed = 53959;
  const random = () => (seed = Math.imul(48271, seed) & 0x7fffffff) / 2147483648;
  const jitter = n => (random() * 2 - 1) * n;
  const clamp = t => Math.max(0, Math.min(1, t));

  function line(path, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(typeof path === 'string' ? new Path2D(path) : path);
  }

  function gradient(x, y, x1, y1, stops) {
    const g = ctx.createLinearGradient(x, y, x1, y1);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    return g;
  }

  function stem(path, width, light, dark) {
    const axis = new Path2D(path);
    ctx.save();
    line(axis, '#190307', width+1);
    line(axis, dark, width);
    ctx.translate(-width*.24,0);
    line(axis, light, width*.49);
    ctx.restore();
  }

  // Draw the silky surface of a tepal. Each short span connects two cross
  // sections of a twisting ribbon. Its centre, rim and veins reflect different
  // amounts of light. Shade straight into the backing store to avoid hairlines.
  let pixels = ctx.createImageData(canvas.width, canvas.height);
  const colors = new Uint32Array(512);
  for (let i = 0; i < 512; i++) {
    const u = i / 255;
    const r = Math.min(255, i);
    const g = 3 + 13 * u + 138 * Math.max(0, u - 1);
    const b = 6 + 13 * u + 100 * Math.max(0, u - 1);
    colors[i] = (255 << 24) | (b << 16) | (g << 8) | r;
  }
  let bitmap = new Uint32Array(pixels.data.buffer);

  let bounds;
  function span(a, b, c, d, light, glint, veins) {
    const x0 = Math.min(a.x, b.x, c.x, d.x), x1 = Math.max(a.x, b.x, c.x, d.x);
    const y0 = Math.min(a.y, b.y, c.y, d.y), y1 = Math.max(a.y, b.y, c.y, d.y);
    bounds.x = Math.min(bounds.x, x0);
    bounds.y = Math.min(bounds.y, y0);
    bounds.right = Math.max(bounds.right, x1);
    bounds.bottom = Math.max(bounds.bottom, y1);
    // Interpolate across the width, independent of the direction of the curl.
    const dx = (b.x + c.x - d.x - a.x) / 2;
    const dy = (b.y + c.y - d.y - a.y) / 2;
    const len = dx * dx + dy * dy || 1;
    const ox = (a.x + d.x) / 2, oy = (a.y + d.y) / 2;
    for (let y = Math.max(0, Math.ceil(y0)); y <= y1 && y < canvas.height; y++) {
      let lo = x1, hi = x0;
      let p = d;
      for (const q of [a, b, c, d]) {
        if ((q.y > y) !== (p.y > y)) {
          const x = p.x + (q.x - p.x) * (y - p.y) / (q.y - p.y);
          lo = Math.min(x, lo);
          hi = Math.max(x, hi);
        }
        p = q;
      }
      for (let x = Math.max(0, Math.ceil(lo)); x <= hi && x < canvas.width; x++) {
        const f = clamp(((x - ox) * dx + (y - oy) * dy) / len);
        const t = 2 * f - 1;
        const edge = abs(t) > .94 ? .23 : 0;
        const highlight = 1 - abs(t - glint);
        const shine = Math.max(0, highlight) ** 4;
        const intensity = light * (.59 + t * .14 + shine * .56 + edge + veins[f * 127 | 0]);
        bitmap[y * canvas.width + x] = colors[Math.min(511, Math.max(0, intensity * 255 + jitter(13))) | 0];
      }
    }
  }

  // Cubic control points are given in the plane of the illustration.
  function petal(points, width, energy, twist = 1) {
    bounds = { x:canvas.width, y:canvas.height, right:0, bottom:0 };
    const phase = random() * 6.28;
    const veins = Array.from({length:128}, (_, i) =>
      jitter(.082) + .043 * sin(i * .83) + (abs(i - 62) < 3 ? -.13 : 0));
    const segments = (points.length - 2) / 6;
    let left, right;
    for (let k = 0; k < segments; k++) {
      const [x0, y0, x1, y1, x2, y2, x3, y3] = points.slice(k * 6);
      for (let j = 0; j <= 100; j++) {
        const t = j / 100, v = 1 - t, s = (k + t) / segments;
        const x = v**3*x0 + 3*v*v*t*x1 + 3*t*t*v*x2 + t**3*x3;
        const y = v**3*y0 + 3*v*v*t*y1 + 3*t*t*v*y2 + t**3*y3;
        const dx = v*v*(x1-x0) + 2*v*t*(x2-x1) + t*t*(x3-x2);
        const dy = v*v*(y1-y0) + 2*v*t*(y2-y1) + t*t*(y3-y2);
        const a = Math.atan2(dy, dx) + PI / 2 + sin(s * 10 + phase) * .32;
        const w = width * (.05 + sin(PI*s)**.67) * (.79 + .24 * cos(13*s*twist + phase));
        const wave = phase + 43*s + 3*sin(s*9);
        const rim = (side, ruffle) => ({
          x: (x + side * cos(a) * w * ruffle) * scale,
          y: (y + side * sin(a) * w * ruffle) * scale
        });
        const l = rim(-1, .91 + .12*sin(wave) + .05*sin(2.4*wave));
        const r = rim(1, 1 + .14*cos(wave*1.14) + .04*sin(3.1*wave));
        if (left) {
          const shade = .85 + .25*sin(2*PI*s) + .22*sin(14*s + phase) + .07*cos(wave);
          span(left, right, r, l, energy * shade, .68*sin(phase + 8*s), veins);
        }
        left = l;
        right = r;
      }
    }
  }


  const red = gradient(0, 545, 0, 1130, [[0,'#fc241a'],[.23,'#9b130f'],[.65,'#440508'],[1,'#180307']]);
  const wine = gradient(0, 550, 0, 1060, [[0,'#9b1010'],[.25,'#480307'],[.7,'#250405'],[1,'#080406']]);
  const centers = [[327,434],[431,346],[580,347],[703,422],[525,458],[394,509]];
  const joints = centers.map(([x,y]) => ({x,y,bend:jitter(26)}));
  const threads = [[],[]];
  let layer = 0;
  function fan(index, targets, brightness = 1) {
    const [x,y] = centers[index];
    for (const [ex,ey,p,b] of targets) {
      threads[layer].push({
        index, dx:jitter(3), dy:jitter(3), ex, ey, pull:p, bend:b,
        brightness:brightness*(.73 + random()*.27), width:1.45+jitter(.38),
        lean:50*sin(ex*13+ey*4), arch:152+jitter(83), turn:jitter(.86)+.36,
        color:gradient(x,y,ex,ey,[[0,'#ba0609'],[.35,'#ff2a1b'],[.84,'#ee1c14'],[1,'#f74124']])
      });
    }
  }
  fan(1,[[204,141,-150,22],[272,99,-122,-16],[340,74,-84,-87],[227,238,-91,80],[376,141,-47,-67]],.64);
  fan(2,[[478,86,-82,-36],[541,42,-30,-131],[615,131,50,-55],[763,183,120,33],[795,244,183,9]],.74);
  fan(3,[[941,270,140,16],[885,210,177,4],[866,385,132,52]],.63);
  fan(0,[[59,281,-127,23],[102,176,-143,-30],[131,313,-120,70]],.6);
  layer = 1;

  // The six florets are deliberately asymmetric, from the back to the front.
  const sprites = [];
  function bloom(i, parts) {
    for (const [w, light, ...path] of parts) {
      petal([...centers[i], ...path], w, light);
      const x = Math.floor(bounds.x), y = Math.floor(bounds.y);
      const img = document.createElement('canvas');
      img.width = Math.ceil(bounds.right)-x+1;
      img.height = Math.ceil(bounds.bottom)-y+1;
      img.getContext('2d').putImageData(pixels,-x,-y,x,y,img.width,img.height);
      sprites.push({i, img, x:x/scale-centers[i][0], y:y/scale-centers[i][1]});
      for (let row=y;row<y+img.height;row++) {
        const offset = row*canvas.width+x;
        bitmap.fill(0,offset,offset+img.width);
      }
    }
  }

  bloom(1, [
    [14,.63, 336,374,328,227,290,304, 255,377,349,381,344,307],
    [19,.91, 369,367,358,244,435,241, 487,240,462,299,492,299],
    [14,.82, 375,329,264,376,271,440, 275,479,307,482,319,451],
    [19,.88, 424,308,441,247,503,283, 565,317,539,381,524,393],
    [18,.78, 450,300,353,320,360,394, 366,456,427,451,403,411],
    [16,1.14, 415,260,261,321,242,364, 226,403,282,425,293,391]
  ]);
  bloom(2, [
    [17,.67, 629,284,614,198,554,200, 476,200,552,321,563,255],
    [14,.91, 656,239,715,284,710,319, 701,375,676,358,684,344],
    [17,.86, 618,300,573,242,534,257, 474,277,539,392,455,398],
    [23,.94, 634,321,600,413,509,435, 460,442,399,407,443,379],
    [17,.95, 587,326,653,266,733,312, 765,333,739,382,717,364],
    [13,1.08, 575,304,506,303,502,354, 499,387,471,379,477,360]
  ]);
  bloom(0, [
    [16,.9, 270,402,213,303,199,376, 190,431,243,443,262,405],
    [17,.93, 227,391,153,410,155,490, 158,549,233,530,215,483],
    [14,1.08, 283,402,300,344,349,363, 427,393,338,443,420,460],
    [21,1.1, 268,429,223,450,200,522, 168,615,94,581,114,529],
    [18,1.01, 291,454,353,486,286,542, 222,596,202,524,244,515],
    [15,.92, 287,418,237,461,266,493, 309,543,386,490,386,546]
  ]);
  bloom(3, [
    [14,.6, 666,432,667,557,598,552, 529,548,589,491,595,521],
    [16,.92, 747,380,798,310,823,379, 848,450,753,437,778,395],
    [18,1.12, 731,387,712,325,659,341, 601,359,656,428,591,447],
    [19,.93, 722,407,774,378,837,425, 922,491,858,539,833,497],
    [19,.97, 751,382,737,490,820,514, 896,535,856,588,811,565],
    [21,1.16, 754,422,785,534,736,557, 676,586,642,533,680,504],
    [23,1.16, 739,381,599,401,607,476, 614,571,677,518,662,501]
  ]);
  bloom(4, [
    [20,1.13, 577,421,603,331,562,340, 487,358,572,414,519,430],
    [18,1.24, 492,453,481,329,412,381, 347,430,449,431,424,392],
    [20,1.18, 477,456,478,402,565,393, 632,389,610,478,640,496],
    [25,1.1, 561,432,657,492,642,577, 627,669,552,599,585,570],
    [18,1.24, 558,461,553,570,618,581, 696,594,698,637,657,653],
    [22,1.26, 478,492,532,566,489,620, 459,658,391,620,437,576]
  ]);
  bloom(5, [
    [20,.84, 321,487,317,546,301,578, 272,643,219,605,240,584],
    [20,1.2, 409,444,350,435,342,488, 337,544,382,532,393,567],
    [15,1.09, 394,498,447,427,475,480, 497,520,424,549,416,516],
    [19,1.35, 430,493,492,508,499,568, 506,630,605,639,588,590],
    [25,1.18, 386,484,310,555,344,623, 366,667,429,638,397,594],
    [19,1.32, 404,528,433,558,415,619, 406,673,346,703,323,666]
  ]);
  fan(1,[[198,211,-178,-9],[315,161,-111,-45],[368,96,-88,-99],[416,114,-52,-148]]);
  fan(2,[[566,88,84,-128],[635,76,103,-166],[705,142,121,-39],[748,105,145,-77]]);
  fan(0,[[51,226,-149,-17],[87,353,-154,21],[128,258,-177,45],[166,167,-135,-28],[183,325,-135,46],[223,244,-97,-19]]);
  fan(3,[[821,185,76,-47],[866,251,109,-58],[914,319,149,58],[937,363,153,50],[907,433,113,163],[787,266,113,-32]]);
  fan(4,[[460,145,-91,-101],[516,103,-28,-108],[593,170,54,-38],[683,206,125,-6],[571,229,125,-94],[649,298,120,56]]);
  fan(5,[[102,401,-176,81],[145,469,-143,123],[178,392,-139,71],[263,296,-105,-14],[270,396,-119,73],[333,215,-83,-41]]);

  pixels = bitmap = null;
  const silk = gradient(0,560,0,1020,[[0,'#ff6742'],[.38,'#b01b16'],[1,'#320408']]);
  // Trace the actual stem from its base using a subdivision of the cubic.
  // The head follows the tip while the lower part keeps its silhouette.
  function plant(sway, lift, cover, reach, spread) {
    const mix = (a,b) => a+(b-a)*reach;
    const ax = mix(686,709-sway*.25), ay = mix(1150,815);
    const bx = mix(709-sway*.25,513+sway*.8), by = mix(815,743);
    const cx = mix(513+sway*.8,507+sway), cy = mix(743,556+lift);
    const dx = mix(ax,bx), dy = mix(ay,by);
    const tipX = mix(dx,mix(bx,cx)), tipY = mix(dy,mix(by,cy));
    const stalk = `M${tipX} ${tipY} C${dx} ${dy} ${ax} ${ay} 686 1150`;
    ctx.globalAlpha = cover;
    stem(stalk, 17, red, wine);
    ctx.save();
    ctx.translate(-7,0);
    line(stalk, red, 1.8);
    ctx.translate(2.5,0);
    line(stalk, wine, 1.4);
    ctx.translate(-2.5,0);
    line(stalk, silk, .8);
    ctx.restore();
    ctx.translate(tipX-507,tipY-556);
    ctx.globalAlpha = cover*cover;
    for (const {x,y,bend} of joints) {
      stem(`M508 576 Q${(x+508)/2 + bend*spread} ${y+94*spread} ${x} ${y}`,7,'#c81811','#720509');
    }
    ctx.fillStyle = '#540608';
    ctx.fill(new Path2D('M505 603Q506 550 468 525Q494 529 509 558Q534 530 563 536Q521 552 512 606Z'));
    line('M508 590 Q508 561 477 528 M513 580 Q531 542 552 538','#be1d13',1.8);
  }

  // The protective bracts separate as the six florets fan out.
  const bract = new Path2D('M0 9 C-24 -13 -8 -63 5 -96 Q19 -25 0 9Z');
  const budColor = gradient(-11,-31,10,-35,[[0,'#660309'],[.47,'#fa281b'],[1,'#640208']]);
  function bud(reach,spread) {
    ctx.save();
    ctx.translate(508,559);
    ctx.rotate((1-reach)*.52);
    ctx.scale(.3+reach*.7,.2+reach*.8);
    ctx.globalAlpha=1-spread;
    for (const side of [-1,0,1]) {
      ctx.save();
      ctx.rotate(side*(.15+spread*1.35));
      if (side) ctx.scale(1,.82);
      ctx.fillStyle=budColor;
      ctx.fill(bract);
      line('M-3 -7 Q-9 -29 4 -90','#ff5936',1.25);
      ctx.restore();
    }
    ctx.restore();
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motion.matches;
  const control = document.querySelector('#lily-pause');
  let frame, visible = false, paused = false, last = 0, time = 0;
  let target = 0, wind = 0;
  let flightStart = null;
  const bloomDuration = 2.45;
  let age = reduced ? bloomDuration : 0;
  const smooth = value => {
    const u = clamp(value);
    return u*u*(3-2*u);
  };

  // Each real petal has its own mass, arc, delay and turn. Use the centre
  // of its cropped texture as the pivot so it can turn freely in flight.
  const flights = sprites.map(({i,img,x,y}) => {
    const cx = x + img.width/(2*scale);
    const cy = y + img.height/(2*scale);
    const angle = Math.atan2(centers[i][1]+cy-415, centers[i][0]+cx-500) + jitter(1.08);
    const radius = .48 + random()*.52;
    return {
      axis:Math.atan2(cx,-cy), unfurl:.61+i*.042+.14*sin(x+y),
      cx, cy, dx:500 + cos(angle)*radius*415 - centers[i][0]-cx,
      dy:414 + sin(angle)*radius*352 - centers[i][1]-cy,
      turn:(random()<.5?-1:1)*(1.55+jitter(.48))*PI,
      depth:.54+jitter(.22), phase:random()*2*PI, delay:random()*.21
    };
  });

  function fly(f, seconds) {
    const t = Math.max(0,seconds-f.delay);
    const lift = 1 - (1-clamp(t/.98))**3;
    const settle = smooth((t-1.08)/1.37);
    const out = lift*(1-settle);
    const flutter = sin(t*5+f.phase);
    const size = 1 - out*f.depth;
    const turn = f.turn*out+1.25*flutter*out;
    const arc = sin(out*PI);
    ctx.translate(f.cx+(f.dx+47*flutter)*out+arc*80*(.5-settle),
                  f.cy+(f.dy+97*t-76)*out-arc*55);
    ctx.rotate(turn);
    ctx.scale(size, size*(1-.82*out*sin(f.phase+t*4)**2));
    ctx.translate(-f.cx,-f.cy);
  }

  function filaments(list, t, breath, active, opacity) {
    if (opacity <= 0 || age<.87) return;
    for (const s of list) {
      const joint = joints[s.index];
      const x = joint.x+s.dx, y = joint.y+s.dy;
      // The tip lags behind the base as the wave crosses each floret.
      const phase = s.ex*.012 + s.ey*.009;
      const cover = age>=bloomDuration ? opacity : opacity*smooth((age-1.04-.17*sin(phase))/1.21);
      if (cover<=0) continue;
      const flutter = active*(13*sin(t*1.65-phase)+6*sin(t*2.7+phase*2));
      const ex = s.ex + flutter + (s.ex-500)*breath*.065 + wind*14;
      const ey = s.ey + active*10*cos(t*1.75+phase) - breath*12;
      ctx.globalAlpha = s.brightness * cover;
      if (cover < 1) {
        ctx.save();
        ctx.translate(x,y);
        ctx.scale(cover,cover);
        ctx.translate(-x,-y);
      }
      const curve = new Path2D();
      curve.moveTo(x,y);
      curve.bezierCurveTo(x+s.pull,y+s.bend,ex+s.pull*.14+s.lean-.6*flutter,ey+s.arch,ex,ey);
      ctx.lineWidth = s.width+.9;
      ctx.strokeStyle = '#580000';
      ctx.stroke(curve);
      ctx.lineWidth = s.width;
      ctx.strokeStyle = s.color;
      ctx.stroke(curve);
      ctx.save();
      ctx.translate(ex,ey);
      ctx.rotate(s.turn+.023*flutter);
      ctx.fillStyle = '#ef291c';
      ctx.beginPath();
      ctx.ellipse(0,0,2.1*s.width,6*s.width,0,0,2*PI);
      ctx.fill();
      line('M-1 -5Q-4 0 -1 4','#ff966e',.95);
      ctx.restore();
      if (cover < 1) ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function paint(t, now) {
    const active = reduced ? 0 : 1;
    const flight = flightStart===null ? 0 : Math.max(0,(now-flightStart)/1000);
    if (flight >= 2.67) {
      flightStart = null;
      flower.removeAttribute('aria-busy');
    }
    const cover = 1 - smooth(flight/.48) + smooth((flight-1.42)/1.21);
    const breath = active*.58*sin(t*1.48);
    const sway = active*(10*sin(t*.93)+5*sin(t*1.7)+wind*8);
    ctx.clearRect(0,0,1000,1100);
    ctx.save();
    const reach = 1-(1-clamp(.19+age*.84))**1.85;
    const spread = smooth((age-.44)/1.01);
    centers.forEach(([x,y],i) => {
      const offset = sin(t*1.4+i*1.7);
      const bloom = smooth((age-.43-.055*i)/1.01);
      joints[i].x = 508 + bloom*(x-508 + active*(offset*4 + breath*.09*(x-500)));
      joints[i].y = 542 + bloom*(y-542 + active*(cos(t*1.65+i)*6 - breath*7));
    });
    plant(sway, -breath*6, cover,reach,spread);
    if (spread<1) bud(reach,spread);
    filaments(threads[0],t,breath,active,cover);
    ctx.globalAlpha = 1;
    for (let j=0; j<sprites.length; j++) {
      const {i,img,x,y} = sprites[j];
      const f = flights[j];
      const open = age>=bloomDuration ? 1 : smooth((age-f.unfurl)/1.19);
      if (open===0) continue;
      const curl = active*(.053*sin(t*1.49+j*1.97)+.024*sin(t*2.4+i));
      ctx.save();
      ctx.translate(joints[i].x,joints[i].y);
      ctx.rotate(curl + .024*breath*(i%2 ? 1 : -1));
      ctx.scale(1+breath*.05,1+curl*.7);
      if (open<1) {
        // Unfold each ribbon about its own attachment, first lengthwise
        // and then across the vein. Leave the finished pose untouched.
        const arc = sin(open*PI);
        ctx.rotate(f.axis*(open+.055*arc));
        ctx.scale(.12+.88*open, .27+.73*open+.14*arc);
        ctx.rotate(-f.axis);
        ctx.globalAlpha=smooth(open*5);
      }
      if (flightStart!==null) fly(f,flight);
      ctx.drawImage(img,x,y,img.width/scale,img.height/scale);
      ctx.restore();
    }
    filaments(threads[1],t,breath,active,cover);
    ctx.restore();
  }

  function tick(now) {
    const dt = Math.min((now-last)/1000,.065);
    const entering = age<bloomDuration;
    if (dt >= (flightStart!==null || entering ? .01 : .026)) {
      // An early tap can release the petals without waiting for the opening.
      if (entering) age=Math.min(bloomDuration,age+dt*(flightStart===null ? 1 : 5));
      if (!paused) {
        time += dt;
        wind += (target-wind)*(1-Math.exp(-dt*2.5));
      }
      paint(time,now);
      last = now;
    }
    if (!paused || flightStart!==null) frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    control.hidden = reduced;
    flower.disabled = reduced;
    if (reduced) {
      age = bloomDuration;
      wind = target = 0;
      flightStart = null;
      flower.removeAttribute('aria-busy');
    }
    if (!visible || document.hidden) return;
    last = performance.now();
    paint(time,last);
    if ((!paused || flightStart!==null) && !reduced) frame = requestAnimationFrame(tick);
  }

  flower.addEventListener('click', () => {
    if (reduced || flightStart!==null) return;
    flightStart = performance.now();
    flower.setAttribute('aria-busy','true');
    sync();
  });
  control.addEventListener('click', () => {
    paused = !paused;
    control.setAttribute('aria-label',paused ? 'Оживить цветок' : 'Остановить движение цветка');
    control.querySelector('path').setAttribute('d',paused ? 'M6 4v16l13-8Z' : 'M8 5v14M16 5v14');
    canvas.parentElement.classList.toggle('still', paused);
    sync();
  });
  const hero = document.getElementById('home');
  hero.addEventListener('pointermove', event => {
    if (!paused && !reduced) target = 2*event.clientX/innerWidth-1;
  });
  hero.addEventListener('pointerleave', () => {target = 0;});
  motion.addEventListener('change', event => {
    reduced = event.matches;
    sync();
  });
  document.addEventListener('visibilitychange',sync);
  new IntersectionObserver(([entry]) => {visible=entry.isIntersecting;sync();}).observe(canvas);
  new ResizeObserver(() => {resize();sync();}).observe(canvas.parentElement);
})();
