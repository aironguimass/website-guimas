import { useEffect, useRef, type CSSProperties } from 'react';
import { projectKindLabel, projectLink, projects } from '../content';
import {
  LANTERN_MOBILE_BREAKPOINT,
  lantern,
  lanternIndex,
  lanternProgress,
} from '../scene/lanternState';
import './Lanterna.css';

const pad = (value: number) => String(value).padStart(2, '0');

export function Lanterna() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  const currentRef = useRef<HTMLSpanElement>(null);
  const count = projects.length;

  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;

    const media = window.matchMedia(`(max-width: ${LANTERN_MOBILE_BREAKPOINT}px)`);
    let raf = 0;

    const apply = () => {
      raf = 0;
      const rect = section.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const mobile = media.matches;

      lantern.anchorY = rect.top + window.scrollY;

      if (mobile) {
        lantern.simple = true;
        lantern.progress = 0;
        lantern.active = rect.top <= viewportHeight * 0.4 && rect.top > -viewportHeight * 0.7;
        section.style.setProperty('--p', '0');
        section.style.setProperty('--lantern-tail', '0px');
        track.style.transform = '';
        track.style.transitionDuration = '';
        cardRefs.current.forEach((card, index) => {
          if (!card) return;
          card.classList.toggle('is-lit', index === 0);
          if (index === 0) card.setAttribute('aria-current', 'true');
          else card.removeAttribute('aria-current');
        });
        if (currentRef.current) currentRef.current.textContent = '01';
        return;
      }

      lantern.simple = false;
      const progress = lanternProgress(rect.top, section.offsetHeight, viewportHeight);
      const lit = lanternIndex(progress, count);

      lantern.progress = progress;
      lantern.active = rect.top <= 1 && rect.bottom >= viewportHeight - 1;
      section.style.setProperty('--p', progress.toFixed(4));

      const visibleW = Math.max(0, window.innerWidth - track.offsetLeft * 2);
      const maxShift = Math.max(0, track.offsetWidth - visibleW);
      const shift = progress * maxShift;
      section.style.setProperty('--lantern-tail', '0px');
      track.style.transitionDuration = '';
      track.style.transform = `translate3d(${(-shift).toFixed(2)}px, -50%, 0)`;

      cardRefs.current.forEach((card, index) => {
        if (!card) return;
        const isLit = index === lit;
        card.classList.toggle('is-lit', isLit);
        if (isLit) card.setAttribute('aria-current', 'true');
        else card.removeAttribute('aria-current');
      });

      if (currentRef.current) currentRef.current.textContent = pad(lit + 1);
    };

    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(apply);
    };
    const onResize = () => onScroll();

    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    media.addEventListener('change', onResize);
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(section);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      media.removeEventListener('change', onResize);
      resizeObserver.disconnect();
      section.style.removeProperty('--lantern-tail');
      track.style.transitionDuration = '';
      lantern.progress = 0;
      lantern.active = false;
      lantern.simple = false;
      lantern.anchorY = 0;
    };
  }, [count]);

  return (
    <section
      id="trabalhos"
      ref={sectionRef}
      className="lanterna"
      aria-labelledby="lanterna-title"
      style={{ '--items': count } as CSSProperties}
    >
      <div className="lanterna__stage">
        <div className="lanterna__glow" aria-hidden="true" />

        <header className="lanterna__intro">
          <h2 id="lanterna-title" className="title lanterna__title">
            <span className="lanterna__title-accent">Meus</span> Trabalhos
          </h2>
        </header>

        <div className="lanterna__viewport">
          <div className="lanterna__track" ref={trackRef}>
            {projects.map((project, index) => {
              const link = projectLink(project);
              const coverNode = project.cover ? (
                <figure
                  className={`lanterna__cover${
                    project.coverFit === 'contain' ? ' lanterna__cover--contain' : ''
                  }`}
                  style={{ '--cover': `url("${project.cover}")` } as CSSProperties}
                >
                  <img
                    src={project.cover}
                    alt={`Portátil com o site ${project.title}`}
                    decoding="async"
                  />
                </figure>
              ) : (
                <div className="lanterna__laptop" aria-hidden="true">
                  <div className="lanterna__laptop-inner">
                    <div className="lanterna__screen">
                      {project.shot ? (
                        <img className="lanterna__shot" src={project.shot} alt="" />
                      ) : project.logo ? (
                        <img className="lanterna__screen-logo" src={project.logo} alt="" />
                      ) : (
                        <span className="lanterna__screen-empty" />
                      )}
                    </div>
                    <div className="lanterna__base" />
                  </div>
                </div>
              );
              return (
                <article
                  key={project.id}
                  className={`lanterna__card${index === 0 ? ' is-lit' : ''}`}
                  ref={(node) => {
                    cardRefs.current[index] = node;
                  }}
                  aria-current={index === 0 ? 'true' : undefined}
                >
                  <div className="lanterna__card-head">
                    <span className="lanterna__kicker">
                      {pad(index + 1)} · {projectKindLabel(project)}
                    </span>
                  </div>

                  {link ? (
                    <a
                      className="lanterna__cover-link"
                      href={link}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Abrir ${project.title}`}
                    >
                      {coverNode}
                    </a>
                  ) : (
                    coverNode
                  )}

                  <div className="lanterna__card-title-row">
                    <h3 className="lanterna__card-title">{project.title}</h3>
                    {project.logo && (
                      <img
                        className="lanterna__logo"
                        src={project.logo}
                        alt={`Logótipo ${project.title}`}
                      />
                    )}
                  </div>
                  <p className="lanterna__desc">{project.summary}</p>
                  <p className="lanterna__role">{project.role}</p>
                  <div className="lanterna__tags">
                    {project.stack.map((tag) => (
                      <i key={tag}>{tag}</i>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div className="lanterna__hud" aria-hidden="true">
          <span className="lanterna__count">
            <span ref={currentRef}>01</span> / {pad(count)}
          </span>
          <span className="lanterna__progress">
            <span />
          </span>
        </div>
      </div>
    </section>
  );
}