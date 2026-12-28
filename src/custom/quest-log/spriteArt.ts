/**
 * The party's pixel art, drawn for Prism: a 20 by 24 grid of letters, one
 * letter a pixel. A figure is the same body for everyone with their class's
 * gear laid over it, so a new class is one more overlay.
 *
 * In an overlay a space leaves the pixel under it and `.` clears it.
 */
import type { Character, CharacterClass } from './state';

const BODY = [
  '....................',
  '....................',
  '....................',
  '......oooooooo......',
  '.....ohhhhhhhho.....',
  '....ohhhhhhhhhho....',
  '....ohhhhhhhhhho....',
  '....ohhsshhsshho....',
  '....ohssssssssho....',
  '....ossessssesso....',
  '....ossessssesso....',
  '....oSssssssssSo....',
  '.....oSssmmssSo.....',
  '......oSSSSSSo......',
  '.....ooaaaaaaoo.....',
  '....oaaaaaaaaaao....',
  '...oaaoaaaaaaoaao...',
  '...oaaoaaaaaaoaao...',
  '...ossoAAttAAosso...',
  '....oooaaaaaaooo....',
  '.....ollllllllo.....',
  '.....ollloolllo.....',
  '.....obbbooobbbo....',
  '.....oooo..oooo.....',
];

const HAIR: Record<Character['hairStyle'], string[]> = {
  short: [],
  long: ['', '', '', '', '', '', '', '', '', '   oh          ho   ', '   oh          ho   ', '   oh          ho   ', '   ohh        hho   ', '    ohh      hho    ', '     oh      ho     '],
  bald: ['', '', '', '', '      ssssssss      ', '     ssssssssss     ', '     ssssssssss     ', '     ssssssssss     ', '     ssssssssss     '],
};

const GEAR: Record<CharacterClass, string[]> = {
  warrior: [
    '         rr         ', '        rrrr        ', '        orro        ', '      oowwwwoo      ', '     owwwwwwwwo     ',
    '    owwwwwwwwwwo    ', '    owwwwwwwwwwo    ', '    oWWWWWWWWWWo    ', '    oWo      oWo  o ', '    oWo      oWo owo',
    '    oo        oo owo', '                 owo', '                 owo', '                 owo', '   oowo      owooowo',
    '  owwwo      owwwowo', '   ooo        ooottt', '                 oko', '                 oko',
  ],
  paladin: [
    '', '', '     tt      tt     ', '     ottttttttto    ', '    otttttttttto    ', '    otTTTTTTTTto    ', '', '', '', '',
    '                oooo', '               owwww', '               owwww', '               oWWWW', '   ootttttttttoooko ',
    ' ooooo   tt      ko ', 'owtwo    tt      ko ', 'ottto  tttttt    ko ', 'owtwo    tt      ko ', 'owtwo    tt      ko ', ' owo             ko ', '  o              ko ',
  ],
  hunter: [
    '', '', '       oooooo       ', '     oogggggoo      ', '    oggggggggggo    ', '   oggggggggggggo   ', '   oggGGGGGGGGggo   ', '   ogGo      oGgo   ',
    '   ogo        ogo ok', '   ogo        ogo ko', '   ogo        ogokow', '    oo        ookk w', '                 k w', '                 k w', '     oggggggggo  k w',
    '     kk          k w', '      kk         kkw', '       kk         kw', '                  ok',
  ],
  rogue: [
    '', '', '       oooooo       ', '     ooddddddoo     ', '    oddddddddddo    ', '   oddddddddddddo   ', '   oddDDDDDDDDddo   ', '   odDo      oDdo   ',
    '   odo        odo   ', '', '', '    orrrrrrrrrro    ', '     orrrrrrrro     ', '      orrrrrro      ', ' w                w ', ' w                w ', ' w                w ', 'ttt              ttt', ' k                k ',
  ],
  priest: [
    '       tttttt       ', '      t      t      ', '       tttttt       ', '                    ', '', '    owwwwwwwwwwo    ', '     ooo tt ooo     ', '', '                 tt ', '                t  t',
    '                 tt ', '                 k  ', '                 k  ', '                 k  ', '        otto     k  ', '         tt      k  ', '       tttttt    k  ', '         tt      k  ', '         tt      k  ', '         tt      k  ', '     aaaattaaaa  k  ', '     aaaattaaaa  k  ', '    oAAAAAAAAAAo k  ',
  ],
  shaman: [
    '   wo          ow   ', '   wwo        oww   ', '    wwo      oww    ', '    owoooooooowo    ', '', '', '    orrrrttrrrro    ', '', '', '',
    '                 ooo', '                owww', '                owWw', '                 oko', '   ookkkkkkkkkkoo k ', '  okkko      okkkok ', '   ooo   cc   ooo k ', '        cttc      k ', '         cc       k ', '                  k ', '                  k ',
  ],
  mage: [
    '          ooo       ', '        ooaaao      ', '       oaaaaoo      ', '      oaaaaaao      ', '     oaaattaaao     ', '   ooottttttttooo   ', '  oaaaaaaaaaaaaaao  ', '   oooooooooooooo   ', '                 cc ', '                cwwc',
    '                cwwc', '                 cc ', '                 k  ', '                 k  ', '                 k  ', '                 k  ', '                 k  ', '                 k  ', '                 k  ', '                 k  ', '     aaaaaaaaaa  k  ', '     aaaaaaaaaa  k  ', '    oAAAAAAAAAAo k  ',
  ],
  warlock: [
    '   w            w   ', '   ww          ww   ', '    wwoooooooowwo   ', '     oaaaaaaaao     ', '    oaaaaaaaaaao    ', '   oaaaaaaaaaaaao   ', '   oaaAAAAAAAAaao   ', '   oaAo      oAao   ', '   oao        oaofff', '   oaofo    ofoaofFf',
    '                 fFf', '                 off', '                 k  ', '                 k  ', '                 k  ', '         ff      k  ', '        ffff     k  ', '         ff      k  ', '                 k  ', '                 k  ', '     aaaaaaaaaa  k  ', '     aaaaaaaaaa  k  ', '    oAAAAAAAAAAo k  ',
  ],
  druid: [
    '  k  k        k  k  ', '  kk k        k kk  ', '   kkk        kkk   ', '    kkoooooooookk   ', '', '', '     ogggggggggo    ', '', '                 gg ', '                gGgg',
    '                 kg ', '                  k ', '                 k  ', '                 k  ', '    oggggggggggo k  ', '   oggGgggggGgggok  ', '                 k  ', '                 k  ', '                 k  ', '                 k  ', '                 k  ', '                 k  ',
  ],
};

