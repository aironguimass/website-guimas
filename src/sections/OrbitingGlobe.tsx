import { useEffect, useRef } from 'react';

type Tool = {
  id: string;
  color: string;
  slugs?: string[];
  svg?: string;
  img?: HTMLImageElement;
  ok?: boolean;
};

type RingConfig = {
  scale: number;
  visible: number;
  speed: number;
  offset: number;
  start: number;
};

const CFG = {
  horizon: 1,
  showHorizon: false,
  horizonRGBA: 'rgba(255,255,255,0.06)',
  ringRGBA: 'rgba(255,255,255,0.08)',

  globeR: 0.43,
  globeDots: 4800,
  dotSize: [0.5, 1.3],
  dotColors: ['#4B6BFB', '#6F8BFF', '#A9B9FF', '#D8E0FF'],
  accentColors: ['#22C55E', '#4ADE80', '#16A34A'],
  accentChance: 0.08,
  spin: 0.0015,
  perspective: 6,

  badge: 26,
  iconScale: 0.6,

  hoverScale: 1.2,
  hoverBg: '#22DC6E',
  hoverText: '#0B3D1F',
  hoverEase: 0.12,
};

const RINGS: RingConfig[] = [
  { scale: 1.25, visible: 3, speed: 0.006, offset: 0.0, start: 0 },
  { scale: 1.6, visible: 2, speed: -0.0045, offset: 0.4, start: 3 },
  { scale: 1.95, visible: 3, speed: 0.003, offset: 0.8, start: 5 },
];

const TOOLS: Tool[] = [
  {
    id: 'C#',
    color: '68217A',
    svg:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' +
      '<path d="M12 1.5l9.5 5.5v11L12 22.5 2.5 18V7z" fill="#68217A"/>' +
      '<text x="12" y="15.5" font-family="Arial,sans-serif" font-size="8.5" font-weight="700" text-anchor="middle" fill="#FFFFFF">C#</text>' +
      '</svg>',
  },
  { id: 'JavaScript', slugs: ['javascript'], color: 'F7DF1E' },
  { id: 'Kotlin', slugs: ['kotlin'], color: '7F52FF' },
  { id: 'React', slugs: ['react'], color: '61DAFB' },
  { id: 'Flutter', slugs: ['flutter'], color: '02569B' },
  {
    id: 'SQL Server',
    color: 'CC2927',
    svg:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' +
      '<ellipse cx="12" cy="5" rx="8" ry="3"/>' +
      '<path d="M4 7.5c0 1.66 3.58 3 8 3s8-1.34 8-3v4.5c0 1.66-3.58 3-8 3s-8-1.34-8-3z"/>' +
      '<path d="M4 15c0 1.66 3.58 3 8 3s8-1.34 8-3v4c0 1.66-3.58 3-8 3s-8-1.34-8-3z"/>' +
      '</svg>',
  },
  { id: 'CSS', slugs: ['css3'], color: '1572B6' },
];

const ICON_VERSION = '13';

async function loadIcon(t: Tool) {
  let svgText = t.svg || null;
  if (!svgText) {
    for (const slug of t.slugs || []) {
      try {
        const res = await fetch(
          `https://cdn.jsdelivr.net/npm/simple-icons@${ICON_VERSION}/icons/${slug}.svg`,
        );
        if (res.ok) {
          svgText = await res.text();
          break;
        }
      } catch {
        // tenta o próximo
      }
    }
  }
  if (!svgText) {
    t.ok = false;
    return;
  }
  try {
    const hasFill = /^<svg[^>]*\bfill=/.test(svgText);
    svgText = svgText.replace(
      '<svg',
      hasFill ? '<svg width="96" height="96"' : `<svg width="96" height="96" fill="#${t.color}"`,
    );
    const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
    const im = new Image();
    await new Promise<void>((resolve, reject) => {
      im.onload = () => resolve();
      im.onerror = () => reject(new Error('icon'));
      im.src = url;
    });
    t.img = im;
    t.ok = true;
    URL.revokeObjectURL(url);
  } catch {
    t.ok = false;
  }
}

