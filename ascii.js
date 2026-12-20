// One sampler and one cached glyph matrix per preview. Only a few glyphs
// change on each tick. No image reads during animation or scrolling.
class AsciiImage {
  static ramp = ' .:-=+*%#@';
  static palette = ['#450a0a','#701014','#981117','#bc1c20','#dc2626',
    '#ed3636','#f44c4c','#f76969','#fa8585','#fca5a5'];

  constructor(frame) {
    this.frame = frame;
    this.art = frame.querySelector('.artwork');
    this.img = frame.querySelector('img');
    this.canvas = frame.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.readout = frame.querySelector('.resolution');
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.motion.addEventListener('change', () => this.sync());
    document.addEventListener('visibilitychange', () => this.sync());
    this.img.addEventListener('load', () => this.render());
    new ResizeObserver(() => {
      cancelAnimationFrame(this.resize);
      this.resize = requestAnimationFrame(() => this.render());
    }).observe(this.art);
    new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      if (this.visible) this.render();
      this.sync();
    }).observe(frame);
  }

  render() {
    // Defer the glyph pass until the cover enters the viewport. It can
    // otherwise compete with the flower's first bloom on mobile.
    if (!this.visible) return;
    const {clientWidth:w,clientHeight:h} = this.art;
    if (!this.img.naturalWidth || !w || !h) return;
    const mobile = innerWidth <= 720;
    const cols = Math.min(mobile ? 74 : 144, Math.ceil(w/(mobile ? 5.6 : 5.25)));
    const rows = Math.round(cols * h / w * .62);
    const key = [cols,rows,this.img.currentSrc].join('/');
    if (key === this.key) return;
    this.key = key;
    this.cols = cols;
    const sample = document.createElement('canvas');
    sample.width = cols;
    sample.height = rows;
    const ctx = sample.getContext('2d');
    // Crop the same region as object-fit:cover.
    const ratio = Math.max(w/this.img.naturalWidth,h/this.img.naturalHeight);
    const cw = w/ratio, ch = h/ratio;
    ctx.drawImage(this.img,(this.img.naturalWidth-cw)/2,(this.img.naturalHeight-ch)/2,cw,ch,0,0,cols,rows);
    let data;
    try {
      data = ctx.getImageData(0,0,cols,rows).data;
    } catch {
      // Cross-origin images (including some file:// URLs) cannot be sampled.
      this.frame.classList.remove('sampled');
      this.readout.textContent = 'RGB';
      this.matrix = null;
      this.sync();
      return;
    }
    const {ramp} = AsciiImage;
    this.matrix = new Uint8Array(cols*rows);
    this.canvas.width = cols*12;
    this.canvas.height = rows*19;
    this.ctx.font = 'bold 18px "Courier New",monospace';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    for (let i=0; i<this.matrix.length; i++) {
      const p = i*4;
      const luma = (.299*data[p] + .587*data[p+1] + .114*data[p+2]) * data[p+3] / 65025;
      const shade = Math.min(1, Math.max(0,luma-.055)**.68 * 1.22);
      const index = this.matrix[i] = Math.round(shade*(ramp.length-1));
      if (index) this.glyph(i,index);
    }
    this.readout.textContent = cols + ' × ' + rows;
    this.frame.classList.add('sampled');
    this.sync();
  }

  glyph(i, index) {
    const x = (i % this.cols) * 12, y = Math.floor(i/this.cols) * 19;
    this.ctx.clearRect(x,y,12,19);
    this.ctx.fillStyle = AsciiImage.palette[index];
    this.ctx.fillText(AsciiImage.ramp[index],x+6,y+10);
  }

  sync() {
    clearInterval(this.timer);
    if (document.hidden || !this.visible || this.motion.matches || !this.matrix || this.hidden) return;
    const matrix = this.matrix;
    this.timer = setInterval(() => {
      // Vary adjacent shades without resampling the source.
      for (let n=0; n<Math.ceil(matrix.length/90); n++) {
        const i = Math.floor(Math.random()*matrix.length);
        if (matrix[i]) this.glyph(i, matrix[i] - (Math.random() < .33 ? 1 : 0));
      }
    },220);
  }
}
