import * as React from 'react';
import { spriteRuns, SPRITE_H, SPRITE_W } from './spriteArt';
import type { Character } from './state';

/** Someone's character. `face` crops to the head, for a section header or a small mark. */
export const Sprite = React.memo(function Sprite({ character, face = false, className }: {
  character: Character;
  face?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox={face ? '3 2 14 12' : `0 0 ${SPRITE_W} ${SPRITE_H}`}
      shapeRendering="crispEdges"
      className={className}
      aria-hidden
      data-sprite={character.class}
    >
      {spriteRuns(character).map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
});
