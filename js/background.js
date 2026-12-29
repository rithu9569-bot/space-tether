const STAR_LAYERS = [
  { count: 95, speed: 12, minRadius: 0.5, maxRadius: 1.1, minAlpha: 0.25, maxAlpha: 0.55 },
  { count: 55, speed: 28, minRadius: 0.9, maxRadius: 1.6, minAlpha: 0.45, maxAlpha: 0.8 },
  { count: 24, speed: 52, minRadius: 1.3, maxRadius: 2.2, minAlpha: 0.7, maxAlpha: 1.0 },
];

const STAR_COLORS = [
  "226, 232, 240", // cool white
  "186, 230, 253", // ice blue
  "199, 210, 254", // pale indigo
  "254, 240, 138", // warm gold
];

const NEBULA_SPECS = [
  { x: 0.22, y: 0.28, size: 420, color: "56, 189, 248", alpha: 0.11, speed: 4 },
  { x: 0.76, y: 0.35, size: 480, color: "139, 92, 246", alpha: 0.12, speed: 3 },
  { x: 0.48, y: 0.74, size: 450, color: "217, 70, 239", alpha: 0.08, speed: 5 },
  { x: 0.82, y: 0.82, size: 360, color: "14, 165, 233", alpha: 0.09, speed: 3.5 },
];

