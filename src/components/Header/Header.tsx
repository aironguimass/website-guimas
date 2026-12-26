/* From Uiverse.io by doniaskima - https://uiverse.io/doniaskima/happy-turtle-32
MIT License, Copyright (c) doniaskima (doniaskima) */
/* From Uiverse.io by satyamchaudharydev - https://uiverse.io/satyamchaudharydev/quick-chicken-50
MIT License, Copyright (c) satyamchaudharydev (satyam) */
import './Header.css';

const LINKS = [
  { label: 'Sobre', href: '#sobre' },
  { label: 'Trabalhos', href: '#trabalhos' },
  { label: 'Stack', href: '#stack' },
  { label: 'Contacto', href: '#contacto' },
];

export function Header() {
  return (
    <header className="site-header">
      <a
        className="site-header__brand brand-btn"
        href="#inicio"
        data-text="Airon Guimarães | Developer"
      >
        <span className="brand-btn__actual">&nbsp;Airon Guimarães | Developer&nbsp;</span>
        <span aria-hidden="true" className="brand-btn__hover">
          &nbsp;Airon Guimarães | Developer&nbsp;
        </span>
      </a>
      <nav className="site-header__nav" aria-label="Principal">
        {LINKS.map((link) => (
          <a key={link.href} className="site-header__link header-btn" href={link.href}>
            <span className="header-btn__original">{link.label}</span>
            <span className="header-btn__letters" aria-hidden="true">
              {Array.from(link.label).map((letter, index) => (
                <span key={`${link.href}-${index}`}>{letter}</span>
              ))}
            </span>
          </a>
        ))}
      </nav>
    </header>
  );
}
