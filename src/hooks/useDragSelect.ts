import { useCallback, useRef, useState } from 'react';

type Box = { left: number; top: number; width: number; height: number };

/**
 * Mouse drag-to-select over items marked with `data-select-id`. Dragging more than a few pixels draws a box
 * and reports every item it touches; a plain click still works as a click. A drag can start anywhere in the
 * page's main area from the element marked `data-drag-zone-top` down, including the margins and the empty
 * space around and below the items, since that's where people naturally start a selection box. Touch and pen are left alone so
 * scrolling on phones and tablets is unaffected. The page scrolls when the pointer nears the top or bottom.
 */
export function useDragSelect({ onStart, onChange }: { onStart: () => void; onChange: (ids: string[]) => void }) {
  const [box, setBox] = useState<Box | null>(null);
  const cb = useRef({ onStart, onChange });
  cb.current = { onStart, onChange };

  const cleanup = useRef<(() => void) | undefined>(undefined);
  // A callback ref, so it attaches whenever the list appears (it isn't there while songs are loading).
  const ref = useCallback((el: HTMLDivElement | null) => {
    cleanup.current?.();
    cleanup.current = el ? attach(el) : undefined;
  }, []);

  return { ref, box };

  function attach(el: HTMLDivElement) {
    let start: { x: number; y: number } | null = null; // page coordinates
    let anchorTop = 0; // the list's page top when the drag began, so the box follows it if things above it grow
    let pointer = { x: 0, y: 0 }; // viewport coordinates
    let active = false;
    let frame = 0;
    let lastIds = '';

    const update = () => {
      if (!start) return;
      // Ticking the first song shows the bulk-action bar above the list and pushes it down; move the start with it.
      const listTop = el.getBoundingClientRect().top + scrollY;
      start = { x: start.x, y: start.y + (listTop - anchorTop) };
      anchorTop = listTop;
      const px = pointer.x + scrollX;
      const py = pointer.y + scrollY;
      const x1 = Math.min(start.x, px), x2 = Math.max(start.x, px);
      const y1 = Math.min(start.y, py), y2 = Math.max(start.y, py);
      setBox({ left: x1 - scrollX, top: y1 - scrollY, width: x2 - x1, height: y2 - y1 });
      const ids: string[] = [];
      for (const item of el.querySelectorAll<HTMLElement>('[data-select-id]')) {
        const r = item.getBoundingClientRect();
        const l = r.left + scrollX, t = r.top + scrollY;
        if (l < x2 && l + r.width > x1 && t < y2 && t + r.height > y1) ids.push(item.dataset.selectId!);
      }
      const key = ids.join('|');
      if (key !== lastIds) {
        lastIds = key;
        cb.current.onChange(ids);
      }
    };

    const tick = () => {
      if (!active) return;
      const edge = 56;
      const step = pointer.y < edge ? -(edge - pointer.y) / 3 : pointer.y > innerHeight - edge ? (pointer.y - (innerHeight - edge)) / 3 : 0;
      if (step) scrollBy(0, step);
      update(); // every frame, so the box keeps up with scrolling and with the list moving
      frame = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (!start) return;
      pointer = { x: e.clientX, y: e.clientY };
      if (!active && Math.hypot(pointer.x + scrollX - start.x, pointer.y + scrollY - start.y) > 6) {
        active = true;
        lastIds = '';
        cb.current.onStart();
        frame = requestAnimationFrame(tick);
      }
      if (active) update();
    };

    const end = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      cancelAnimationFrame(frame);
      if (active) {
        // Swallow the click that follows the drag so a tile under the pointer doesn't open.
        const block = (ev: MouseEvent) => {
          ev.preventDefault();
          ev.stopPropagation();
        };
        window.addEventListener('click', block, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', block, { capture: true }), 0);
      }
      start = null;
      active = false;
      setBox(null);
    };

    // Only in the main area (not the sidebar or a dialog), from the zone's top edge down.
    const inZone = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t?.closest('#main') || t.closest('dialog, [data-no-drag]')) return false;
      const top = document.querySelector('[data-drag-zone-top]') ?? el;
      return e.clientY >= top.getBoundingClientRect().top;
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (blocked(e.target) || !inZone(e)) return;
      start = { x: e.clientX + scrollX, y: e.clientY + scrollY };
      anchorTop = el.getBoundingClientRect().top + scrollY;
      pointer = { x: e.clientX, y: e.clientY };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    };
    // Controls keep their own clicks, except the tick boxes (data-drag-handle): pressing one and dragging
    // across others is the most natural way to start, as in Gmail or Google Photos. A plain click still ticks it.
    const blocked = (t: EventTarget | null) => {
      const c = (t as Element | null)?.closest('button, input, select, textarea, label');
      return !!c && !c.hasAttribute('data-drag-handle');
    };
    // Links and images would otherwise start a native drag, and text would get highlighted.
    const noDrag = (e: Event) => e.preventDefault();
    const noTextSelect = (e: MouseEvent) => {
      if (e.button === 0 && !blocked(e.target) && inZone(e)) e.preventDefault();
    };

    document.addEventListener('pointerdown', onDown);
    el.addEventListener('dragstart', noDrag);
    document.addEventListener('mousedown', noTextSelect);
    return () => {
      end();
      document.removeEventListener('pointerdown', onDown);
      el.removeEventListener('dragstart', noDrag);
      document.removeEventListener('mousedown', noTextSelect);
    };
  }
}
