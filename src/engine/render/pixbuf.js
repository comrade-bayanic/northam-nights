// Low-res pixel buffer pipeline (adapted from the main game): the world is
// drawn into a buffer at 1/PIX resolution (demo code still thinks in
// full-canvas coordinates — the buffer ctx is pre-scaled by 1/pix), a
// pointwise saturate/contrast filter pass runs on the small buffer, then
// it's nearest-upscaled. Text/UI drawn in the crisp pass stays sharp.
export class Pixbuf {
  constructor(w, h, pix = 3){
    this.w = w; this.h = h; this.pix = pix;
    this.buf = document.createElement("canvas");
    this.buf.width = Math.ceil(w / pix); this.buf.height = Math.ceil(h / pix);
    this.bctx = this.buf.getContext("2d");
    this.bctx.imageSmoothingEnabled = false;
    this.filt = document.createElement("canvas");
    this.filt.width = this.buf.width; this.filt.height = this.buf.height;
    this.fctx = this.filt.getContext("2d");
    this.fctx.imageSmoothingEnabled = false;
  }
  // worldDraw receives the buffer ctx (already scaled by pix); crispDraw
  // receives the full-res ctx.
  run(mainCtx, worldDraw, crispDraw){
    const { bctx, fctx, pix, w, h } = this;
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, this.buf.width, this.buf.height);
    // Demos draw in full-canvas coordinates; scale DOWN into the small buffer.
    bctx.setTransform(1 / pix, 0, 0, 1 / pix, 0, 0);
    worldDraw(bctx);
    fctx.setTransform(1, 0, 0, 1, 0, 0);
    fctx.filter = "saturate(1.10) contrast(1.04)";
    fctx.drawImage(this.buf, 0, 0);
    fctx.filter = "none";
    mainCtx.imageSmoothingEnabled = false;
    mainCtx.setTransform(1, 0, 0, 1, 0, 0);
    mainCtx.clearRect(0, 0, w, h);
    mainCtx.drawImage(this.filt, 0, 0, w, h);
    if (crispDraw) crispDraw(mainCtx);
  }
}
