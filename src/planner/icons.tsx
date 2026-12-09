// The planner's few icons, drawn to one 16px grid with a 1.5px stroke.
import type { Aspect8 } from '../lib/terrain-math';

const base = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export const IconCheck = () => <svg {...base} className="ic"><path d="M3.5 8.5l3 3 6-7" /></svg>;
export const IconDash = () => <svg {...base} className="ic"><path d="M4 8h8" /></svg>;
export const IconChevron = () => <svg {...base} className="ic ic-chev"><path d="M6 4l4 4-4 4" /></svg>;
export const IconBack = () => <svg {...base} className="ic"><path d="M10 3.5L5.5 8l4.5 4.5" /></svg>;
export const IconDownload = () => <svg {...base} className="ic"><path d="M8 2.5v8M4.5 7.5L8 11l3.5-3.5M3 13.5h10" /></svg>;
export const IconUpload = () => <svg {...base} className="ic"><path d="M8 11V3M4.5 6L8 2.5 11.5 6M3 13.5h10" /></svg>;

const DEG: Record<Aspect8, number> = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
/** An arrow pointing the way the slope faces (downhill), north up. */
export const IconFace = ({ aspect }: { aspect: Aspect8 }) => (
  <svg {...base} className="ic ic-face"><g transform={`rotate(${DEG[aspect]} 8 8)`}><path d="M8 13V3.5M4.75 6.75L8 3.5l3.25 3.25" /></g></svg>
);
