import { site } from '../content/site';
import { useReveal } from './useReveal';

export function About() {
  const ref = useReveal<HTMLElement>();
  const about = site.about;
  const split = about.title.lastIndexOf(' ');
  const titleLead = split >= 0 ? about.title.slice(0, split + 1) : '';
  const titleHighlight = split >= 0 ? about.title.slice(split + 1) : about.title;
  return (
    <section id="sobre" className="sec sec--about" data-phone="right" ref={ref}>
      <div className="about__zone" data-about-zone aria-hidden="true" />
      <div className="sec__text sec__text--left">
        <h2 className="title reveal">
          {titleLead}
          <span className="about__highlight">{titleHighlight}</span>
        </h2>
        {about.body.map((paragraph, index) => (
          <p key={index} className="copy reveal d1">{paragraph}</p>
        ))}
      </div>
    </section>
  );
}
