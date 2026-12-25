import { PhrasePhysics } from '../components/PhrasePhysics/PhrasePhysics';

export function Hero() {
  return (
    <section id="inicio" className="sec sec--hero" data-phone="center">
      <PhrasePhysics />
      <div className="hero__zone" data-phone-zone aria-hidden="true" />
      <p className="hero__hint">Arrasta o telemóvel para rodar · passa o rato pelas frases</p>
    </section>
  );
}
