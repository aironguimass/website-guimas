import { useEffect, useRef } from 'react';
import * as Matter from 'matter-js';
import {
  PHONE_STACK_BREAKPOINT,
  PHONE_VIEW_HEIGHT_RATIO,
  PHONE_VIEW_WIDTH_RATIO,
  PHRASE_BOX_PAD_X,
  PHRASE_BOX_PAD_Y,
  STACKED_BOTTOM,
  STACKED_EDGE_PAD,
  STACKED_LINE_GAP,
  STACKED_PHONE_MARGIN_X,
  STACKED_PHONE_MARGIN_Y,
  STACKED_TOP,
  isPhoneStacked,
  phoneFitScale,
} from '../../scene/phoneLayout';
import './PhrasePhysics.css';

type WordId = 'ola' | 'eu' | 'sou' | 'airon' | 'guimaraes' | 'dev' | 'mobile' | 'web';

type WordDef = {
  id: WordId;
  text: string;
  className: string;
};

type WordEntry = {
  id: WordId;
  el: HTMLElement;
  body: Matter.Body;
  home: { x: number; y: number };
  reach: number;
};

type Bounds = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

type Dims = { w: number; h: number };

const WORDS: WordDef[] = [
  { id: 'ola', text: 'Olá!', className: 'phrase phrase--greet' },
  { id: 'eu', text: 'Eu', className: 'phrase phrase--greet' },
  { id: 'sou', text: 'sou', className: 'phrase phrase--greet' },
  { id: 'airon', text: 'Airon', className: 'phrase phrase--name' },
  { id: 'guimaraes', text: 'Guimarães.', className: 'phrase phrase--name' },
  { id: 'dev', text: 'Desenvolvedor', className: 'phrase phrase--dev' },
  { id: 'mobile', text: 'Mobile', className: 'phrase phrase--focus' },
  { id: 'web', text: 'Web', className: 'phrase phrase--focus' },
];

const LEFT_ROWS: WordId[][] = [['ola', 'eu', 'sou'], ['airon'], ['guimaraes']];
const RIGHT_ROWS: WordId[][] = [['dev'], ['mobile'], ['web']];

const SIDE_LINE_GAP = 6;
const POINTER_KICK_MIN = 0.04;
const RETURN_COLLISION_IDLE = 60;
const HOME_STIFFNESS = 0.002025;
const HOME_DAMPING = 0.05;
const HOME_MAX_ACCEL = 0.4;
const HOME_ANGLE_MAX_ACCEL = 0.004;
const HOME_SNAP_DISTANCE = 0.5;
const HOME_SNAP_ANGLE = 0.012;
const HOME_SNAP_SPEED = 0.8;
const HOME_SNAP_SPIN = 0.01;

const WALL_CATEGORY = 0x0001;
const PHONE_CATEGORY = 0x0002;
const WORD_CATEGORY = 0x0004;
const FULL_MASK = WALL_CATEGORY | PHONE_CATEGORY | WORD_CATEGORY;
const RETURN_MASK = WALL_CATEGORY;