const SKIN: Record<Character['skin'], [string, string]> = {
  fair: ['#f7d9c0', '#dcae90'], light: ['#eebf95', '#cd9468'], tan: ['#d59c68', '#b17843'], brown: ['#a76b3f', '#845029'],
  deep: ['#6f4327', '#533019'], green: ['#7fa650', '#5f8237'], blue: ['#8a9fd6', '#687cb2'],
};
const HAIR_COLOR: Record<Character['hair'], string> = {
  black: '#2d2a33', brown: '#5b3a21', auburn: '#8a4120', blond: '#e2b94d', grey: '#8d8f97', white: '#eef0f4', red: '#c8451f', teal: '#2a9d94',
};

/** Outfit colour, its shade, and trousers. */
const OUTFIT: Record<CharacterClass, [string, string, string]> = {
  warrior: ['#8a3b2b', '#66291d', '#4c4a52'], paladin: ['#b9bec9', '#8d93a1', '#6f7482'], hunter: ['#7a5a33', '#5a4124', '#4f5b32'],
  rogue: ['#4a4254', '#352f3d', '#2f2a36'], priest: ['#f3eee0', '#d3c9ae', '#f3eee0'], shaman: ['#2d63a8', '#1f477b', '#5a4124'],
  mage: ['#3f6fd0', '#2c50a0', '#3f6fd0'], warlock: ['#6b3f96', '#4c2a6e', '#6b3f96'], druid: ['#8a5a2b', '#66401c', '#5f7a34'],
};

const FIXED: Record<string, string> = {
  o: '#1c1410', e: '#1c1410', m: '#9c4a3c', t: '#f3c33f', T: '#c2922a', b: '#4a3020', w: '#dfe4ec', W: '#a3abb9', k: '#8b5e34',
  r: '#c4352b', g: '#5f8f3a', G: '#446a28', d: '#3a3444', D: '#29242f', c: '#6fd6ff', f: '#7ee04a', F: '#d8ffb0',
};

export const SPRITE_W = 20;
export const SPRITE_H = 24;

export type PixelRun = { x: number; y: number; w: number; fill: string };

function overlay(base: string[], top: string[]): string[] {
  return base.map((row, y) => [...row].map((c, x) => { const over = top[y]?.[x]; return over === undefined || over === ' ' ? c : over; }).join(''));
}

/** The figure as horizontal runs of one colour, which is far fewer shapes than pixels. */
export function spriteRuns(character: Character): PixelRun[] {
  const [skin, skinShade] = SKIN[character.skin];
  const [outfit, outfitShade, legs] = OUTFIT[character.class];
  const colors: Record<string, string> = {
    ...FIXED, s: skin, S: skinShade, h: HAIR_COLOR[character.hair], a: outfit, A: outfitShade, l: legs,
  };
  const grid = overlay(overlay(BODY, HAIR[character.hairStyle]), GEAR[character.class]);
  const runs: PixelRun[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < SPRITE_W) {
      const c = row[x]!;
      let end = x + 1;
      while (end < SPRITE_W && row[end] === c) end += 1;
      const fill = colors[c];
      if (fill) runs.push({ x, y, w: end - x, fill });
      x = end;
    }
  });
  return runs;
}

/** Every row of every layer, for the test that keeps the grid square. */
export const SPRITE_LAYERS: string[][] = [BODY, ...Object.values(HAIR), ...Object.values(GEAR)];
