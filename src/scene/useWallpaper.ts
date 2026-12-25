import { useMemo } from 'react';
import * as THREE from 'three';
import { projects, skills, story, type ProjectType } from '../content';

type Palette = {
  label: string;
  accent: string;
  a: string;
  b: string;
};

const TYPE_STYLE: Record<ProjectType, Palette> = {
  web: { label: 'WEB', accent: '#86d8ff', a: '#153a52', b: '#0a1624' },
  flutter: { label: 'FLUTTER', accent: '#9bb8ff', a: '#263f74', b: '#0c1428' },
  video: { label: 'VÍDEO', accent: '#f0b1ff', a: '#4b2e68', b: '#160e24' },
};

const bootedAt = new Date();

function rgba(hex: string, alpha: number) {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgba(${value >> 16}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

function rounded(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const gradient = g.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
}

function drawBadge(
  g: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  accent: string,
  compact = false,
) {
  const height = compact ? 26 : 30;
  g.font = `700 ${compact ? 13 : 15}px system-ui, sans-serif`;
  g.textAlign = 'left';
  const width = Math.ceil(g.measureText(label).width) + (compact ? 22 : 26);
  g.fillStyle = rgba(accent, 0.16);
  rounded(g, x, y, width, height, height / 2);
  g.fill();
  g.strokeStyle = rgba(accent, 0.34);
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = accent;
  g.textBaseline = 'middle';
  g.fillText(label, x + (compact ? 11 : 13), y + height / 2 + 0.5);
  g.textBaseline = 'alphabetic';
  return width;
}

function wrapText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';

  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width <= maxWidth || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);

  const visible = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    let last = visible[maxLines - 1];
    while (last.length > 1 && g.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    visible[maxLines - 1] = `${last.trimEnd()}…`;
  }

  visible.forEach((row, index) => g.fillText(row, x, y + index * lineHeight));
  return visible.length;
}

function drawPhoneBase(g: CanvasRenderingContext2D, now: Date, avatar?: HTMLImageElement) {
  const W = g.canvas.width;
  const H = g.canvas.height;

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#37ff8b');
  bg.addColorStop(1, '#ffffff');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  if (avatar && avatar.naturalWidth > 0 && avatar.naturalHeight > 0) {
    const maxW = W + 200;
    const maxH = 1100;
    const scale = Math.min(maxW / avatar.naturalWidth, maxH / avatar.naturalHeight);
    const drawW = avatar.naturalWidth * scale;
    const drawH = avatar.naturalHeight * scale;
    const drawX = (W - drawW) / 2;
    const drawY = H - drawH;
    g.drawImage(avatar, drawX, drawY, drawW, drawH);
  }

  const time = now.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });

  g.fillStyle = '#08140e';
  g.font = '700 22px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText(time, 34, 58);

  g.strokeStyle = '#08140e';
  g.lineWidth = 2.5;
  rounded(g, W - 72, 41, 38, 19, 5);
  g.stroke();
  g.fillStyle = '#08140e';
  rounded(g, W - 32, 46, 4, 9, 2);
  g.fill();
  rounded(g, W - 67, 46, 26, 9, 2);
  g.fill();
  for (let i = 0; i < 4; i++) {
    rounded(g, W - 120 + i * 9, 58 - i * 4, 5, 4 + i * 4, 2);
    g.fill();
  }

  g.save();
  g.textAlign = 'center';
  g.shadowColor = 'rgba(255, 255, 255, 0.45)';
  g.shadowBlur = 12;
  g.shadowOffsetY = 2;

  g.fillStyle = 'rgba(8, 20, 14, 0.9)';
  g.font = "600 25px 'Poppins', system-ui, sans-serif";
  g.fillText(date.charAt(0).toUpperCase() + date.slice(1), W / 2, 196);

  g.fillStyle = '#08140e';
  g.font = '400 132px "Fredoka One", system-ui, sans-serif';
  g.fillText(time, W / 2, 322);
  g.restore();
}

function drawLockIcon(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
) {
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = Math.max(2, size * 0.11);
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const bodyW = size * 0.72;
  const bodyH = size * 0.54;
  const bodyX = cx - bodyW / 2;
  const bodyY = cy - bodyH * 0.15;
  rounded(g, bodyX, bodyY, bodyW, bodyH, size * 0.14);
  g.fill();

  const shackleR = size * 0.22;
  g.beginPath();
  g.arc(cx, bodyY, shackleR, Math.PI, 0, false);
  g.stroke();
  g.restore();
}

