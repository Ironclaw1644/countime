'use client';

import { useEffect, useState } from 'react';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/** Letters roll, then settle into the name. Screen readers and reduced motion get the name straight away. */
export function NameReveal({ name }: { name: string }) {
  const [shown, setShown] = useState(name);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = performance.now();
    const total = 1100;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      const done = ((now - start) / total) * name.length;
      if (now - last > 45 || done >= name.length) {
        last = now;
        setShown([...name].map((ch, i) => {
          if (i < done || !/\p{L}/u.test(ch)) return ch;
          const r = LETTERS[Math.floor(Math.random() * 26)];
          return ch === ch.toUpperCase() ? r.toUpperCase() : r;
        }).join(''));
      }
      if (done < name.length) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [name]);
  return (
    <>
      <span className="sr-only">{name}</span>
      <span aria-hidden className="relative block">
        <span className="invisible">{name}</span>
        <span className="absolute inset-0">{shown}</span>
      </span>
    </>
  );
}
