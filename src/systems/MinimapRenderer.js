export class MinimapRenderer {
  constructor(canvas, world, settingsManager) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.world = world;
    this.settings = settingsManager;
    this.scale = 0.72;
  }

  render(playerPos, playerYaw) {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    // Realistic muted ocean water
    ctx.fillStyle = '#1b354b';
    ctx.fillRect(0, 0, w, h);

    const rotateWithPlayer = Boolean(this.settings.get('minimapRotate'));

    ctx.save();
    ctx.translate(cx, cy);
    if (rotateWithPlayer) {
      ctx.rotate(playerYaw);
    }

    // Concrete city land deck
    const deckSize = 330 * this.scale;
    ctx.fillStyle = '#333840';
    ctx.fillRect(
      -playerPos.x * this.scale - deckSize / 2,
      -playerPos.z * this.scale - deckSize / 2,
      deckSize,
      deckSize
    );

    // Asphalt roads (GTA V map style)
    ctx.fillStyle = '#606772';
    for (const r of this.world.mapRoads) {
      const rx = (r.x - playerPos.x) * this.scale;
      const rz = (r.z - playerPos.z) * this.scale;
      ctx.fillRect(rx - (r.w * this.scale) / 2, rz - (r.l * this.scale) / 2, r.w * this.scale, r.l * this.scale);
    }

    // Building footprints
    ctx.fillStyle = '#23272e';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    for (const b of this.world.mapBuildings) {
      const bx = (b.x - playerPos.x) * this.scale;
      const bz = (b.z - playerPos.z) * this.scale;
      const bw = b.w * this.scale;
      const bd = b.d * this.scale;
      ctx.fillRect(bx - bw / 2, bz - bd / 2, bw, bd);
      ctx.strokeRect(bx - bw / 2, bz - bd / 2, bw, bd);
    }

    // Central plaza roundabout
    ctx.strokeStyle = '#d4d8df';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-playerPos.x * this.scale, -playerPos.z * this.scale, 15.5 * this.scale, 0, Math.PI * 2);
    ctx.stroke();

    // Ramp marker
    for (const ramp of this.world.ramps) {
      const mx = ((ramp.minX + ramp.maxX) / 2 - playerPos.x) * this.scale;
      const mz = ((ramp.minZ + ramp.maxZ) / 2 - playerPos.z) * this.scale;
      ctx.fillStyle = '#e5a93c';
      ctx.fillRect(mx - 4, mz - 5, 8, 10);
    }

    ctx.restore();

    // Player directional arrow
    ctx.save();
    ctx.translate(cx, cy);
    if (!rotateWithPlayer) {
      ctx.rotate(-playerYaw + Math.PI);
    }
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // North badge
    ctx.fillStyle = 'rgba(245, 245, 245, 0.85)';
    ctx.font = 'bold 10px JetBrains Mono, monospace';
    ctx.fillText('N', w - 16, 14);
  }
}
