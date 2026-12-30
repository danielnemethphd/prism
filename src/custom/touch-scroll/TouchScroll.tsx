'use client';

import { useEffect } from 'react';
import { installDragScroll } from './dragScroll';

/** Drag anywhere to scroll, on every page. Mounted once, in the root layout. */
export function TouchScroll() {
  useEffect(() => installDragScroll(), []);
  return null;
}
