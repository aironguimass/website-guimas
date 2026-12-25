/*
From Uiverse.io by satyamchaudharydev - https://uiverse.io/satyamchaudharydev/quick-chicken-50
MIT License, Copyright (c) satyamchaudharydev (satyam)
*/
import './GreenGlow.css';

type Props = {
  position: 'top-left' | 'right-middle';
};

export function GreenGlow({ position }: Props) {
  return <div className={`green-glow green-glow--${position}`} aria-hidden="true" />;
}