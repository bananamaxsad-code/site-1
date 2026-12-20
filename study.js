// A small, rotating point cloud. Project on the CPU when WebGL is unavailable.
// Leave both the geometry and the second GL context out of the initial load.
new IntersectionObserver(([entry], observer) => {
  if (!entry.isIntersecting) return;
  observer.disconnect();
  startStudy(entry.target);
}, {rootMargin:'80px'}).observe(document.querySelector('#study'));

function startStudy(canvas) {
  const pause = document.querySelector('#pause');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motion.matches;
  const points = [];
  const {cos, sin, PI} = Math;
  function point(a,r,y,light) {
    points.push(sin(a)*r, y, cos(a)*r, light);
  }
  for (let i=0; i<15; i++) {
    const a = i*2*PI/15;
    const size = .81 + .19*cos(5*a);
    for (let j=0; j<=52; j++) {
      const t = j/52;
      for (let lane=-3; lane<=3; lane++) {
        const r = .04+t*(1.4-.47*t)*size;
        const y = -.17 + .47*sin(PI*t*1.35) - .15*t + .04*cos(lane+3*t);
        const u = a + .55*t + .05*lane*sin(PI*t);
        point(u,r,y,(lane === 0 || Math.abs(lane) === 3) ? .93 : .48);
      }
      const rise = .87 + .17*sin(a*12);
      const ray = t*(1.55-.65*t) * size;
      point(a+.1,ray,-.17+rise*t*t,.85);
      if (j === 52) for (let k=0;k<6;k++) point(a+.1+k*.007,ray,-.16+rise+k*.008,1.15);
    }
  }
  const data = new Float32Array(points);
  const gl = canvas.getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:true});
  const focus = {x:0, y:0, strength:0};
  let tilt = .49, scale = 1;
  let draw, lost = false;

  function configureGL() {
    const program = gl.createProgram();
    function shader(type,source) {
      const s = gl.createShader(type);
      gl.shaderSource(s,source);
      gl.compileShader(s);
      gl.attachShader(program,s);
      gl.deleteShader(s);
    }
    shader(gl.VERTEX_SHADER,`
      attribute vec4 pos;
      uniform float angle;
      uniform float tilt, pointScale;
      uniform vec3 focus;
      varying float light;
      varying float nearTip;
      void main() {
        float x = cos(angle)*pos.x - sin(angle)*pos.z;
        float z = sin(angle)*pos.x + cos(angle)*pos.z;
        float y = pos.y*cos(tilt) - z*sin(tilt);
        float depth = pos.y*sin(tilt) + z*cos(tilt);
        vec2 screen = vec2((x-.18*y)*.56,(y+.16*x)*.76);
        vec2 delta = focus.xy-screen;
        nearTip = focus.z * (1.-smoothstep(.0,.51,length(delta*vec2(1.55,1.))));
        screen += nearTip*(delta*.31 + vec2(0.,.04));
        light = pos.w * (.76 + .39*depth);
        gl_Position = vec4(screen,0.,1.);
        gl_PointSize = pointScale * (2.6 + 1.5*light + 1.2*nearTip);
      }`);
    shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying float light;
      varying float nearTip;
      void main() {
        if (distance(gl_PointCoord,vec2(.5))>.48) discard;
        gl_FragColor = vec4(vec3(1.,.11,.08)*light + vec3(.52,.14,.12)*nearTip,light+nearTip);
      }`);
    gl.linkProgram(program);
    gl.useProgram(program);
    const loc = gl.getAttribLocation(program,'pos');
    const angle = gl.getUniformLocation(program,'angle');
    const pitch = gl.getUniformLocation(program,'tilt');
    const pointer = gl.getUniformLocation(program,'focus');
    const pointScale = gl.getUniformLocation(program,'pointScale');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,4,gl.FLOAT,false,0,0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE);
    draw = rotation => {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(angle,rotation);
      gl.uniform1f(pitch,tilt);
      gl.uniform1f(pointScale,scale);
      gl.uniform3f(pointer,focus.x,focus.y,focus.strength);
      gl.drawArrays(gl.POINTS,0,data.length/4);
    };
  }
  if (gl) {
    configureGL();
    canvas.addEventListener('webglcontextlost',event => {
      event.preventDefault();
      lost=true;
      sync();
    });
    canvas.addEventListener('webglcontextrestored',() => {
      configureGL();
      lost=false;
      sync();
    });
  } else {
    const ctx = canvas.getContext('2d');
    draw = rotation => {
      const s = sin(rotation), c = cos(rotation), ct = cos(tilt), st = sin(tilt);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle = '#f21c19';
      ctx.globalCompositeOperation = 'lighter';
      for (let i=0; i<data.length; i+=4) {
        const x=c*data[i]-s*data[i+2], z=s*data[i]+c*data[i+2];
        const y=data[i+1]*ct-z*st;
        const px=(x-.18*y)*.56, py=(y+.16*x)*.76;
        const dx=focus.x-px, dy=focus.y-py;
        const near=focus.strength * Math.max(0,1-Math.hypot(dx*1.55,dy)/.51);
        const depth=data[i+1]*st+z*ct;
        ctx.fillStyle = near>.45 ? '#ff4f43' : '#f21c19';
        ctx.globalAlpha = Math.min(1,data[i+3]*(.76+.39*depth)+near);
        const side = (3+near)*scale;
        ctx.fillRect((1+px+dx*near*.31)*canvas.width/2,
          (1-py-(dy*.31+.04)*near)*canvas.height/2,side,side);
      }
    };
  }

  let angle=0, heading=0, pitch=.49, last=0, frame=0, visible=false, paused=false;
  let hover=false, drag=null, px=0, py=0;
  const clampTilt = value => Math.max(-1.25,Math.min(1.25,value));
  function request() {
    if (!frame && visible && !document.hidden && !lost) frame=requestAnimationFrame(tick);
  }
  function tick(time) {
    frame=0;
    if (time-last < 28) {request();return;}
    const dt=Math.min(.06,(time-last)/1000);
    last=time;
    const auto=!paused && !reduced && drag===null && !hover;
    if (auto) heading+=dt*.32;
    const follow=hover && drag===null && !reduced;
    const yaw=heading+(follow ? px*.86 : 0);
    const targetTilt=clampTilt(pitch+(follow ? py*.61 : 0));
    const strength=hover && !reduced ? 1 : 0;
    const blend=reduced ? 1 : 1-Math.exp(-dt*(drag ? 23 : 8));
    angle+=(yaw-angle)*blend;
    tilt+=(targetTilt-tilt)*blend;
    focus.x+=(px-focus.x)*blend;
    focus.y+=(py-focus.y)*blend;
    focus.strength+=(strength-focus.strength)*blend;
    draw(angle);
    const delta=Math.abs(yaw-angle)+Math.abs(tilt-targetTilt)+Math.abs(focus.strength-strength);
    if (auto || delta>.0005 || (strength && Math.hypot(focus.x-px,focus.y-py)>.001)) request();
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame=0;
    pause.hidden=reduced;
    if (reduced) {hover=false;focus.strength=0;}
    request();
  }

  function locate(e) {
    const rect=canvas.getBoundingClientRect();
    px=2*(e.clientX-rect.left)/rect.width-1;
    py=1-2*(e.clientY-rect.top)/rect.height;
  }
  function rotate(e) {
    if (!e.isPrimary || (reduced && !drag)) return;
    locate(e);
    hover=true;
    if (drag) {
      heading=drag.yaw+(px-drag.x)*PI;
      pitch=clampTilt(drag.tilt+(py-drag.y)*1.5);
    }
    request();
  }
  canvas.addEventListener('pointermove',rotate);
  // A fast swipe can finish before the browser delivers the last move.
  canvas.addEventListener('pointerup',e => {if (drag) rotate(e);});
  canvas.addEventListener('pointerdown',e => {
    if (!e.isPrimary || e.button!==0) return;
    locate(e);
    canvas.setPointerCapture(e.pointerId);
    hover=true;
    heading=angle;
    pitch=tilt;
    drag={x:px,y:py,yaw:angle,tilt};
    request();
  });
  function release() {
    drag=null;
    hover=false;
    request();
  }
  canvas.addEventListener('lostpointercapture',release);
  canvas.addEventListener('pointerleave',() => {if (!drag) release();});
  canvas.addEventListener('keydown',e => {
    const step = PI/12;
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    hover=false;
    if (e.key==='ArrowLeft') heading-=step;
    if (e.key==='ArrowRight') heading+=step;
    if (e.key==='ArrowUp') pitch=clampTilt(pitch+step);
    if (e.key==='ArrowDown') pitch=clampTilt(pitch-step);
    request();
  });
  document.addEventListener('visibilitychange',sync);
  pause.onclick=() => {
    paused=!paused;
    if (paused) {
      heading=angle;
      pitch=tilt;
      hover=false;
      focus.strength=0;
      if (!lost) draw(angle);
    }
    pause.setAttribute('aria-label',paused ? 'Начать вращение' : 'Остановить вращение');
    pause.querySelector('path').setAttribute('d',paused ? 'M6 4v16l13-8Z' : 'M8 5v14M16 5v14');
    sync();
  };
  motion.addEventListener('change', event => {
    reduced = event.matches;
    sync();
  });
  new IntersectionObserver(([entry]) => {visible=entry.isIntersecting; sync();}).observe(canvas);
  new ResizeObserver(() => {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if (!w || !h) return;
    const ratio=Math.min(2,Math.sqrt(650000/(w*h)));
    scale=ratio/2;
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
    sync();
  }).observe(canvas);
}
