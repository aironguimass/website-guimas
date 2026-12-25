import { type Project } from '../content/site';
import { useReveal } from './useReveal';

type Props = {
  id: string;
  num: string;
  title: string;
  intro: string;
  projects: Project[];
  phone: 'left' | 'right';
};

export function Works({ id, num, title, intro, projects, phone }: Props) {
  const ref = useReveal<HTMLElement>();
  return (
    <section id={id} className="sec" data-phone={phone} ref={ref}>
      <span className={`num num--${phone === 'left' ? 'right' : 'left'}`} aria-hidden="true">{num}</span>
      <div className={`sec__text sec__text--${phone === 'left' ? 'right' : 'left'}`}>
        <h2 className="title reveal">{title}</h2>
        <p className="copy reveal d1">{intro}</p>
        <ul className="cards">
          {projects.map((project, index) => (
            <li key={project.id} className={`card reveal d${Math.min(index + 2, 3)}`}>
              <div className="card__head"><strong>{project.name}</strong><span>{project.kind}</span></div>
              <p>{project.desc}</p>
              <div className="card__tags">{project.tags.map((tag) => <i key={tag}>{tag}</i>)}</div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
