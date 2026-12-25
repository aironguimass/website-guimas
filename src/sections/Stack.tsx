import { OrbitingGlobe } from './OrbitingGlobe';
import { useReveal } from './useReveal';
import './Stack.css';

export function Stack() {
  const ref = useReveal<HTMLElement>();

  return (
    <section id="stack" className="sec stack" data-phone="top" ref={ref}>
      <div className="stack__intro">
        <p className="stack__eyebrow">Competências</p>
        <h2 className="title reveal">Stack</h2>
      </div>

      <div className="stack__globe">
        <OrbitingGlobe />
      </div>
    </section>
  );
}
