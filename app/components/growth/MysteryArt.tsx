/**
 * THE SLOT FOR THE SHOW (swap this file per store for a custom gimmick, e.g.
 * a stadium launch on Spin — gimmick-1227). Contract: props `state`
 * ('closed' before the draw, 'opening' while the server draws, at least
 * MIN_OPENING_MS, 'open' with the result) and `percent` (the prize, 0 = none,
 * known only when state is 'open'). Keep a fixed-size frame (no layout shift),
 * load nothing before the popup opens, and stop motion for reduced-motion.
 *
 * The box picture of the popup. Real art (Blender, 3D team) is set in
 * ~/lib/growth-store `art`: WebP 640 / 960 wide (≤120 KB each) and an
 * optional 2–3 s opening clip (WebM / MP4). Until then a drawn placeholder.
 * Fixed 4:3 frame → no layout shift; images load only when the popup opens.
 */
import {useEffect, useRef} from 'react';
import {GROWTH_STORE} from '~/lib/growth-store';

export type ArtState = 'closed' | 'opening' | 'open';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function MysteryArt({state}: {state: ArtState; percent?: number | null}) {
  const art = GROWTH_STORE.art;
  const still = state === 'open' ? art.open : art.closed;
  const showClip =
    state === 'opening' && (art.motionWebm || art.motionMp4) && !prefersReducedMotion();
  const frame = useRef<HTMLDivElement>(null);
  // Fetch the opened picture while the box shakes, so the reveal is instant.
  useEffect(() => {
    if (state !== 'opening' || !art.open) return;
    const img = new Image();
    img.srcset = `${art.open.w640} 640w, ${art.open.w960} 960w`;
    img.sizes = '(min-width: 768px) 320px, 70vw';
    img.src = art.open.w640;
  }, [state, art.open]);
  // Shake while opening (Web Animations API: no stylesheet, CSP-safe).
  useEffect(() => {
    if (state !== 'opening' || showClip || prefersReducedMotion()) return;
    const el = frame.current?.firstElementChild as HTMLElement | null;
    const anim = el?.animate?.(
      [
        {transform: 'rotate(0deg)'},
        {transform: 'rotate(-5deg)'},
        {transform: 'rotate(5deg)'},
        {transform: 'rotate(0deg)'},
      ],
      {duration: 550, iterations: Infinity, easing: 'ease-in-out'},
    );
    return () => anim?.cancel();
  }, [state, showClip]);
  return (
    <div ref={frame} className="relative mx-auto my-3 aspect-[4/3] w-full max-w-[320px] overflow-hidden rounded-[10px] bg-silver-50">
      {showClip ? (
        <video
          className="h-full w-full object-contain"
          autoPlay
          muted
          playsInline
          poster={art.poster ?? art.closed?.w640 ?? undefined}
          preload="auto"
          aria-hidden="true"
        >
          {art.motionWebm && <source src={art.motionWebm} type="video/webm" />}
          {art.motionMp4 && <source src={art.motionMp4} type="video/mp4" />}
        </video>
      ) : still ? (
        <img
          src={still.w640}
          srcSet={`${still.w640} 640w, ${still.w960} 960w`}
          sizes="(min-width: 768px) 320px, 70vw"
          width={640}
          height={480}
          alt=""
          decoding="async"
          className="h-full w-full object-contain"
        />
      ) : (
        <PlaceholderBox state={state} />
      )}
    </div>
  );
}

/** Drawn stand-in (no network): a gift box in the store's accent colour. */
function PlaceholderBox({state}: {state: ArtState}) {
  const open = state === 'open';
  return (
    <svg
      viewBox="0 0 240 180"
      className="h-full w-full"
      role="img"
      aria-label={open ? 'Opened mystery box' : 'Closed mystery box'}
    >
      <ellipse cx="120" cy="164" rx="70" ry="8" className="fill-chrome-200/10" />
      <rect x="62" y="80" width="116" height="80" rx="6" className="fill-holo-500" />
      <rect x="112" y="80" width="16" height="80" className="fill-holo-200" />
      <g
        style={{
          transformOrigin: '60px 80px',
          transform: open ? 'rotate(-28deg) translate(-6px,-10px)' : 'none',
          transition: 'transform 500ms ease-out',
        }}
      >
        <rect x="54" y="60" width="132" height="24" rx="5" className="fill-holo-600" />
        <rect x="112" y="60" width="16" height="24" className="fill-holo-200" />
        <path d="M120 60 C100 36 84 44 92 56 C96 61 108 60 120 60 C132 60 144 61 148 56 C156 44 140 36 120 60Z" className="fill-holo-200" />
      </g>
      {open && (
        <g className="fill-holo-300">
          <circle cx="90" cy="50" r="4" />
          <circle cx="150" cy="40" r="3" />
          <circle cx="170" cy="62" r="4" />
          <circle cx="72" cy="66" r="3" />
          <path d="M120 22 l4 9 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" />
        </g>
      )}
      <text x="120" y="130" textAnchor="middle" className="fill-white" style={{font: '700 30px Inter, sans-serif'}}>
        {open ? '!' : '?'}
      </text>
    </svg>
  );
}
