/** The quest log's class names, in one place so the window reads as one piece. */
import type { CharacterClass, Difficulty } from './state';

export const DIFFICULTY_TEXT: Record<Difficulty, string> = {
  trivial: 'text-[#b3aca2]',
  easy: 'text-[#55e055]',
  normal: 'text-[#ffe01f]',
  hard: 'text-[#ff9a4a]',
  deadly: 'text-[#ff6b61]',
};

/** The same five, as a filled mark that reads on parchment or leather. */
export const DIFFICULTY_FILL: Record<Difficulty, string> = {
  trivial: 'bg-[#b3aca2]',
  easy: 'bg-[#55e055]',
  normal: 'bg-[#ffe01f]',
  hard: 'bg-[#ff9a4a]',
  deadly: 'bg-[#ff6b61]',
};

export const CLASS_TEXT: Record<CharacterClass, string> = {
  warrior: 'text-[#d9b58c]', paladin: 'text-[#f9a3cb]', hunter: 'text-[#b5dd7c]', rogue: 'text-[#fff27a]', priest: 'text-white',
  shaman: 'text-[#6fb4ff]', mage: 'text-[#7fd6f5]', warlock: 'text-[#b9a8ec]', druid: 'text-[#ffa14d]',
};

export const capitalize = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

export const FRAME = 'border-2 border-[#8a6d3b] shadow-[inset_0_0_0_2px_#1a130d,0_4px_18px_rgb(0_0_0/0.55)]';
export const LEATHER = 'bg-[#211a14] bg-[radial-gradient(ellipse_at_top,#352a20,#1a140f)] text-[#eee3cd]';
export const PARCHMENT = 'bg-[#d9bf86] bg-[radial-gradient(ellipse_at_center,#e9d6a6_30%,#d2b578_75%,#a98548)] text-[#33200f]';
export const HEADER_BAR = 'border border-[#6d4a28] bg-[linear-gradient(#5b3a20,#3c2614)] text-[#f0dfbd]';
/** A brown stone button; at least 44px tall for a finger. */
export const STONE_BUTTON = 'min-h-[44px] rounded-sm border border-[#8a6d3b] bg-[linear-gradient(#4a382a,#2b2018)] px-4 text-[#f0dfbd] hover:text-[#ffe01f] aria-pressed:bg-[linear-gradient(#8f1d16,#5c100c)] aria-pressed:text-[#ffe01f]';
