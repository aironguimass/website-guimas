import "./ContactFooter.css";

type ContactFooterProps = {
  email?: string;
};

export function ContactFooter({ email = "guimas.contact@gmail.com" }: ContactFooterProps) {
  return (
    <section id="contacto" className="guimas-contact" aria-label="Contactos">
      <div className="guimas-contact__inner">
        <div className="guimas-contact__grid">
          <div className="guimas-contact__col">
            <h3 className="guimas-contact__sub">Email</h3>
            <a href={`mailto:${email}`} className="guimas-contact__val">{email}</a>
            <h3 className="guimas-contact__sub" style={{ marginTop: '24px' }}>Localização</h3>
            <p className="guimas-contact__val">Braga, Portugal</p>
          </div>

          <div className="guimas-contact__col guimas-contact__col--social">
            <h3 className="guimas-contact__sub">Social</h3>
            <ul className="guimas-contact__list">
              <li><a href="https://github.com/aironguimass" target="_blank" rel="noreferrer">Github ↗</a></li>
              <li><a href="https://www.linkedin.com/in/aironguimas/" target="_blank" rel="noreferrer">Linkedin ↗</a></li>
              <li><a href="#" target="_blank" rel="noreferrer">Instagram ↗</a></li>
              <li><a href="#" target="_blank" rel="noreferrer">Whatsapp ↗</a></li>
            </ul>
          </div>

          <div className="guimas-contact__col guimas-contact__col--right">
            <p className="guimas-contact__credits">Design e desenvolvimento<br />por <span className="guimas-contact__name">Airon Guimarães</span></p>
            <p className="guimas-contact__year">© 2026</p>
          </div>
        </div>
      </div>
    </section>
  );
}