function drawPhoneScreen(g: CanvasRenderingContext2D, now: Date, avatar?: HTMLImageElement) {
  const W = g.canvas.width;
  const H = g.canvas.height;
  drawPhoneBase(g, now, avatar);

  // Véu subtil de ecrã bloqueado
  const lockTint = g.createLinearGradient(0, 0, 0, H);
  lockTint.addColorStop(0, 'rgba(8, 20, 14, 0.06)');
  lockTint.addColorStop(0.55, 'rgba(8, 20, 14, 0.02)');
  lockTint.addColorStop(1, 'rgba(8, 20, 14, 0.22)');
  g.fillStyle = lockTint;
  g.fillRect(0, 0, W, H);

  // Cadeado no topo (acima da data)
  drawLockIcon(g, W / 2, 128, 30, 'rgba(8, 20, 14, 0.85)');

  // Pill "Deslize para desbloquear" na base
  const pillW = 336;
  const pillH = 54;
  const pillX = (W - pillW) / 2;
  const pillY = 1148;

  g.save();
  g.shadowColor = 'rgba(8, 20, 14, 0.16)';
  g.shadowBlur = 18;
  g.shadowOffsetY = 6;
  g.fillStyle = 'rgba(255, 255, 255, 0.62)';
  rounded(g, pillX, pillY, pillW, pillH, pillH / 2);
  g.fill();
  g.restore();

  g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  g.lineWidth = 1.5;
  rounded(g, pillX, pillY, pillW, pillH, pillH / 2);
  g.stroke();

  // Seta subtil para cima + texto
  g.save();
  g.strokeStyle = 'rgba(8, 20, 14, 0.78)';
  g.lineWidth = 2.4;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const chevX = pillX + 32;
  const chevY = pillY + pillH / 2 + 2;
  g.beginPath();
  g.moveTo(chevX - 7, chevY + 3);
  g.lineTo(chevX, chevY - 4);
  g.lineTo(chevX + 7, chevY + 3);
  g.stroke();

  g.fillStyle = 'rgba(8, 20, 14, 0.88)';
  g.font = "600 18px 'Poppins', system-ui, sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Deslize para desbloquear', W / 2 + 10, pillY + pillH / 2 + 1);
  g.restore();

  // Barra home
  g.fillStyle = 'rgba(8, 20, 14, 0.72)';
  rounded(g, W / 2 - 96, 1234, 192, 8, 4);
  g.fill();
}

function drawPhoneFeedScreen(g: CanvasRenderingContext2D, now: Date, avatar?: HTMLImageElement) {
  const W = g.canvas.width;
  drawPhoneBase(g, now, avatar);

  const summary = `${projects.length} projetos · ${skills.length} competências · ${story.length} marcos`;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(8, 20, 14, 0.82)';
  g.font = "600 19px 'Poppins', system-ui, sans-serif";
  g.fillText(summary, W / 2, 366);

  g.strokeStyle = 'rgba(8, 20, 14, 0.18)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(34, 392);
  g.lineTo(W - 34, 392);
  g.stroke();

  g.textAlign = 'left';
  g.fillStyle = '#08140e';
  g.font = "700 23px 'Poppins', system-ui, sans-serif";
  g.fillText('Projetos', 34, 424);
  g.textAlign = 'right';
  g.fillStyle = 'rgba(8, 20, 14, 0.6)';
  g.font = "600 17px 'Poppins', system-ui, sans-serif";
  g.fillText(`${projects.length}`, W - 34, 423);

  const cardX = 34;
  const cardW = W - 68;
  const cardH = 172;
  const gap = 12;
  const startY = 442;

  projects.forEach((project, index) => {
    const style = TYPE_STYLE[project.type];
    const y = startY + index * (cardH + gap);
    const cardGradient = g.createLinearGradient(cardX, y, cardX + cardW, y + cardH);
    cardGradient.addColorStop(0, rgba(style.a, 0.9));
    cardGradient.addColorStop(1, 'rgba(12,12,28,.86)');
    g.fillStyle = cardGradient;
    rounded(g, cardX, y, cardW, cardH, 24);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.22)';
    g.lineWidth = 1.5;
    g.stroke();

    drawBadge(g, style.label, cardX + 22, y + 18, style.accent, true);

    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,.98)';
    g.font = '700 29px system-ui, sans-serif';
    g.fillText(project.title, cardX + 22, y + 82);

    g.fillStyle = 'rgba(255,255,255,.78)';
    g.font = '400 18px system-ui, sans-serif';
    wrapText(g, project.summary, cardX + 22, y + 109, cardW - 44, 21, 2);

    g.fillStyle = rgba(style.accent, 0.85);
    g.font = '600 15px system-ui, sans-serif';
    g.fillText(project.stack.join(' · '), cardX + 22, y + 156, cardW - 44);
  });

  g.fillStyle = 'rgba(8, 20, 14, 0.65)';
  rounded(g, W / 2 - 96, 1234, 192, 8, 4);
  g.fill();
}

