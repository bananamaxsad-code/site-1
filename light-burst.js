// Adaptation of Animata Light Burst by hari for a two-line HTML heading.
// https://animata.design/docs/text/light-burst
(() => {
  const title = document.querySelector('.intro h1');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'burst';
  const gl = canvas.getContext('webgl2',{antialias:false,depth:false});
  if (!gl) return; // CSS provides a static fallback.

  const program = gl.createProgram();
  function compile(type,source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, '#version 300 es\n'+source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  compile(gl.VERTEX_SHADER,`
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
      gl_Position = vec4(p, 0., 1.);
    }`);
  compile(gl.FRAGMENT_SHADER,`
    precision highp float;
    uniform sampler2D letters;
    uniform vec2 resolution, origin;
    uniform float seconds, grow;
    uniform vec3 weights[12];
    out vec4 glow;

    float rand(vec2 p) {
      vec3 q = fract(p.xyx * .1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x+q.y)*q.z);
    }
    float rays(float phase, float time) {
      vec2 pos = vec2(phase, time);
      vec2 cell = floor(pos);
      vec2 f = smoothstep(vec2(0.),vec2(1.),fract(pos));
      float a = mod(cell.x, 48.), b = mod(cell.x+1., 48.);
      vec2 left = vec2(rand(vec2(a,cell.y)), rand(vec2(a,cell.y+1.)));
      vec2 right = vec2(rand(vec2(b,cell.y)), rand(vec2(b,cell.y+1.)));
      vec2 band = mix(left,right,f.x);
      return mix(band.x,band.y,f.y);
    }
    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec2 delta = uv-origin;
      vec2 px = delta*resolution;
      float sector = atan(px.y,px.x)*7.639437+24.;
      float power = rays(sector+seconds*.24, seconds*.4);
      // One shared radial sample per step. Channel-specific weights give the
      // crimson fringe a longer reach without sampling the mask three times.
      float offset = rand(gl_FragCoord.xy);
      vec3 sum = vec3(0.);
      for (int n=0;n<12;n++) {
        float k = (float(n)+offset)/12.;
        float lit = texture(letters,uv-delta*(grow*.56*k*k)).a;
        sum += weights[n] * smoothstep(.3,1.,lit);
      }
      float edge = max(abs(uv.x-.5),abs(uv.y-.5));
      float strength = (.14+1.15*power*power)*(1.-smoothstep(.36,.5,edge));
      vec3 rgb = min(sum * strength, vec3(1.)) * vec3(1.,.28,.24);
      glow = vec4(rgb, max(rgb.r,max(rgb.g,rgb.b)));
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const param = name => gl.getUniformLocation(program,name);
  const center = param('origin'), clock = param('seconds'), progress = param('grow');
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  // Quadratic spacing keeps the densest samples right next to each glyph.
  const weights = new Float32Array(36);
  [.56,.42,.36].forEach((extent,c) => {
    let total = 0;
    for (let i=0;i<12;i++) {
      const t = (i+.5)/12;
      const distance = .56*t*t/extent;
      const w = distance < 1 ? t*Math.exp(-3.2*distance) : 0;
      weights[i*3+c] = w;
      total += w;
    }
    for (let i=0;i<12;i++) weights[i*3+c] /= total;
  });
  gl.uniform3fv(param('weights[0]'),weights);
  const mask = document.createElement('canvas');
  const context = mask.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motion.matches;
  const resolution = param('resolution');
  const compact = matchMedia('(max-width: 720px), (pointer: coarse)');
  title.prepend(canvas);

  let density = 1, slowFrames = 0;
  function sizeBuffer() {
    // Limit the pixel budget independently of the phone's physical DPR.
    const budget = compact.matches ? 90000 : 226000;
    const detail = Math.min(.72,Math.sqrt(budget/(mask.width*mask.height))) * density;
    canvas.width = Math.max(1,Math.round(mask.width*detail));
    canvas.height = Math.max(1,Math.round(mask.height*detail));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(resolution,canvas.width,canvas.height);
  }

  function rasterize() {
    const w = canvas.offsetWidth, h = canvas.offsetHeight;
    if (!w || !h || !canvas.isConnected) return;
    mask.width = w;
    mask.height = h;
    density = 1;
    slowFrames = 0;
    sizeBuffer();
    context.fillStyle = '#fff';
    for (const line of title.querySelectorAll('span')) {
      const css = getComputedStyle(line);
      context.font = css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
      context.letterSpacing = css.letterSpacing;
      const text = line.textContent.toUpperCase();
      const m = context.measureText(text);
      const baseline = (line.offsetHeight+m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2;
      context.fillText(text,line.offsetLeft-canvas.offsetLeft,line.offsetTop-canvas.offsetTop+baseline);
    }
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mask);
    sync();
  }


  let x=.5, y=.5, tx=.5, ty=.5, elapsed=0, last=0, frame, visible=false;
  function draw(time) {
    const dt = Math.min((time-last)/1000,.1);
    // Keep cadence synchronized with the display. Skip only the redundant
    // callbacks on displays above 100 Hz, without accumulating a time error.
    if (dt >= .010 || reduced) {
      if (dt>.023 && density>.63 && elapsed>.5) {
        if (++slowFrames === 8) {
          density *= .79;
          sizeBuffer();
          slowFrames = 0;
        }
      } else {
        slowFrames = Math.max(0,slowFrames-1);
      }
      elapsed += dt;
      last = time;
      const follow = 1-Math.exp(-11*dt);
      x += (tx-x)*follow;
      y += (ty-y)*follow;
      gl.uniform2f(center, reduced ? .5 : x, reduced ? .5 : y);
      gl.uniform1f(clock, reduced ? 0 : elapsed);
      gl.uniform1f(progress,reduced ? 1 : 1-Math.max(0,1-elapsed/.9)**3);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    if (!reduced) frame = requestAnimationFrame(draw);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || !canvas.isConnected) return;
    last = performance.now()-17;
    draw(performance.now());
  }
  title.addEventListener('pointermove',e => {
    if (reduced || e.pointerType === 'touch') return;
    const box = canvas.getBoundingClientRect();
    tx = (e.clientX-box.left)/box.width;
    ty = 1-(e.clientY-box.top)/box.height;
  });
  title.addEventListener('pointerleave', () => {tx=ty=.5;});
  motion.addEventListener('change', event => {
    reduced = event.matches;
    sync();
  });
  document.addEventListener('visibilitychange',sync);
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    canvas.remove();
  });
  document.fonts.ready.then(rasterize);
  new ResizeObserver(rasterize).observe(title);
  new IntersectionObserver(([entry]) => {visible=entry.isIntersecting;sync();}).observe(title);
})();
