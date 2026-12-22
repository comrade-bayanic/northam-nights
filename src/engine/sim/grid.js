// Uniform spatial hash grid. Rebuilt every world step; used for separation
// pairs and radius queries so large battles stay near-linear instead of O(n^2).
export class Grid {
  constructor(cell = 1){ this.cell = cell; this.map = new Map(); }
  clear(){ this.map.clear(); }
  key(cx, cy){ return cx + "," + cy; }
  insert(a){
    const cx = Math.floor(a.x / this.cell), cy = Math.floor(a.y / this.cell);
    const k = this.key(cx, cy);
    let arr = this.map.get(k);
    if (!arr){ arr = []; this.map.set(k, arr); }
    arr.push(a);
  }
  // Calls cb(actor) for every actor in cells overlapped by circle (x,y,r).
  forNeighbors(x, y, r, cb){
    const c = this.cell;
    const x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    const y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++){
      const arr = this.map.get(this.key(cx, cy));
      if (arr) for (const a of arr) cb(a);
    }
  }
}