function drawSidebar(g: CanvasRenderingContext2D) {
  const width = 300;
  g.fillStyle = 'rgba(255,255,255,.022)';
  g.fillRect(0, 86, width, g.canvas.height - 86);
  g.fillStyle = 'rgba(255,255,255,.07)';
  g.fillRect(width - 1, 86, 1, g.canvas.height - 86);

  g.fillStyle = '#eef2f8';
  g.beginPath();
  g.arc(56, 152, 20, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#070b14';
  g.beginPath();
  g.arc(56, 152, 8, 0, Math.PI * 2);
  g.fill();
  g.textAlign = 'left';
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.font = '700 24px system-ui, sans-serif';
  g.fillText('PORTFÓLIO', 88, 160);

  const nav = ['Projetos', 'Competências', 'Percurso'];
  nav.forEach((label, index) => {
    const y = 238 + index * 60;
    if (index === 0) {
      g.fillStyle = 'rgba(120,155,255,.16)';
      rounded(g, 26, y - 30, 248, 48, 14);
      g.fill();
      g.strokeStyle = 'rgba(130,165,255,.35)';
      g.lineWidth = 1.5;
      g.stroke();
    }
    g.fillStyle = index === 0 ? 'rgba(238,243,255,.96)' : 'rgba(255,255,255,.5)';
    g.font = '600 21px system-ui, sans-serif';
    g.fillText(label, 48, y);
    g.textAlign = 'right';
    g.fillStyle = 'rgba(255,255,255,.32)';
    g.font = '500 17px system-ui, sans-serif';
    g.fillText(String(index === 0 ? projects.length : index === 1 ? skills.length : story.length), 250, y);
    g.textAlign = 'left';
  });

  g.fillStyle = 'rgba(148,175,255,.68)';
  g.font = '700 15px system-ui, sans-serif';
  g.fillText('C O M P E T Ê N C I A S', 38, 480);

  skills.forEach((skill, index) => {
    const y = 526 + index * 44;
    g.fillStyle = 'rgba(255,255,255,.84)';
    g.font = '600 17px system-ui, sans-serif';
    g.fillText(skill.name, 38, y);
    g.textAlign = 'right';
    g.fillStyle = 'rgba(255,255,255,.42)';
    g.font = '500 15px system-ui, sans-serif';
    g.fillText(`${skill.level}/5`, 258, y);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,.1)';
    rounded(g, 38, y + 11, 220, 6, 3);
    g.fill();
    g.fillStyle = 'rgba(145,180,255,.85)';
    rounded(g, 38, y + 11, Math.max(10, (220 * skill.level) / 5), 6, 3);
    g.fill();
  });

  const storyY = 778;
  g.fillStyle = 'rgba(148,175,255,.68)';
  g.font = '700 15px system-ui, sans-serif';
  g.fillText('P E R C U R S O', 38, storyY);

  story.forEach((entry, index) => {
    const y = storyY + 40 + index * 58;
    g.fillStyle = 'rgba(255,255,255,.86)';
    g.font = '600 17px system-ui, sans-serif';
    g.fillText(entry.title, 38, y);
    g.textAlign = 'right';
    g.fillStyle = 'rgba(255,255,255,.38)';
    g.font = '600 14px system-ui, sans-serif';
    g.fillText(String(entry.year), 258, y);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,.48)';
    g.font = '400 14px system-ui, sans-serif';
    g.fillText(entry.text, 38, y + 21, 220);
  });
}

