import { site } from '../content/site';
import { useReveal } from './useReveal';

export function SkillsContact() {
  const ref = useReveal<HTMLElement>();
  return (
    <section id="contacto" className="sec sec--end" data-phone="center" ref={ref}>
      <span className="num num--center" aria-hidden="true">04</span>
      <div className="end__bottom">
        <h2 className="title reveal d2">{site.contact.title}</h2>
        <ul className="links reveal d3">
          {site.contact.links.map((link) => (
            <li key={link.label}>
              <a href={link.href} target="_blank" rel="noreferrer">{link.label} ↗</a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
