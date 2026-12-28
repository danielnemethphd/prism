/** The drawings stay square, and the theme and quest colours stay readable from the doorway. */
import { checkThemeContrast } from '@/lib/themes/contrast';
import { getBuiltinTheme } from '@/lib/themes/appThemes';
import { contrastRatioHex } from '@/lib/utils/color';
import { hasThemedHome } from '@/custom/themes/homeScreens';
import { DIFFICULTY_TEXT } from '../look';
import { SPRITE_LAYERS, SPRITE_H, SPRITE_W, spriteRuns } from '../spriteArt';
import { CLASSES, HAIR_STYLES } from '../state';
import { QUEST_LOG_THEME_ID } from '../theme';

it('is a theme Settings can offer, and the only kind that replaces the home screen', () => {
  expect(getBuiltinTheme(QUEST_LOG_THEME_ID)?.name).toBe('Quest Log');
  expect(hasThemedHome(QUEST_LOG_THEME_ID)).toBe(true);
  for (const other of ['prism', 'paper', 'toString']) expect(hasThemedHome(other)).toBe(false);
});

it('has no unreadable text pairs', () => {
  const { errors, warnings } = checkThemeContrast(getBuiltinTheme(QUEST_LOG_THEME_ID)!);
  expect(errors).toEqual([]);
  expect(warnings.filter((w) => w.kind === 'text')).toEqual([]);
});

it('keeps every quest colour readable on the list', () => {
  for (const cls of Object.values(DIFFICULTY_TEXT)) {
    const hex = /#[0-9a-f]{6}/.exec(cls)![0];
    expect(contrastRatioHex(hex, '#17110c')).toBeGreaterThan(4.5);
  }
});

it('draws every layer on the same grid', () => {
  for (const layer of SPRITE_LAYERS) {
    expect(layer.length).toBeLessThanOrEqual(SPRITE_H);
    for (const row of layer) expect([0, SPRITE_W]).toContain(row.length);
  }
});

it('gives each class its own figure', () => {
  const drawn = CLASSES.flatMap((cls) => HAIR_STYLES.map((hairStyle) => JSON.stringify(spriteRuns({ class: cls, level: 1, skin: 'tan', hair: 'black', hairStyle }))));
  expect(new Set(drawn).size).toBeGreaterThanOrEqual(CLASSES.length);
  for (const d of drawn) expect(JSON.parse(d).length).toBeGreaterThan(50);
});