function drawWebScreen(g: CanvasRenderingContext2D) {
  const W = g.canvas.width;
  const H = g.canvas.height;

  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#060912');
  bg.addColorStop(0.55, '#080d19');
  bg.addColorStop(1, '#0d1628');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  glow(g, 280, 160, 600, 'rgba(74,120,255,.20)');
  glow(g, 1210, 850, 520, 'rgba(255,120,200,.13)');

  g.fillStyle = 'rgba(255,255,255,.035)';
  g.fillRect(0, 0, W, 86);
  g.fillStyle = 'rgba(255,255,255,.09)';
  g.fillRect(0, 85, W, 1);
  const dots = ['#ff6b6b', '#ffd166', '#4fd1a5'];
  dots.forEach((color, index) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(44 + index * 32, 43, 9, 0, Math.PI * 2);
    g.fill();
  });
  g.fillStyle = 'rgba(255,255,255,.07)';
  rounded(g, 176, 24, 700, 38, 19);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.42)';
  g.font = '500 21px system-ui, sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText('portfolio.local', 204, 44);
  g.textBaseline = 'alphabetic';

  drawSidebar(g);

  const left = 356;
  const cardW = 578;
  const cardH = 286;
  const gap = 24;

  g.textAlign = 'left';
  g.fillStyle = 'rgba(148,175,255,.72)';
  g.font = '700 19px system-ui, sans-serif';
  g.fillText('P O R T F Ó L I O   ·   P R O J E C T O S', left, 160);

  g.fillStyle = 'rgba(244,247,255,.97)';
  g.font = '700 78px system-ui, sans-serif';
  g.fillText('Projetos', left, 242);

  g.fillStyle = 'rgba(255,255,255,.5)';
  g.font = '500 24px system-ui, sans-serif';
  g.fillText(
    `${projects.length} projetos · ${skills.length} competências · ${story.length} marcos no percurso`,
    left,
    296,
  );

  projects.forEach((project, index) => {
    const style = TYPE_STYLE[project.type];
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = left + col * (cardW + gap);
    const y = 348 + row * (cardH + gap);

    const cardGradient = g.createLinearGradient(x, y, x + cardW, y + cardH);
    cardGradient.addColorStop(0, style.a);
    cardGradient.addColorStop(1, style.b);
    g.fillStyle = cardGradient;
    rounded(g, x, y, cardW, cardH, 28);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.14)';
    g.lineWidth = 2;
    g.stroke();

    glowForCard(g, x + cardW - 90, y + 70, 180, rgba(style.accent, 0.18));

    drawBadge(g, style.label, x + 28, y + 28, style.accent);

    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,.97)';
    g.font = '700 44px system-ui, sans-serif';
    g.fillText(project.title, x + 28, y + 112);

    g.fillStyle = 'rgba(255,255,255,.72)';
    g.font = '400 20px system-ui, sans-serif';
    wrapText(g, project.summary, x + 28, y + 150, cardW - 56, 26, 2);

    g.fillStyle = rgba(style.accent, 0.86);
    g.font = '600 18px system-ui, sans-serif';
    g.fillText(project.stack.join(' · '), x + 28, y + 230, cardW - 56);

    g.fillStyle = 'rgba(255,255,255,.44)';
    g.font = '500 16px system-ui, sans-serif';
    g.fillText(project.role, x + 28, y + 260);
  });

  g.fillStyle = 'rgba(255,255,255,.32)';
  g.font = '500 15px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText(`Portfólio · ${bootedAt.getFullYear()}`, left, H - 22);
  g.textAlign = 'right';
  g.fillText('3D interactive', W - 64, H - 22);
}

function glowForCard(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  const gradient = g.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gradient;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function minuteKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${date.getHours()}-${date.getMinutes()}`;
}

function createLivePhoneTexture(
  draw: (g: CanvasRenderingContext2D, now: Date, avatar?: HTMLImageElement) => void,
  maxAniso = 8,
) {
  const canvas = document.createElement('canvas');
  canvas.width = 586;
  canvas.height = 1280;
  const g = canvas.getContext('2d')!;
  let lastKey = minuteKey(new Date());
  draw(g, new Date());

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;

  const img = new Image();
  const redraw = () => {
    const now = new Date();
    lastKey = minuteKey(now);
    draw(g, now, img.complete && img.naturalWidth > 0 ? img : undefined);
    texture.needsUpdate = true;
  };

  img.onload = redraw;
  img.src = '/images/avatar-airon.png';
  if ('fonts' in document) {
    void document.fonts.ready.then(redraw);
  }

  const timer = window.setInterval(() => {
    const now = new Date();
    const nextKey = minuteKey(now);
    if (nextKey !== lastKey) {
      lastKey = nextKey;
      draw(g, now, img.complete && img.naturalWidth > 0 ? img : undefined);
      texture.needsUpdate = true;
    }
  }, 5000);

  const baseDispose = texture.dispose.bind(texture);
  texture.dispose = () => {
    window.clearInterval(timer);
    baseDispose();
  };

  return texture;
}

/** Ecrã inicial do telemóvel (tela bloqueada): barra de estado, hora/data em tempo real e retrato sobre degradê. */
export function useWallpaper(maxAniso = 8) {
  return useMemo(() => createLivePhoneTexture(drawPhoneScreen, maxAniso), [maxAniso]);
}

/** Ecrã desbloqueado do telemóvel: mantém fundo e hora/data em tempo real, adicionando resumo e projetos. */
export function createPhoneFeedTexture(maxAniso = 8) {
  return createLivePhoneTexture(drawPhoneFeedScreen, maxAniso);
}

/** Ecrã de monitor/browser usado quando o telemóvel expande para o modo Web. */
export function createWebTexture(maxAniso = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1000;
  const g = canvas.getContext('2d')!;
  drawWebScreen(g);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;
  return texture;
}
