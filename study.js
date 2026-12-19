// A small, rotating point cloud. Project on the CPU when WebGL is unavailable.
(() => {
  const canvas = document.querySelector('#study');
  const pause = document.querySelector('#pause');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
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
  let draw;

  if (gl) {
    const program = gl.createProgram();
    function shader(type,source) {
      const s = gl.createShader(type);
      gl.shaderSource(s,source);
      gl.compileShader(s);
      gl.attachShader(program,s);
    }
    shader(gl.VERTEX_SHADER,`
      attribute vec4 pos;
      uniform float angle;
      varying float light;
      void main() {
        float x = cos(angle)*pos.x - sin(angle)*pos.z;
        float z = sin(angle)*pos.x + cos(angle)*pos.z;
        float y = pos.y*.87 - z*.47;
        light = pos.w * (.76 + .39*z);
        gl_Position = vec4((x-.18*y)*.56,(y+.16*x)*.79,0.,1.);
        gl_PointSize = 2.6 + 1.5*light;
      }`);
    shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying float light;
      void main() {
        if (distance(gl_PointCoord,vec2(.5))>.48) discard;
        gl_FragColor = vec4(vec3(1.,.11,.08)*light,light);
      }`);
    gl.linkProgram(program);
    gl.useProgram(program);
    const loc = gl.getAttribLocation(program,'pos');
    const angle = gl.getUniformLocation(program,'angle');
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
      gl.drawArrays(gl.POINTS,0,data.length/4);
    };
  } else {
    const ctx = canvas.getContext('2d');
    draw = rotation => {
      const s = sin(rotation), c = cos(rotation);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle = '#f21c19';
      ctx.globalCompositeOperation = 'lighter';
      for (let i=0; i<data.length; i+=4) {
        const x=c*data[i]-s*data[i+2], z=s*data[i]+c*data[i+2];
        const y=data[i+1]*.87-z*.47;
        ctx.globalAlpha = Math.min(1,data[i+3]*(.76+.39*z));
        ctx.fillRect((1+(x-.18*y)*.56)*canvas.width/2,(1-(y+.16*x)*.79)*canvas.height/2,3,3);
      }
    };
  }

  let angle=0, last=0, frame, visible=false, paused=false;
  function tick(time) {
    if (time-last >= 33) {
      angle += Math.min(60,time-last)*.00032;
      last = time;
      draw(angle);
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    pause.hidden=motion.matches;
    if (!visible) return;
    draw(angle);
    if (!paused && !motion.matches) frame=requestAnimationFrame(tick);
  }
  pause.onclick=() => {
    paused=!paused;
    pause.setAttribute('aria-label',paused ? 'Начать вращение' : 'Остановить вращение');
    pause.querySelector('path').setAttribute('d',paused ? 'M6 4v16l13-8Z' : 'M8 5v14M16 5v14');
    sync();
  };
  motion.addEventListener('change',sync);
  new IntersectionObserver(([entry]) => {visible=entry.isIntersecting; sync();}).observe(canvas);
  new ResizeObserver(() => {
    canvas.width=Math.round(canvas.clientWidth*2);
    canvas.height=Math.round(canvas.clientHeight*2);
    sync();
  }).observe(canvas);
})();
