import { useEffect, useRef } from "react";
import "./CustomCursor.css";

const LERP = 0.2;
const NO_CURSOR = ".site-header, .social-links, .sec--end .links, .guimas-contact__val, .guimas-contact__list a";

export default function CustomCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const tintRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ring = ringRef.current;
    const tint = tintRef.current;
    if (!ring || !tint) return;

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine) {
      ring.style.display = "none";
      tint.style.display = "none";
      return;
    }

    const root = document.documentElement;
    root.classList.add("has-custom-cursor");
    const layers = [ring, tint];

    let tx = -100;
    let ty = -100;
    let x = tx;
    let y = ty;
    let frame = 0;

    const setClass = (name: string, active: boolean) => {
      for (const layer of layers) layer.classList.toggle(name, active);
    };

    const updateHover = (target: Element | null) => {
      setClass("is-hidden", !!target?.closest(NO_CURSOR));
    };

    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      setClass("is-on", true);
      updateHover(e.target as Element | null);
    };

    const onScroll = () => {
      if (!ring.classList.contains("is-on")) return;
      updateHover(document.elementFromPoint(tx, ty));
    };

    const onLeave = () => setClass("is-on", false);

    const loop = () => {
      x += (tx - x) * LERP;
      y += (ty - y) * LERP;
      const transform = `translate3d(${x}px, ${y}px, 0)`;
      for (const layer of layers) layer.style.transform = transform;
      frame = requestAnimationFrame(loop);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    root.addEventListener("mouseleave", onLeave);
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      root.removeEventListener("mouseleave", onLeave);
      root.classList.remove("has-custom-cursor");
    };
  }, []);

  return (
    <>
      <div ref={tintRef} className="cursor-tint" aria-hidden="true" />
      <div ref={ringRef} className="custom-cursor" aria-hidden="true" />
    </>
  );
}