export function PhrasePhysics() {
  const fieldRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;

    const elements = new Map<WordId, HTMLElement>();
    field.querySelectorAll<HTMLElement>('[data-phrase]').forEach((element) => {
      elements.set(element.dataset.phrase as WordId, element);
    });

    const engine = Matter.Engine.create({ enableSleeping: false });
    engine.gravity.x = 0;
    engine.gravity.y = 0;

    const pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false, seen: false };
    let bounds: Bounds = { left: 18, right: window.innerWidth - 18, top: 88, bottom: window.innerHeight - 64 };
    let entries: WordEntry[] = [];
    let lastPointerActivity = 0;
    let atHome = true;
    let maskState = FULL_MASK;
    let alive = true;
    let accumulator = 0;

    const wordFilter = (mask: number) => ({ category: WORD_CATEGORY, mask, group: 0 });

    const setWordMask = (mask: number) => {
      if (maskState === mask) return;
      maskState = mask;
      for (const entry of entries) entry.body.collisionFilter.mask = mask;
    };

    const snapEntry = (entry: WordEntry) => {
      Matter.Body.setPosition(entry.body, entry.home);
      Matter.Body.setAngle(entry.body, 0);
      Matter.Body.setVelocity(entry.body, { x: 0, y: 0 });
      Matter.Body.setAngularVelocity(entry.body, 0);
    };

    const applyHomeAssist = () => {
      for (const entry of entries) {
        const { body, home } = entry;
        const dx = home.x - body.position.x;
        const dy = home.y - body.position.y;
        const distance = Math.hypot(dx, dy);
        const angle = Math.atan2(Math.sin(body.angle), Math.cos(body.angle));
        const speed = Math.hypot(body.velocity.x, body.velocity.y);
        if (
          distance < HOME_SNAP_DISTANCE &&
          Math.abs(angle) < HOME_SNAP_ANGLE &&
          speed < HOME_SNAP_SPEED &&
          Math.abs(body.angularVelocity) < HOME_SNAP_SPIN
        ) {
          snapEntry(entry);
          continue;
        }
        const pull = distance > 0.0001 ? Math.min(HOME_STIFFNESS * distance, HOME_MAX_ACCEL) / distance : 0;
        Matter.Body.setVelocity(body, {
          x: body.velocity.x + dx * pull - body.velocity.x * HOME_DAMPING,
          y: body.velocity.y + dy * pull - body.velocity.y * HOME_DAMPING,
        });
        const anglePull =
          Math.abs(angle) > 0.0001 ? Math.min(HOME_STIFFNESS * Math.abs(angle), HOME_ANGLE_MAX_ACCEL) : 0;
        Matter.Body.setAngularVelocity(
          body,
          body.angularVelocity - Math.sign(angle) * anglePull - body.angularVelocity * HOME_DAMPING,
        );
      }
    };

    const atAllHomes = () =>
      entries.every(
        ({ body, home }) =>
          Math.abs(body.position.x - home.x) < 0.001 &&
          Math.abs(body.position.y - home.y) < 0.001 &&
          Math.abs(Math.atan2(Math.sin(body.angle), Math.cos(body.angle))) < 0.0005 &&
          Math.hypot(body.velocity.x, body.velocity.y) < 0.01 &&
          Math.abs(body.angularVelocity) < 0.0005,
      );

    const heroActive = () => window.scrollY < window.innerHeight * 0.15;

    const rebuild = () => {
      const rect = field.getBoundingClientRect();
      const width = Math.max(rect.width, 1);
      const height = Math.max(rect.height, 1);
      const mobile = width <= PHONE_STACK_BREAKPOINT;
      const stacked = isPhoneStacked(width, height);

      const left = 18;
      const right = width - 18;
      const top = stacked ? STACKED_TOP : 88;
      const bottom = height - (stacked ? STACKED_BOTTOM : 64);
      bounds = { left, right, top, bottom };

      Matter.Composite.clear(engine.world, false);

      const wall = {
        isStatic: true,
        restitution: 0.55,
        friction: 0.04,
        label: 'wall',
        collisionFilter: { category: WALL_CATEGORY, mask: 0xffffffff, group: 0 },
      };
      Matter.Composite.add(engine.world, [
        Matter.Bodies.rectangle((left + right) / 2, top - 30, right - left + 120, 60, wall),
        Matter.Bodies.rectangle((left + right) / 2, bottom + 30, right - left + 120, 60, wall),
        Matter.Bodies.rectangle(left - 30, (top + bottom) / 2, 60, bottom - top + 120, wall),
        Matter.Bodies.rectangle(right + 30, (top + bottom) / 2, 60, bottom - top + 120, wall),
      ]);

      const centerX = width / 2;
      const centerY = height / 2;
      const fit = phoneFitScale(width, height);
      const visiblePhoneW = height * PHONE_VIEW_WIDTH_RATIO * fit;
      const visiblePhoneH = height * PHONE_VIEW_HEIGHT_RATIO * fit;
      const phoneW = stacked
        ? visiblePhoneW + STACKED_PHONE_MARGIN_X * 2
        : Math.min(width * (mobile ? 0.8 : 0.46), visiblePhoneW + (mobile ? 50 : 56));
      const phoneH = stacked
        ? visiblePhoneH + STACKED_PHONE_MARGIN_Y * 2
        : Math.min(height * (mobile ? 0.66 : 0.68), visiblePhoneH + (mobile ? 20 : 38));

      Matter.Composite.add(
        engine.world,
        Matter.Bodies.rectangle(centerX, centerY, phoneW, phoneH, {
          isStatic: true,
          restitution: 0.65,
          friction: 0.02,
          chamfer: { radius: Math.min(48, phoneW * 0.14) },
          label: 'phone',
          collisionFilter: { category: PHONE_CATEGORY, mask: 0xffffffff, group: 0 },
        }),
      );

      const dims = new Map<WordId, Dims>();
      for (const word of WORDS) {
        const el = elements.get(word.id);
        if (!el) continue;
        dims.set(word.id, {
          w: Math.ceil(el.offsetWidth + PHRASE_BOX_PAD_X * 2),
          h: Math.ceil(el.offsetHeight + PHRASE_BOX_PAD_Y * 2),
        });
      }
      const sizeOf = (id: WordId) => dims.get(id) ?? { w: 0, h: 0 };

      const rowHeights = (rows: WordId[][]) => rows.map((row) => Math.max(...row.map((id) => sizeOf(id).h)));
      const groupHeight = (rows: WordId[][], lineGap: number) => {
        const heights = rowHeights(rows);
        return heights.reduce((sum, value) => sum + value, 0) + lineGap * (rows.length - 1);
      };

      const layoutGroup = (rows: WordId[][], axisX: number, blockTop: number, lineGap: number) => {
        const heights = rowHeights(rows);
        const homes: Partial<Record<WordId, { x: number; y: number }>> = {};
        let y = blockTop;
        rows.forEach((row, rowIndex) => {
          const rowHeight = heights[rowIndex];
          const rowWidth = row.reduce((sum, id) => sum + sizeOf(id).w, 0);
          let x = axisX - rowWidth / 2;
          for (const id of row) {
            const size = sizeOf(id);
            homes[id] = { x: x + size.w / 2, y: y + rowHeight / 2 };
            x += size.w;
          }
          y += rowHeight + lineGap;
        });
        return homes;
      };

      const leftEdge = centerX - phoneW / 2;
      const rightEdge = centerX + phoneW / 2;
      const leftMid = (left + leftEdge) / 2;
      const rightMid = (rightEdge + right) / 2;

      const homes: Partial<Record<WordId, { x: number; y: number }>> = stacked
        ? {
            ...layoutGroup(LEFT_ROWS, centerX, top + STACKED_EDGE_PAD, STACKED_LINE_GAP),
            ...layoutGroup(
              RIGHT_ROWS,
              centerX,
              bottom - STACKED_EDGE_PAD - groupHeight(RIGHT_ROWS, STACKED_LINE_GAP),
              STACKED_LINE_GAP,
            ),
          }
        : {
            ...layoutGroup(LEFT_ROWS, leftMid, centerY - groupHeight(LEFT_ROWS, SIDE_LINE_GAP) / 2, SIDE_LINE_GAP),
            ...layoutGroup(RIGHT_ROWS, rightMid, centerY - groupHeight(RIGHT_ROWS, SIDE_LINE_GAP) / 2, SIDE_LINE_GAP),
          };

      entries = [];
      for (const word of WORDS) {
        const el = elements.get(word.id);
        const home = homes[word.id];
        if (!el || !home) continue;
        const size = sizeOf(word.id);
        const body = Matter.Bodies.rectangle(home.x, home.y, size.w, size.h, {
          chamfer: { radius: Math.min(14, size.h / 2) },
          restitution: 0.6,
          friction: 0.01,
          frictionAir: 0.04,
          density: 0.0012,
          label: word.id,
          collisionFilter: wordFilter(FULL_MASK),
        });
        Matter.Composite.add(engine.world, body);
        entries.push({ id: word.id, el, body, home, reach: Math.max(size.w, size.h) * 0.5 + 40 });
      }

      lastPointerActivity = 0;
      atHome = true;
      maskState = FULL_MASK;
      accumulator = 0;

      render();
      field.classList.add('is-ready');
    };

    const render = () => {
      for (const entry of entries) {
        const { position } = entry.body;
        entry.el.style.transform = `translate3d(${position.x}px, ${position.y}px, 0) translate(-50%, -50%) rotate(${entry.body.angle}rad)`;
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        pointer.active = false;
        pointer.seen = false;
        pointer.vx = 0;
        pointer.vy = 0;
        return;
      }
      if (!heroActive()) return;
      const rect = field.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
        pointer.active = false;
        pointer.seen = false;
        pointer.vx = 0;
        pointer.vy = 0;
        return;
      }
      if (pointer.seen) {
        pointer.vx = x - pointer.x;
        pointer.vy = y - pointer.y;
      } else {
        pointer.vx = 0;
        pointer.vy = 0;
        pointer.seen = true;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.active = true;
      lastPointerActivity = performance.now();
      atHome = false;
      setWordMask(FULL_MASK);
    };

    const onPointerLeave = () => {
      pointer.active = false;
      pointer.seen = false;
      pointer.vx = 0;
      pointer.vy = 0;
    };

    const againstPointer = () => {
      if (!pointer.active) return;
      const rawSpeed = Math.hypot(pointer.vx, pointer.vy);
      if (rawSpeed < POINTER_KICK_MIN) {
        pointer.vx = 0;
        pointer.vy = 0;
        return;
      }
      const speed = Math.min(rawSpeed, 70);
      for (const { body, reach } of entries) {
        const dx = body.position.x - pointer.x;
        const dy = body.position.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= reach) continue;
        const nx = dist > 0.001 ? dx / dist : 0;
        const ny = dist > 0.001 ? dy / dist : -1;
        const near = 1 - dist / reach;
        const towards = Math.max(0, pointer.vx * nx + pointer.vy * ny);
        const kick = near * (1.6 + speed * 0.06 + towards * 0.14);
        Matter.Body.setVelocity(body, {
          x: body.velocity.x + nx * kick,
          y: body.velocity.y + ny * kick,
        });
        Matter.Body.setAngularVelocity(body, body.angularVelocity + (nx * 0.012 + pointer.vx * 0.00035) * near);
      }
      pointer.vx *= 0.55;
      pointer.vy *= 0.55;
    };

    rebuild();
    void document.fonts?.ready.then(() => {
      if (alive) rebuild();
    });

    const resizeObserver = new ResizeObserver(rebuild);
    resizeObserver.observe(field);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('blur', onPointerLeave);
    document.documentElement.addEventListener('mouseleave', onPointerLeave);

    const STEP = 1000 / 60;
    let raf = 0;
    let last = performance.now();
    let wasActive = true;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(now - last, 50);
      last = now;
      const active = heroActive();
      if (!active) {
        if (wasActive) {
          pointer.active = false;
          pointer.seen = false;
          pointer.vx = 0;
          pointer.vy = 0;
        }
        wasActive = false;
        if (atHome) {
          accumulator = 0;
          return;
        }
        setWordMask(RETURN_MASK);
      } else {
        if (!wasActive) {
          wasActive = true;
          accumulator = 0;
        }
        if (atHome) return;
        setWordMask(now - lastPointerActivity >= RETURN_COLLISION_IDLE ? RETURN_MASK : FULL_MASK);
      }

      accumulator += dt;
      while (accumulator >= STEP) {
        applyHomeAssist();
        if (active) againstPointer();
        Matter.Engine.update(engine, STEP);
        accumulator -= STEP;
      }

      if (atAllHomes()) {
        for (const entry of entries) snapEntry(entry);
        atHome = true;
        setWordMask(FULL_MASK);
      }
      render();
    };
    raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('blur', onPointerLeave);
      document.documentElement.removeEventListener('mouseleave', onPointerLeave);
      Matter.Composite.clear(engine.world, false);
      Matter.Engine.clear(engine);
    };
  }, []);

  return (
    <div className="hero__phrases" ref={fieldRef} aria-label="Apresentação">
      {WORDS.map((word) => (
        <span key={word.id} className={word.className} data-phrase={word.id}>
          {word.text}
        </span>
      ))}
    </div>
  );
}
