import './Dock.css';

const ITEMS = [
  { label: 'Sobre / UPCA', target: 'sobre' },
  { label: 'Mobile', target: 'mobile' },
  { label: 'Web', target: 'web' },
  { label: 'Contacto', target: 'contacto' },
] as const;

export function Dock() {
  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return (
    <nav className="dock" aria-label="Secções">
      {ITEMS.map((item) => (
        <button key={item.target} type="button" className="dock__btn" onClick={() => go(item.target)}>
          {item.label}
        </button>
      ))}
    </nav>
  );
}