function createNebulaSprite(size, rgb, maxAlpha) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const lobes = 5;
  for (let i = 0; i < lobes; i++) {
    const angle = (i / lobes) * Math.PI * 2 + Math.random() * 0.8;
    const offset = size * (0.08 + Math.random() * 0.12);
    const cx = size * 0.5 + Math.cos(angle) * offset;
    const cy = size * 0.5 + Math.sin(angle) * offset;
    const r = size * (0.28 + Math.random() * 0.18);

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, `rgba(${rgb}, ${maxAlpha})`);
    grad.addColorStop(0.45, `rgba(${rgb}, ${maxAlpha * 0.45})`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

export class SpaceBackground {
  constructor() {
    this.width = 1280;
    this.height = 720;
    this.elapsed = 0;
    this.scrollDir = { x: -0.25, y: 1.0 };

    this.stars = [];
    this.nebulas = [];
    this.planets = [];

    this._initNebulas();
    this._initStars();
    this._initPlanets();
  }

  resize(width, height) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  _initNebulas() {
    this.nebulas = NEBULA_SPECS.map((spec) => ({
      nx: spec.x,
      ny: spec.y,
      size: spec.size,
      speed: spec.speed,
      sprite: createNebulaSprite(spec.size, spec.color, spec.alpha),
    }));
  }

  _initStars() {
    this.stars = [];
    for (let layerIndex = 0; layerIndex < STAR_LAYERS.length; layerIndex++) {
      const layer = STAR_LAYERS[layerIndex];
      for (let i = 0; i < layer.count; i++) {
        this.stars.push({
          nx: Math.random(),
          ny: Math.random(),
          radius: layer.minRadius + Math.random() * (layer.maxRadius - layer.minRadius),
          alpha: layer.minAlpha + Math.random() * (layer.maxAlpha - layer.minAlpha),
          speed: layer.speed,
          twinkleSpeed: 1.0 + Math.random() * 2.2,
          twinklePhase: Math.random() * Math.PI * 2,
          color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
          flare: layerIndex === 2 && Math.random() < 0.25,
        });
      }
    }
  }

  _initPlanets() {
    this.planets = [
      {
        nx: 0.78,
        ny: 0.24,
        radius: 64,
        speed: 2.2,
        baseColor: "#1e3a5f",
        lightColor: "#60a5fa",
        atmosphereColor: "rgba(96, 165, 250, 0.22)",
        hasRings: true,
        ringColor: "rgba(148, 163, 184, 0.35)",
        ringTilt: -0.32,
      },
      {
        nx: 0.16,
        ny: 0.72,
        radius: 26,
        speed: 3.5,
        baseColor: "#312e81",
        lightColor: "#c084fc",
        atmosphereColor: "rgba(192, 132, 252, 0.18)",
        hasRings: false,
      },
    ];
  }

  update(dt) {
    this.elapsed += dt;

    for (const star of this.stars) {
      star.nx += (this.scrollDir.x * star.speed * dt) / this.width;
      star.ny += (this.scrollDir.y * star.speed * dt) / this.height;
      star.nx = ((star.nx % 1) + 1) % 1;
      star.ny = ((star.ny % 1) + 1) % 1;
    }

    for (const neb of this.nebulas) {
      neb.nx += (this.scrollDir.x * neb.speed * dt) / this.width;
      neb.ny += (this.scrollDir.y * neb.speed * dt) / this.height;
      neb.nx = ((neb.nx % 1) + 1) % 1;
      neb.ny = ((neb.ny % 1) + 1) % 1;
    }

    for (const planet of this.planets) {
      planet.nx += (this.scrollDir.x * planet.speed * dt) / this.width;
      planet.ny += (this.scrollDir.y * planet.speed * dt) / this.height;
      if (planet.nx < -0.15) planet.nx = 1.15;
      if (planet.nx > 1.15) planet.nx = -0.15;
      if (planet.ny > 1.15) planet.ny = -0.15;
      if (planet.ny < -0.15) planet.ny = 1.15;
    }
  }

  render(ctx) {
    this._renderBackdrop(ctx);
    this._renderNebulas(ctx);
    this._renderStars(ctx);
    this._renderPlanets(ctx);
  }

  _renderBackdrop(ctx) {
    const { width, height } = this;
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      0,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.8
    );
    grad.addColorStop(0, "#0b1124");
    grad.addColorStop(0.55, "#060914");
    grad.addColorStop(1, "#020308");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  _renderNebulas(ctx) {
    const { width, height } = this;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (const neb of this.nebulas) {
      const x = neb.nx * width;
      const y = neb.ny * height;
      const half = neb.size * 0.5;

      // Draw wrapped copies near edges for seamless scrolling
      for (const ox of [-width, 0, width]) {
        for (const oy of [-height, 0, height]) {
          const dx = x + ox;
          const dy = y + oy;
          if (
            dx + half < 0 ||
            dx - half > width ||
            dy + half < 0 ||
            dy - half > height
          ) {
            continue;
          }
          ctx.drawImage(neb.sprite, dx - half, dy - half);
        }
      }
    }

    ctx.restore();
  }

  _renderStars(ctx) {
    const { width, height, elapsed } = this;

    for (const star of this.stars) {
      const x = star.nx * width;
      const y = star.ny * height;
      const twinkle = 0.7 + 0.3 * Math.sin(elapsed * star.twinkleSpeed + star.twinklePhase);
      const alpha = star.alpha * twinkle;

      ctx.fillStyle = `rgba(${star.color}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, star.radius, 0, Math.PI * 2);
      ctx.fill();

      if (star.flare) {
        const len = star.radius * 3.4;
        ctx.strokeStyle = `rgba(${star.color}, ${alpha * 0.45})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x - len, y);
        ctx.lineTo(x + len, y);
        ctx.moveTo(x, y - len);
        ctx.lineTo(x, y + len);
        ctx.stroke();
      }
    }
  }

  _renderPlanets(ctx) {
    const { width, height } = this;

    for (const planet of this.planets) {
      const x = planet.nx * width;
      const y = planet.ny * height;
      const r = planet.radius;

      // Atmospheric glow
      const halo = ctx.createRadialGradient(x, y, r * 0.85, x, y, r * 1.45);
      halo.addColorStop(0, planet.atmosphereColor);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Back half of rings
      if (planet.hasRings) {
        this._drawRingArc(ctx, x, y, r, planet.ringTilt, planet.ringColor, Math.PI, Math.PI * 2);
      }

      // Planet sphere with crescent lighting
      const sphereGrad = ctx.createRadialGradient(
        x - r * 0.38,
        y - r * 0.38,
        r * 0.1,
        x,
        y,
        r * 1.05
      );
      sphereGrad.addColorStop(0, planet.lightColor);
      sphereGrad.addColorStop(0.45, planet.baseColor);
      sphereGrad.addColorStop(1, "#03050c");

      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Front half of rings
      if (planet.hasRings) {
        this._drawRingArc(ctx, x, y, r, planet.ringTilt, planet.ringColor, 0, Math.PI);
      }
    }
  }

  _drawRingArc(ctx, x, y, r, tilt, color, startAngle, endAngle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    ctx.strokeStyle = color;
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, startAngle, endAngle);
    ctx.stroke();

    ctx.strokeStyle = "rgba(226, 232, 240, 0.16)";
    ctx.lineWidth = r * 0.04;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.98, r * 0.48, 0, startAngle, endAngle);
    ctx.stroke();

    ctx.restore();
  }
}
