import { TAU, mulberry32, rand, randInt, pick, rgba, ellipse, fillEllipse, roundRectPath } from './utils.js';

let SS = 2; // sprite supersampling (1 op handhelds voor snellere blits)

function makeSprite(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * SS);
  c.height = Math.ceil(h * SS);
  const ctx = c.getContext('2d');
  ctx.scale(SS, SS);
  draw(ctx);
  return { canvas: c, w, h };
}

function softShadow(ctx, x, y, rx, ry, alpha = 0.24) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(22,42,35,${alpha})`);
  g.addColorStop(0.55, `rgba(22,42,35,${alpha * 0.62})`);
  g.addColorStop(1, 'rgba(22,42,35,0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

function lopsidedBlob(ctx, cx, cy, rx, ry, rot, fill) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function drawBroadTrunk(ctx, x, baseY, topY, width, colors) {
  ctx.save();
  ctx.lineCap = 'round';
  // roots
  ctx.strokeStyle = colors.dark;
  ctx.lineWidth = width * 1.35;
  ctx.beginPath();
  ctx.moveTo(x - width * 0.7, baseY + 2);
  ctx.quadraticCurveTo(x, baseY - 2, x + width * 0.7, baseY + 2);
  ctx.stroke();
  // trunk
  ctx.strokeStyle = colors.base;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x - 2, (baseY + topY) / 2, x, topY);
  ctx.stroke();
  // highlight
  ctx.strokeStyle = colors.light;
  ctx.lineWidth = Math.max(2, width * 0.28);
  ctx.beginPath();
  ctx.moveTo(x - width * 0.22, baseY - 4);
  ctx.quadraticCurveTo(x - width * 0.3, (baseY + topY) / 2, x - width * 0.15, topY + 4);
  ctx.stroke();
  ctx.restore();
}

function canopyDabs(ctx, rng, cx, cy, rx, ry, tones, count = 46, size = 9) {
  for (let i = 0; i < count; i++) {
    const a = rng() * TAU;
    const rad = Math.sqrt(rng());
    const px = cx + Math.cos(a) * rx * rad * 0.82;
    const py = cy + Math.sin(a) * ry * rad * 0.82;
    const upper = (cy - py) / ry;
    let color;
    const r = rng();
    if (upper > 0.15) color = r < 0.55 ? tones.light : tones.highlight;
    else color = r < 0.6 ? tones.mid : (r < 0.85 ? tones.dark : tones.light);
    ctx.globalAlpha = 0.42 + rng() * 0.35;
    lopsidedBlob(ctx, px, py, size * (0.55 + rng() * 0.65), size * (0.42 + rng() * 0.5), rng() * TAU, color);
  }
  ctx.globalAlpha = 1;
}

function fruitDots(ctx, rng, cx, cy, rx, ry, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const a = rng() * TAU, rr = Math.sqrt(rng()) * 0.72;
    const x = cx + Math.cos(a) * rx * rr, y = cy + Math.sin(a) * ry * rr;
    fillEllipse(ctx, x + 1, y + 2, 4.6, 4.6, 'rgba(30,50,30,.25)');
    fillEllipse(ctx, x, y, 4.6, 4.6, color);
    fillEllipse(ctx, x - 1.4, y - 1.7, 1.5, 1.3, 'rgba(255,255,255,.55)');
  }
}

const BROAD_PALETTES = {
  oak: [
    { dark: '#356a46', mid: '#4e8c4f', light: '#72ac5b', highlight: '#9bcd72' },
    { dark: '#3d7044', mid: '#5d9451', light: '#82b45a', highlight: '#b1d476' },
    { dark: '#32694c', mid: '#4f8b58', light: '#71ab62', highlight: '#9dcc7a' },
    { dark: '#43713f', mid: '#689650', light: '#93b95d', highlight: '#c2d77d' }
  ],
  birch: [
    { dark: '#567e3d', mid: '#82aa4c', light: '#abd065', highlight: '#d0e389' },
    { dark: '#5e8443', mid: '#8caf52', light: '#b8d36c', highlight: '#dbe99a' },
    { dark: '#4f7d44', mid: '#79a552', light: '#9dc463', highlight: '#c7df85' },
    { dark: '#668842', mid: '#98b455', light: '#c0d271', highlight: '#e3e9a4' }
  ],
  blossom: [
    { dark: '#c36788', mid: '#e78ba8', light: '#f7b3c8', highlight: '#ffd9e4' },
    { dark: '#cf7b91', mid: '#efa3b3', light: '#fbc6d1', highlight: '#ffe5ea' },
    { dark: '#b6597d', mid: '#df7c9e', light: '#f4a4be', highlight: '#ffcbd9' },
    { dark: '#c9708a', mid: '#eb9bb0', light: '#f9c3ce', highlight: '#ffe8ec' }
  ],
  fruit: [
    { dark: '#3b7445', mid: '#57964d', light: '#7eb65a', highlight: '#a9d275' },
    { dark: '#467742', mid: '#6b9a4d', light: '#96ba5c', highlight: '#c4d980' },
    { dark: '#3b784a', mid: '#5d9d55', light: '#88bd61', highlight: '#b4d984' }
  ]
};

function broadCanopy(ctx, rng, cx, cy, rx, ry, tones, seedShift = 0) {
  // Back / underside
  lopsidedBlob(ctx, cx + 4, cy + 9, rx * 0.98, ry * 0.94, 0, tones.dark);
  // Lobe layout
  const lobes = [
    [-0.48, 0.08, 0.56, 0.54, tones.dark],
    [0.48, 0.10, 0.54, 0.52, tones.dark],
    [-0.20, -0.34, 0.58, 0.56, tones.mid],
    [0.30, -0.30, 0.56, 0.54, tones.mid],
    [0.0, 0.0, 0.68, 0.62, tones.mid],
    [-0.34, 0.30, 0.55, 0.5, tones.mid],
    [0.36, 0.32, 0.55, 0.48, tones.mid],
    [-0.10, 0.38, 0.58, 0.46, tones.light],
    [-0.42, -0.06, 0.45, 0.44, tones.light],
    [0.06, -0.38, 0.52, 0.46, tones.light],
    [0.44, -0.08, 0.42, 0.42, tones.light],
    [-0.22, -0.28, 0.34, 0.32, tones.highlight],
    [0.12, -0.44, 0.30, 0.28, tones.highlight],
    [-0.48, 0.08, 0.24, 0.25, tones.highlight]
  ];
  for (const [ox, oy, sw, sh, col] of lobes) {
    lopsidedBlob(ctx, cx + ox * rx, cy + oy * ry, sw * rx, sh * ry, (rng() - 0.5) * 0.25, col);
  }
  canopyDabs(ctx, rng, cx, cy, rx, ry, tones, 48, 8.5);
}

function drawTrunkColors(type) {
  if (type === 'birch') return { dark: '#c9c3b3', base: '#ece8da', light: '#ffffff' };
  if (type === 'blossom' || type === 'fruit') return { dark: '#5e413b', base: '#755148', light: '#9a7062' };
  return { dark: '#5f452f', base: '#7b5a3c', light: '#9d7650' };
}

export function createTreeSprites(supersample = 2) {
  SS = supersample;
  const sprites = {};
  const rng = mulberry32(7771);

  // Broad trees: oak, birch, blossom, fruit
  for (const type of ['oak', 'birch', 'blossom', 'fruit']) {
    const variants = BROAD_PALETTES[type].length;
    for (let v = 0; v < variants; v++) {
      const tones = BROAD_PALETTES[type][v];
      const W = 200, H = 192, ax = 100, ay = 158;
      sprites[`${type}_${v}`] = {
        ...makeSprite(W, H, (ctx) => {
          const r = mulberry32(1000 + v * 71 + type.length * 13);
          softShadow(ctx, 116, 162, 72, 28, type === 'blossom' ? 0.2 : 0.24);
          const trunkW = type === 'birch' ? 11 : (type === 'fruit' ? 14 : 17);
          drawBroadTrunk(ctx, 99, 157, 106, trunkW, drawTrunkColors(type));
          if (type === 'birch') {
            // dark birch flecks
            ctx.strokeStyle = '#59544a';
            ctx.lineWidth = 1.6;
            for (let i = 0; i < 5; i++) {
              const yy = 150 - i * 8.5;
              ctx.beginPath();
              ctx.moveTo(93 + (i % 2) * 2, yy);
              ctx.lineTo(102 - (i % 2), yy - 1);
              ctx.stroke();
            }
          }
          const rx = type === 'blossom' ? 66 : (type === 'fruit' ? 58 : 66);
          const ry = type === 'blossom' ? 59 : (type === 'fruit' ? 54 : 60);
          const cy = type === 'blossom' ? 84 : 86;
          broadCanopy(ctx, r, 100, cy, rx, ry, tones);
          if (type === 'fruit') {
            const fruitCols = ['#e25340', '#f0b43a', '#a8cf58'];
            fruitDots(ctx, r, 100, cy, rx, ry, fruitCols[v % 3], 11);
          }
          if (type === 'blossom') {
            // a few bright blossom petals
            for (let i = 0; i < 14; i++) {
              const a = r() * TAU, rr = Math.sqrt(r()) * 0.72;
              const x = 100 + Math.cos(a) * rx * rr, y = cy + Math.sin(a) * ry * rr;
              ctx.globalAlpha = 0.8;
              fillEllipse(ctx, x, y, 3.2, 2.4, '#fff0f4');
            }
            ctx.globalAlpha = 1;
          }
        }),
        ax, ay
      };
    }
  }

  // Willow
  for (let v = 0; v < 3; v++) {
    const tones = [
      { dark: '#658f4e', mid: '#90b760', light: '#b9d37d', highlight: '#dce99f' },
      { dark: '#5f8c52', mid: '#86b163', light: '#afce7d', highlight: '#d5e69d' },
      { dark: '#6d9550', mid: '#9cbc64', light: '#c3d885', highlight: '#e4eda9' }
    ][v];
    const W = 224, H = 222, ax = 112, ay = 188;
    sprites[`willow_${v}`] = {
      ...makeSprite(W, H, (ctx) => {
        const r = mulberry32(3000 + v * 97);
        softShadow(ctx, 130, 190, 80, 30, 0.22);
        drawBroadTrunk(ctx, 110, 188, 110, 21, { dark: '#5e442f', base: '#7d5c3d', light: '#a07b55' });
        // drooping back curtains
        lopsidedBlob(ctx, 116, 108, 79, 82, 0, tones.dark);
        for (let i = 0; i < 9; i++) {
          const x = 50 + i * 15 + (r() - 0.5) * 8;
          const len = 64 + r() * 45;
          lopsidedBlob(ctx, x + 3, 104 + len * 0.35, 9, len * 0.58, (r() - 0.5) * 0.12, tones.dark);
        }
        // main dome
        const lobes = [
          [-0.46, -0.12, 0.52, 0.5, tones.mid], [0.44, -0.1, 0.52, 0.5, tones.mid],
          [0, -0.36, 0.58, 0.5, tones.mid], [0, 0.02, 0.64, 0.54, tones.light],
          [-0.36, -0.22, 0.4, 0.38, tones.light], [0.26, -0.34, 0.38, 0.35, tones.highlight],
          [-0.2, -0.42, 0.3, 0.26, tones.highlight]
        ];
        for (const [ox, oy, sw, sh, col] of lobes) lopsidedBlob(ctx, 112 + ox * 76, 94 + oy * 74, sw * 76, sh * 70, 0, col);
        // hanging strands
        for (let i = 0; i < 17; i++) {
          const x = 44 + i * 8.4 + (r() - 0.5) * 5;
          const top = 76 + r() * 20;
          const len = 48 + r() * 50;
          ctx.strokeStyle = pick(r, [tones.mid, tones.light, tones.highlight, tones.dark]);
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 4.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, top);
          ctx.quadraticCurveTo(x + (r() - 0.5) * 12, top + len * 0.55, x + (r() - 0.5) * 6, top + len);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        canopyDabs(ctx, r, 112, 94, 70, 60, tones, 36, 7.5);
      }),
      ax, ay
    };
  }

  // Pine
  for (let v = 0; v < 3; v++) {
    const tones = [
      { dark: '#2c5e4b', mid: '#397458', light: '#4f8a60', highlight: '#70a775' },
      { dark: '#2a5a50', mid: '#377261', light: '#4c886b', highlight: '#70a784' },
      { dark: '#336247', mid: '#447d55', light: '#5e9660', highlight: '#83b178' }
    ][v];
    const W = 160, H = 214, ax = 80, ay = 188;
    sprites[`pine_${v}`] = {
      ...makeSprite(W, H, (ctx) => {
        const r = mulberry32(4000 + v * 53);
        softShadow(ctx, 94, 190, 58, 22, 0.24);
        drawBroadTrunk(ctx, 80, 188, 128, 13, { dark: '#573e2c', base: '#70513a', light: '#907054' });
        const tiers = [
          { y: 176, w: 58, top: 122 }, { y: 144, w: 51, top: 92 }, { y: 114, w: 43, top: 62 },
          { y: 86, w: 35, top: 36 }, { y: 58, w: 26, top: 14 }
        ];
        for (let i = 0; i < tiers.length; i++) {
          const t = tiers[i];
          const lean = (r() - 0.5) * 4;
          ctx.beginPath();
          ctx.moveTo(80 + lean, t.top);
          ctx.quadraticCurveTo(80 + t.w * 0.45, t.top + 20, 80 + t.w, t.y);
          ctx.quadraticCurveTo(80 + t.w * 0.5, t.y - 8, 80 + t.w * 0.35, t.y + 1);
          ctx.quadraticCurveTo(80, t.y - 4, 80 - t.w * 0.35, t.y + 1);
          ctx.quadraticCurveTo(80 - t.w * 0.5, t.y - 8, 80 - t.w, t.y);
          ctx.quadraticCurveTo(80 - t.w * 0.45, t.top + 20, 80 + lean, t.top);
          ctx.closePath();
          ctx.fillStyle = tones.dark;
          ctx.fill();
          // lit left half
          ctx.beginPath();
          ctx.moveTo(80 + lean, t.top + 2);
          ctx.quadraticCurveTo(80 - t.w * 0.3, t.top + 19, 80 - t.w * 0.9, t.y - 2);
          ctx.quadraticCurveTo(80 - t.w * 0.45, t.y - 8, 80 - t.w * 0.2, t.y - 2);
          ctx.quadraticCurveTo(80 - t.w * 0.12, t.top + (t.y - t.top) * 0.6, 80 + lean, t.top + 2);
          ctx.closePath();
          ctx.fillStyle = i % 2 ? tones.light : tones.mid;
          ctx.globalAlpha = 0.9;
          ctx.fill();
          ctx.globalAlpha = 1;
          // leafy dabs along tier bottom
          for (let k = 0; k < 8; k++) {
            const u = k / 7;
            const x = 80 - t.w * 0.86 + u * t.w * 1.72;
            const yy = t.y - 3 - Math.sin(u * Math.PI) * 5 + (r() - 0.5) * 5;
            ctx.fillStyle = u < 0.45 ? tones.highlight : tones.light;
            ctx.globalAlpha = 0.5;
            fillEllipse(ctx, x, yy, 7 + r() * 4, 4 + r() * 2.5, ctx.fillStyle, -0.25 + u * 0.5);
            ctx.globalAlpha = 1;
          }
        }
        fillEllipse(ctx, 75, 18, 5, 12, tones.light, -0.2);
        fillEllipse(ctx, 80, 14, 3.5, 9, tones.highlight, 0.1);
      }),
      ax, ay
    };
  }

  // Poplar
  for (let v = 0; v < 2; v++) {
    const tones = [
      { dark: '#3f7549', mid: '#599551', light: '#80b35b', highlight: '#abd07c' },
      { dark: '#47784a', mid: '#669c53', light: '#90b960', highlight: '#bcd784' }
    ][v];
    const W = 126, H = 232, ax = 63, ay = 202;
    sprites[`poplar_${v}`] = {
      ...makeSprite(W, H, (ctx) => {
        const r = mulberry32(5000 + v * 41);
        softShadow(ctx, 76, 204, 44, 18, 0.22);
        drawBroadTrunk(ctx, 62, 202, 126, 12, { dark: '#5d4937', base: '#776049', light: '#978069' });
        const stack = [
          [62, 164, 37, 38, tones.dark], [63, 136, 33, 37, tones.mid], [61, 106, 30, 36, tones.mid],
          [63, 78, 27, 34, tones.light], [62, 54, 22, 30, tones.light], [62, 34, 16, 25, tones.highlight]
        ];
        for (const [x, y, rx, ry, col] of stack) lopsidedBlob(ctx, x + 2, y + 3, rx, ry, 0, tones.dark);
        for (const [x, y, rx, ry, col] of stack) lopsidedBlob(ctx, x, y, rx, ry, 0, col);
        lopsidedBlob(ctx, 54, 96, 12, 42, -0.06, tones.light);
        lopsidedBlob(ctx, 53, 58, 8, 26, -0.05, tones.highlight);
        canopyDabs(ctx, r, 62, 108, 26, 76, tones, 28, 6.5);
      }),
      ax, ay
    };
  }

  // Bushes
  for (let v = 0; v < 3; v++) {
    const tones = [
      { dark: '#407548', mid: '#5b9950', light: '#82b65c', highlight: '#b0d27d' },
      { dark: '#4a7a45', mid: '#6b9d52', light: '#96bd62', highlight: '#c4d987' },
      { dark: '#3d7350', mid: '#589357', light: '#7eb166', highlight: '#a9cc82' }
    ][v];
    const W = 112, H = 96, ax = 56, ay = 78;
    sprites[`bush_${v}`] = {
      ...makeSprite(W, H, (ctx) => {
        const r = mulberry32(6000 + v * 67);
        softShadow(ctx, 64, 80, 38, 14, 0.2);
        lopsidedBlob(ctx, 58, 63, 34, 23, 0, tones.dark);
        lopsidedBlob(ctx, 38, 60, 24, 20, 0, tones.mid);
        lopsidedBlob(ctx, 74, 60, 24, 19, 0, tones.mid);
        lopsidedBlob(ctx, 56, 48, 29, 24, 0, tones.mid);
        lopsidedBlob(ctx, 44, 46, 20, 17, 0, tones.light);
        lopsidedBlob(ctx, 66, 52, 19, 15, 0, tones.light);
        lopsidedBlob(ctx, 51, 38, 15, 12, 0, tones.highlight);
        canopyDabs(ctx, r, 56, 52, 28, 22, tones, 18, 5.5);
      }),
      ax, ay
    };
    // Flowering bush
    const bloomCols = ['#ff9fb5', '#ffd166', '#c9b6ff'];
    sprites[`bushFlower_${v}`] = {
      ...makeSprite(W, H, (ctx) => {
        const r = mulberry32(7000 + v * 67);
        softShadow(ctx, 64, 80, 38, 14, 0.2);
        lopsidedBlob(ctx, 58, 63, 34, 23, 0, tones.dark);
        lopsidedBlob(ctx, 38, 60, 24, 20, 0, tones.mid);
        lopsidedBlob(ctx, 74, 60, 24, 19, 0, tones.mid);
        lopsidedBlob(ctx, 56, 48, 29, 24, 0, tones.mid);
        lopsidedBlob(ctx, 44, 46, 20, 17, 0, tones.light);
        lopsidedBlob(ctx, 66, 52, 19, 15, 0, tones.light);
        lopsidedBlob(ctx, 51, 38, 15, 12, 0, tones.highlight);
        canopyDabs(ctx, r, 56, 52, 28, 22, tones, 14, 5.5);
        const col = bloomCols[v];
        for (let i = 0; i < 16; i++) {
          const a = r() * TAU, rr = Math.sqrt(r()) * 0.85;
          const x = 56 + Math.cos(a) * 28 * rr, y = 50 + Math.sin(a) * 20 * rr;
          fillEllipse(ctx, x, y, 3.3, 3.3, col);
          fillEllipse(ctx, x, y, 1.3, 1.3, '#fff3c4');
        }
      }),
      ax, ay
    };
  }

  return sprites;
}

export function treeSpriteKey(type, variant) {
  if (type === 'bush') return `bush_${variant % 3}`;
  if (type === 'bushFlower') return `bushFlower_${variant % 3}`;
  if (type === 'fruit') return `fruit_${variant % 3}`;
  if (type === 'blossom') return `blossom_${variant % 4}`;
  if (type === 'oak') return `oak_${variant % 4}`;
  if (type === 'birch') return `birch_${variant % 4}`;
  if (type === 'willow') return `willow_${variant % 3}`;
  if (type === 'pine') return `pine_${variant % 3}`;
  if (type === 'poplar') return `poplar_${variant % 2}`;
  return 'oak_0';
}
