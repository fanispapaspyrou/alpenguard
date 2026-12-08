// The motion layer: masked headline on load, staggered entrances per section, light smooth scrolling.
// Everything is skipped under prefers-reduced-motion, and content is visible if this never runs.
import { useEffect } from 'react';
import gsap from 'gsap';
import Lenis from 'lenis';

/** Read by heavy work (the demo map) so it never starts in the middle of a link jump. */
export const scrollState = { stepping: false };

export function useMotion() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const ease = 'expo.out';

    // Signature: the name rises from behind the bottom edge while the photograph settles.
    gsap.fromTo('.masked > span', { yPercent: 105 }, { yPercent: 0, duration: 1.2, ease, delay: 0.15 });
    gsap.fromTo(['.pm-sub', '.pm-bar'], { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.9, ease, delay: 0.9, stagger: 0.1, clearProps: 'transform,opacity' });

    // Entrances: within each section, heading → text → pictures, 70 ms apart.
    // Parts of sections below the first screen start hidden, so the first thing a reader sees is the fade
    // (never a heading that shows, vanishes, then fades back). Sections already on screen are left alone.
    const PARTS = 'h2, .reveal, .demo-head p, .step, .limits-photo, .limits-text .lead, .faq-list';
    const sections = gsap.utils.toArray<HTMLElement>('main section:not(.pm):not(.waits)')
      .filter((s) => s.getBoundingClientRect().top > window.innerHeight);
    sections.forEach((s) => gsap.set(s.querySelectorAll(PARTS), { opacity: 0, y: 24 }));
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        gsap.to(e.target.querySelectorAll(PARTS), { opacity: 1, y: 0, duration: 0.8, ease, stagger: 0.07, clearProps: 'transform,opacity' });
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    sections.forEach((s) => io.observe(s));

    // Scrolling belongs to the reader: the wheel and trackpad are only lightly smoothed, momentum is kept,
    // touch and the keyboard stay native, and nothing ever pulls the page to a stop.
    const lenis = new Lenis({ lerp: 0.16, wheelMultiplier: 1, smoothWheel: true,
      prevent: (node) => !!node.closest('.riskmap.is-painted .maplibregl-map') }); // a visible map zooms instead
    let raf = 0;
    const loop = (t: number) => { lenis.raf(t); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);

    // In-page links glide to their chapter; the map waits until the jump lands.
    const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    let safety = 0;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a) return;
      const target = document.querySelector(a.getAttribute('href')!);
      if (!target) return;
      e.preventDefault();
      // Do what native hash navigation would: put the link in the URL and move focus to the target, so a
      // keyboard user (the skip link) continues from there. The page itself is moved by the glide below.
      const href = a.getAttribute('href')!;
      if (location.hash !== href) history.pushState(null, '', href);
      if (!(target as HTMLElement).matches('a, button, input, select, textarea, [tabindex]')) target.setAttribute('tabindex', '-1');
      (target as HTMLElement).focus({ preventScroll: true });
      lenis.resize(); // the sample tour grows the page as it loads; a stale limit would stop the jump short
      scrollState.stepping = true;
      const land = () => { scrollState.stepping = false; window.clearTimeout(safety); };
      const dist = Math.abs(target.getBoundingClientRect().top) / window.innerHeight;
      const duration = Math.min(1.2, 0.6 + dist * 0.08);
      // A pixel target, measured now: Lenis can resolve an element against a stale position after an earlier jump.
      const y = Math.min(lenis.limit, Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY)));
      lenis.scrollTo(y, { duration, easing: easeInOut, onComplete: land });
      window.clearTimeout(safety); safety = window.setTimeout(land, duration * 1000 + 400); // never leave the map waiting
    };
    document.addEventListener('click', onClick);
    return () => { io.disconnect(); cancelAnimationFrame(raf); window.clearTimeout(safety); lenis.destroy(); document.removeEventListener('click', onClick); };
  }, []);
}
