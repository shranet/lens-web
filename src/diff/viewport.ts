import { useEffect, useState } from 'react';

// Telefonda diff kompyuterdagidek keng sahifa: viewport kengligi diff eniga teng, brauzer uni ekranga siğdiradi va
// foydalanuvçi pinch-zoom qiladi (gorizontal aylantiriş yöq). Kompyuterda meta viewport ta'sir qilmaydi.

const NORMAL = 'width=device-width, initial-scale=1.0';

/** Keng viewport ni qöyadi (çiqişda qaytaradi). Natija — boşqaruv tugmalarining kattalaştiriş koeffitsiyenti. */
export function useWideViewport(width: number | null): number {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta || width === null) return;
    const update = () => {
      // screen.width iOS da aylantirilganda özgarmaydi — yönaliş böyiça tanlanadi.
      const { width: w, height: h } = window.screen;
      const landscape = window.matchMedia('(orientation: landscape)').matches;
      const device = landscape ? Math.max(w, h) : Math.min(w, h);
      const touch = window.matchMedia('(pointer: coarse)').matches;
      const wide = touch && device < width;
      meta.setAttribute('content', wide ? `width=${width}, minimum-scale=0.1, maximum-scale=10, user-scalable=yes` : NORMAL);
      setScale(wide ? width / device : 1);
    };
    update();
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('orientationchange', update);
      meta.setAttribute('content', NORMAL);
      setScale(1);
    };
  }, [width]);
  return scale;
}
