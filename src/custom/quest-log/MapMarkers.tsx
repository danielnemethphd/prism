'use client';

import { useEffect, useRef, useState } from 'react';
import { MARKER_SIZE, placeMarkers, type Marker } from './markers';

/**
 * A "!" on the map for each quest to do and a "?" for each one done. It goes
 * first inside the box that scrolls, and stays still while the cards, which
 * are drawn over it, move.
 */
export function MapMarkers({ markers, onPick }: { markers: Marker[]; onPick: (marker: Marker) => void }) {
  const layer = useRef<HTMLUListElement>(null);
  const [places, setPlaces] = useState<ReturnType<typeof placeMarkers>>(new Map());
  const refs = markers.map((m) => m.ref).join(' ');

  useEffect(() => {
    const list = layer.current;
    const box = list?.parentElement;
    const map = box?.parentElement;
    if (!list || !box || !map) return;
    const place = () => {
      const from = list.getBoundingClientRect();
      const boxOf = (down: number) => (el: Element) => {
        const r = el.getBoundingClientRect();
        return { left: r.left - from.left, top: r.top - from.top + down, right: r.right - from.left, bottom: r.bottom - from.top + down };
      };
      const taken = [
        // Where the cards are when scrolled to the top, or a scrolled list would move the markers.
        ...[...box.querySelectorAll(':scope > :not([data-markers]) :is(li, h3), :scope > p')].map(boxOf(box.scrollTop)),
        ...[...map.querySelectorAll('[data-map] text')].map(boxOf(0)),
      ];
      // As much room below as above, where the padding is.
      const height = box.clientHeight - 2 * (from.top - box.getBoundingClientRect().top);
      setPlaces(placeMarkers(refs ? refs.split(' ') : [], from.width, height, taken));
    };
    const resized = new ResizeObserver(place);
    resized.observe(box);
    // A card came or went.
    const changed = new MutationObserver(place);
    changed.observe(box, { childList: true, subtree: true });
    return () => { resized.disconnect(); changed.disconnect(); };
  }, [refs]);

  return (
    <ul ref={layer} aria-label="Quests on the map" className="sticky top-4 h-0" data-markers>
      {markers.map((m) => {
        const at = places.get(m.ref);
        return at && (
          <li key={m.ref} className="absolute" style={at}>
            <button
              type="button"
              onClick={() => onPick(m)}
              aria-label={`${m.title}, ${m.done ? 'done' : 'to do'}`}
              className="flex items-center justify-center rounded-full"
              style={{ width: MARKER_SIZE, height: MARKER_SIZE }}
              data-marker={m.done ? 'done' : 'open'}
            >
              <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#c9a24a] bg-[#4a1f14] text-2xl font-black leading-none text-[#ffd21a] shadow-[0_2px_4px_rgb(0_0_0/0.5)]">
                {m.done ? '?' : '!'}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