function rotY([x, y, z]: [number, number, number], a: number): [number, number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c + z * s, y, -x * s + z * c];
}

function rotX([x, y, z]: [number, number, number], a: number): [number, number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x, y * c - z * s, y * s + z * c];
}

function mixHex(a: string, b: string, t: number) {
  const pa = Number.parseInt(a.slice(1), 16);
  const pb = Number.parseInt(b.slice(1), 16);
  const ch = (s: number) => (pa >> s) & 255;
  const chb = (s: number) => (pb >> s) & 255;
  const c = (s: number) => Math.round(ch(s) + (chb(s) - ch(s)) * t);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

type Dot = { p: [number, number, number]; col: string; size: number };
type Slot = { tool: Tool; prog: number; target: number };
type Ring = RingConfig & { angle: number; slots: Slot[] };

export function OrbitingGlobe() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let disposed = false;
    let W = 1;
    let H = 1;
    let cx = 0;
    let baseY = 0;
    let R = 1;

    const globe: Dot[] = [];
    while (globe.length < CFG.globeDots) {
      const u = Math.random() * 2 - 1;
      const t = Math.random() * Math.PI * 2;
      const rr = Math.sqrt(1 - u * u);
      const x = rr * Math.cos(t);
      const z = rr * Math.sin(t);
      if (Math.random() > 0.25 + 0.75 * Math.pow(1 - Math.abs(z), 0.75)) continue;
      const rad = 0.95 + Math.random() * 0.1;
      const accent = Math.random() < CFG.accentChance;
      const palette = accent ? CFG.accentColors : CFG.dotColors;
      globe.push({
        p: [x * rad, u * rad, z * rad],
        col: palette[Math.floor(Math.random() * palette.length)],
        size: CFG.dotSize[0] + Math.random() * (CFG.dotSize[1] - CFG.dotSize[0]),
      });
    }

    const rings: Ring[] = RINGS.map((r) => ({
      ...r,
      angle: r.offset,
      slots: Array.from({ length: r.visible * 2 }, (_, k) => ({
        tool: TOOLS[(r.start + k) % TOOLS.length],
        prog: 0,
        target: 0,
      })),
    }));

    let globeAngle = 0;
    const mouse = { x: -9999, y: -9999 };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = W / 2;
      baseY = H * CFG.horizon;
      R = Math.min(W, H) * CFG.globeR;
    };

    const project = ([x, y, z]: [number, number, number]) => {
      const k = CFG.perspective / (CFG.perspective - z);
      return { x: cx + x * R * k, y: baseY + y * R * k, z, k };
    };

    const drawHorizon = () => {
      if (!CFG.showHorizon) return;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 0.5);
      ctx.lineTo(W, baseY + 0.5);
      ctx.strokeStyle = CFG.horizonRGBA;
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    const drawRingLine = (ring: Ring) => {
      ctx.beginPath();
      ctx.arc(cx, baseY, R * ring.scale, 0, Math.PI * 2);
      ctx.strokeStyle = CFG.ringRGBA;
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    const drawGlobe = () => {
      for (const d of globe) {
        const q = rotX(rotY(d.p, globeAngle), 0.2);
        const pr = project(q);
        const front = (q[2] + 1) / 2;
        const rim = 1 - Math.abs(q[2]);
        const fade = Math.min(1, Math.max(0, (baseY - pr.y) / (R * 0.35)));
        ctx.globalAlpha = Math.min(1, (0.15 + 0.85 * front) * fade * (0.8 + 0.4 * rim * rim));
        ctx.fillStyle = d.col;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, d.size * 0.8 * (0.8 + 0.9 * rim ** 4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const drawBadge = (x: number, y: number, slot: Slot) => {
      const t = slot.tool;
      const p = slot.prog;
      const r = CFG.badge * (1 + (CFG.hoverScale - 1) * p);

      ctx.save();

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = mixHex('#FFFFFF', CFG.hoverBg, p);
      if (p > 0.05) {
        ctx.shadowColor = 'rgba(55, 255, 139, 0.95)';
        ctx.shadowBlur = 18 * p;
        ctx.shadowOffsetY = 0;
      } else {
        ctx.shadowColor = 'rgba(0,0,0,0.08)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 2;
      }
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = p > 0.05 ? `rgba(55, 255, 139, ${0.85 * p})` : `rgba(0,0,0,${0.06 * (1 - p)})`;
      ctx.lineWidth = p > 0.05 ? 1.5 : 1;
      ctx.stroke();

      if (p < 1) {
        ctx.globalAlpha = 1 - p;
        if (t.ok && t.img) {
          const s = r * 2 * CFG.iconScale;
          const h = s * (1 - p);
          ctx.drawImage(t.img, x - s / 2, y - h / 2, s, h);
        } else {
          ctx.fillStyle = `#${t.color}`;
          let fs = r * 0.5;
          ctx.font = `400 ${fs}px "Fredoka One", system-ui, sans-serif`;
          const w = ctx.measureText(t.id).width;
          if (w > r * 1.6) {
            fs *= (r * 1.6) / w;
            ctx.font = `400 ${fs}px "Fredoka One", system-ui, sans-serif`;
          }
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(t.id, x, y);
        }
        ctx.globalAlpha = 1;
      }

      if (p > 0) {
        ctx.globalAlpha = p;
        ctx.translate(x, y);
        ctx.rotate(((1 - p) * Math.PI) / 2);
        let fs = Math.max(0.1, r * 0.42 * p);
        ctx.font = `400 ${fs}px "Fredoka One", system-ui, sans-serif`;
        const w = ctx.measureText(t.id).width;
        if (w > r * 1.6) {
          fs *= (r * 1.6) / w;
          ctx.font = `400 ${fs}px "Fredoka One", system-ui, sans-serif`;
        }
        ctx.fillStyle = CFG.hoverText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.id, 0, 0);
      }

      ctx.restore();
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };
    const onPointerLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', resize);
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    TOOLS.forEach((t) => {
      void loadIcon(t);
    });
    resize();

    let raf = 0;
    let wasHoveringTool = false;
    const frame = () => {
      if (disposed) return;
      ctx.clearRect(0, 0, W, H);

      globeAngle += CFG.spin;
      for (const r of rings) r.angle += r.speed;

      drawHorizon();

      const badges: Array<{ x: number; y: number; slot: Slot }> = [];
      for (const r of rings) {
        const n = r.slots.length;
        const rad = R * r.scale;
        r.slots.forEach((slot, k) => {
          const a = r.angle + (k / n) * Math.PI * 2;
          badges.push({ x: cx + rad * Math.cos(a), y: baseY + rad * Math.sin(a), slot });
        });
      }

      let hovered: Slot | null = null;
      for (let i = badges.length - 1; i >= 0; i--) {
        const b = badges[i];
        if (
          b.y < baseY &&
          Math.hypot(b.x - mouse.x, b.y - mouse.y) <= CFG.badge * CFG.hoverScale
        ) {
          hovered = b.slot;
          break;
        }
      }
      canvas.style.cursor = hovered ? 'pointer' : 'default';
      const isHoveringTool = hovered !== null;
      if (isHoveringTool !== wasHoveringTool) {
        wasHoveringTool = isHoveringTool;
        document.documentElement.classList.toggle('cursor-hide-tool', isHoveringTool);
      }

      for (const r of rings) {
        for (const s of r.slots) {
          s.target = s === hovered ? 1 : 0;
          s.prog += (s.target - s.prog) * CFG.hoverEase;
          if (Math.abs(s.prog - s.target) < 0.001) s.prog = s.target;
        }
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, baseY);
      ctx.clip();

      for (const r of rings) drawRingLine(r);
      for (const b of badges) drawBadge(b.x, b.y, b.slot);
      drawGlobe();

      ctx.restore();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove('cursor-hide-tool');
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', resize);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="stack-globe" aria-label="Ferramentas que uso" />;
}
