import { useRef, useState } from 'react';

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;
export const ZOOM_STEP = 0.25;

/** @example clampZoom(7) // 3 */
export const clampZoom = (zoom: number): number => Math.round(Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM) * 100) / 100;

const distance = (touches: React.TouchList): number =>
  Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);

/**
 * Zoom of the page, by buttons or two fingers. While the fingers move the page is only stretched (`preview`); it is
 * drawn again, sharp, when they are lifted.
 *
 * @example const { zoom, preview, pinch, setZoom } = useZoom();
 */
export function useZoom() {
  const [zoom, set] = useState(MIN_ZOOM);
  const [preview, setPreview] = useState(1);
  const start = useRef<number | null>(null);
  const setZoom = (next: number) => set(clampZoom(next));
  const onTouchStart = (event: React.TouchEvent) => {
    if (event.touches.length === 2) start.current = distance(event.touches) || null;
  };
  const onTouchMove = (event: React.TouchEvent) => {
    if (!start.current || event.touches.length !== 2) return;
    setPreview(clampZoom(zoom * (distance(event.touches) / start.current)) / zoom);
  };
  const onTouchEnd = () => {
    if (!start.current) return;
    start.current = null;
    setZoom(zoom * preview);
    setPreview(1);
  };
  return { zoom, preview, setZoom, pinch: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: onTouchEnd } };
}

export type ReadingMode = 'page' | 'scroll';

const KEY = 'emma.pdfMode';

/** One page at a time, or all of them one under the other; the choice is remembered on this phone. */
export function useReadingMode(
  storage: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage,
): [ReadingMode, (mode: ReadingMode) => void] {
  const [mode, setMode] = useState<ReadingMode>(() => (storage.getItem(KEY) === 'scroll' ? 'scroll' : 'page'));
  const choose = (next: ReadingMode) => {
    storage.setItem(KEY, next);
    setMode(next);
  };
  return [mode, choose];
}
