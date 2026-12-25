/*
 * Loader "speeder"
 * From Uiverse.io by anand_4957 - https://uiverse.io/anand_4957/moody-ladybug-99
 * MIT License, Copyright (c) anand_4957 (Anand Kotadiya)
 *
 * Loader de texto
 * From Uiverse.io by Uncannypotato69 - https://uiverse.io/Uncannypotato69/dull-wolverine-48
 * MIT License, Copyright (c) Uncannypotato69
 */
import { useEffect, useState } from 'react';
import './LoadingScreen.css';

type Props = {
  /** Tempo mínimo que o ecrã fica visível (ms). */
  minDuration?: number;
  /** Chamado quando o ecrã começa a desaparecer. */
  onReveal?: () => void;
  /** Chamado quando o ecrã termina de desaparecer. */
  onDone?: () => void;
  text?: string;
};

type Phase = 'loading' | 'wiping' | 'welcome' | 'leaving' | 'gone';

const WIPE_SWAP = 310;
const WELCOME_HOLD = 1100;
const FADE = 650;

export function LoadingScreen({ minDuration = 3000, onReveal, onDone, text = 'A carregar...' }: Props) {
  const [phase, setPhase] = useState<Phase>('loading');

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase('wiping'), minDuration),
      setTimeout(() => setPhase('welcome'), minDuration + WIPE_SWAP),
      setTimeout(() => {
        setPhase('leaving');
        onReveal?.();
      }, minDuration + WIPE_SWAP + WELCOME_HOLD),
      setTimeout(() => {
        setPhase('gone');
        onDone?.();
      }, minDuration + WIPE_SWAP + WELCOME_HOLD + FADE),
    ];
    return () => timers.forEach(clearTimeout);
  }, [minDuration, onReveal, onDone]);

  if (phase === 'gone') return null;

  const ending = phase === 'wiping' || phase === 'welcome' || phase === 'leaving';
  const departing = phase === 'welcome' || phase === 'leaving';
  const label = departing ? 'Bem-vindo' : text;

  return (
    <div
      className={`ld-screen${ending ? ' ld-ending' : ''}${departing ? ' ld-departing' : ''}${phase === 'leaving' ? ' ld-hide' : ''}`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="ld-loader" aria-hidden="true">
        <span><span></span><span></span><span></span><span></span></span>
        <div className="ld-base">
          <span></span>
          <div className="ld-face"></div>
        </div>
      </div>
      <div className="ld-longfazers" aria-hidden="true">
        <span></span><span></span><span></span><span></span>
      </div>

      <div className="ld-text-wrapper">
        <p className="ld-text">{label}</p>
        <div className="ld-invertbox" aria-hidden="true"></div>
      </div>
    </div>
  );
}
