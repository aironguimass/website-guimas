import { useCallback, useEffect, useState } from 'react';
import { LoadingScreen } from './components/LoadingScreen/LoadingScreen';
import { Header } from './components/Header/Header';
import { SocialLinks } from './components/SocialLinks/SocialLinks';
import CustomCursor from './components/CustomCursor/CustomCursor';
import { PhoneScene } from './scene/PhoneScene';
import { Hero } from './sections/Hero';
import { About } from './sections/About';
import { Lanterna } from './sections/Lanterna';
import { Stack } from './sections/Stack';
import { ContactFooter } from './sections/ContactFooter';
import './sections/sections.css';
import { GreenGlow } from './components/GreenGlow/GreenGlow';


export default function App() {
  const [ready, setReady] = useState(false);
  const onDone = useCallback(() => setReady(true), []);

  useEffect(() => {
    document.documentElement.classList.toggle('is-loading', !ready);
    return () => {
      document.documentElement.classList.remove('is-loading');
    };
  }, [ready]);

  return (
    <>
      <GreenGlow position="top-left" />
      <GreenGlow position="right-middle" />
      <CustomCursor />
      <LoadingScreen onReveal={onDone} />
      <Header />
      <SocialLinks />
      <PhoneScene mode="gravity" />
      <main>
        <Hero />
        <About />
        <Lanterna />
        <Stack />
        <ContactFooter />
      </main>
    </>
  );
}
