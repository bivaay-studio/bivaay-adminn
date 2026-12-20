import { PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { friendly } from '../lib/errors';

export type CropShape = 'circle' | 'rect';

/** Width / height of the product photo frame. Change this one number to change every product crop. */
export const PRODUCT_ASPECT = 4 / 3;

const MAX_ZOOM = 4;

interface Props {
  file: File;
  shape: CropShape;
  title: string;
  onCancel: () => void;
  /** Receives the cropped JPEG. Throw to show an error and stay open. */
  onConfirm: (cropped: File) => Promise<void>;
}

type Pt = { x: number; y: number };

/**
 * Crop dialog: drag to move, slider / buttons / wheel / pinch to zoom, live preview of the final result.
 * The image can never leave gaps inside the frame, so the saved picture always fills the shop's circle or rectangle.
 */
export function ImageCropper({ file, shape, title, onCancel, onConfirm }: Props) {
  const circle = shape === 'circle';
  const aspect = circle ? 1 : PRODUCT_ASPECT;

  const [frameW] = useState(() => Math.round(Math.min(circle ? 280 : 360, window.innerWidth - 64)));
  const frameH = Math.round(frameW / aspect);

  const [url, setUrl] = useState('');
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState<Pt>({ x: 0, y: 0 });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Pt>());
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  // Lock page scroll behind the dialog.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const base = size ? Math.max(frameW / size.w, frameH / size.h) : 1;
  const scale = base * zoom;

  const clampPos = (p: Pt, s: number): Pt => {
    if (!size) return p;
    const mx = Math.max(0, (size.w * s - frameW) / 2);
    const my = Math.max(0, (size.h * s - frameH) / 2);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  };

  const applyZoom = (next: number) => {
    const z = Math.min(MAX_ZOOM, Math.max(1, next));
    // Zoom around the middle of the frame.
    const ratio = z / zoom;
    setZoom(z);
    setPos((p) => clampPos({ x: p.x * ratio, y: p.y * ratio }, base * z));
  };

  // Mouse wheel zoom (needs a non-passive listener to stop the page from scrolling).
  const wheelRef = useRef(applyZoom);
  wheelRef.current = applyZoom;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      wheelRef.current(zoomRef.current * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [size]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchStart.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom };
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const now = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, now);
    if (pointers.current.size >= 2 && pinchStart.current) {
      const [a, b] = [...pointers.current.values()];
      applyZoom(pinchStart.current.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / pinchStart.current.dist));
    } else {
      setPos((p) => clampPos({ x: p.x + now.x - prev.x, y: p.y + now.y - prev.y }, scale));
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    pinchStart.current = null;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = 12;
    const d: Record<string, Pt> = { ArrowLeft: { x: step, y: 0 }, ArrowRight: { x: -step, y: 0 }, ArrowUp: { x: 0, y: step }, ArrowDown: { x: 0, y: -step } };
    if (d[e.key]) {
      e.preventDefault();
      setPos((p) => clampPos({ x: p.x + d[e.key].x, y: p.y + d[e.key].y }, scale));
    } else if (e.key === '+' || e.key === '=') applyZoom(zoom * 1.1);
    else if (e.key === '-') applyZoom(zoom / 1.1);
  };

  const confirm = async () => {
    const img = imgRef.current;
    if (!img || !size || busy) return;
    setBusy(true);
    setError('');
    try {
      const outW = circle ? 800 : 1200;
      const outH = Math.round(outW / aspect);
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Your browser could not crop this image.');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, outW, outH);
      ctx.imageSmoothingQuality = 'high';
      const sw = frameW / scale;
      const sh = frameH / scale;
      const sx = Math.min(size.w - sw, Math.max(0, (size.w * scale / 2 - frameW / 2 - pos.x) / scale));
      const sy = Math.min(size.h - sh, Math.max(0, (size.h * scale / 2 - frameH / 2 - pos.y) / scale));
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Could not crop this image. Try another photo.');
      await onConfirm(new File([blob], 'cropped.jpg', { type: 'image/jpeg' }));
    } catch (err) {
      setError(friendly(err));
      setBusy(false);
    }
  };

  const imgStyle = (w: number) => {
    const k = w / frameW;
    const dw = (size?.w ?? 0) * scale * k;
    const dh = (size?.h ?? 0) * scale * k;
    return { width: dw, height: dh, left: w / 2 + pos.x * k - dw / 2, top: (w / aspect) / 2 + pos.y * k - dh / 2 };
  };

  const preview = (w: number, round: boolean) => (
    <div
      className={`relative shrink-0 overflow-hidden border border-outline bg-surface-container ${round ? 'rounded-full' : 'rounded-md'}`}
      style={{ width: w, height: w / aspect }}
    >
      {size && <img src={url} alt="" draggable={false} className="pointer-events-none absolute max-w-none select-none" style={imgStyle(w)} />}
    </div>
  );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/60 p-4">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-outline bg-surface p-5">
        <div>
          <h2 className="font-headline text-title-lg text-primary">{title}</h2>
          <p className="font-body text-body-sm text-on-surface-muted">Drag the photo to move it. Use the slider, buttons or pinch to zoom.</p>
        </div>

        <div className="flex justify-center">
          <div
            ref={frameRef}
            tabIndex={0}
            role="img"
            aria-label="Crop area. Use arrow keys to move and plus or minus to zoom."
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="relative cursor-grab touch-none select-none overflow-hidden bg-charcoal active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            style={{ width: frameW, height: frameH }}
          >
            {url && (
              <img
                ref={imgRef}
                src={url}
                alt=""
                draggable={false}
                onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                onError={() => setError('This image could not be opened. Please choose a JPG, PNG or WebP photo.')}
                className="pointer-events-none absolute max-w-none"
                style={size ? imgStyle(frameW) : { opacity: 0 }}
              />
            )}
            {circle && <div className="pointer-events-none absolute inset-0 rounded-full" style={{ boxShadow: '0 0 0 9999px rgba(0,0,0,0.55), inset 0 0 0 2px #fff' }} />}
            {!circle && <div className="pointer-events-none absolute inset-0 border-2 border-white/90" />}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button type="button" aria-label="Zoom out" disabled={!size || zoom <= 1} onClick={() => applyZoom(zoom / 1.15)} className="h-9 w-9 shrink-0 cursor-pointer rounded-full border border-outline text-title-md disabled:opacity-40">−</button>
          <input type="range" aria-label="Zoom" min={1} max={MAX_ZOOM} step={0.01} value={zoom} disabled={!size} onChange={(e) => applyZoom(Number(e.target.value))} className="min-w-0 flex-1 accent-primary" />
          <button type="button" aria-label="Zoom in" disabled={!size || zoom >= MAX_ZOOM} onClick={() => applyZoom(zoom * 1.15)} className="h-9 w-9 shrink-0 cursor-pointer rounded-full border border-outline text-title-md disabled:opacity-40">+</button>
          <button type="button" disabled={!size} onClick={() => { setZoom(1); setPos({ x: 0, y: 0 }); }} className="shrink-0 cursor-pointer font-label text-label-sm text-primary underline disabled:opacity-40">Reset</button>
        </div>

        <div className="flex items-center gap-4 rounded-md border border-outline bg-surface-container-low p-3">
          {preview(circle ? 72 : 120, circle)}
          <div className="min-w-0">
            <p className="font-label text-label-lg">Preview</p>
            <p className="font-body text-body-sm text-on-surface-muted">This is exactly how it will look in the shop, with no empty space.</p>
          </div>
        </div>

        {error && <p role="alert" className="rounded-md border-2 border-red-600 bg-red-50 px-3 py-2 font-body text-body-sm font-semibold text-red-700">{error}</p>}

        <div className="flex justify-end gap-3">
          <button type="button" disabled={busy} onClick={onCancel} className="cursor-pointer rounded-full border border-outline px-5 py-2 font-label text-label-lg disabled:opacity-50">Cancel</button>
          <button type="button" disabled={!size || busy} onClick={confirm} className="cursor-pointer rounded-full bg-primary px-5 py-2 font-label text-label-lg text-on-primary disabled:opacity-50">
            {busy ? 'Saving...' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
