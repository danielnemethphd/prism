import { baseName, nextVersionName, versionCopy, versionsOf, VERSION_TAG } from '../versions';

const all = [
  { id: '1', name: 'Lasagne' },
  { id: '2', name: 'Lasagne (our version)' },
  { id: '3', name: 'Lasagne (our version 3)' },
  { id: '4', name: 'Veggie lasagne' },
];

describe('recipe versions', () => {
  it('strips the version suffix', () => {
    expect(baseName('Lasagne (Our Version 2) ')).toBe('Lasagne');
    expect(baseName('Lasagne')).toBe('Lasagne');
  });

  it('names a new version with the first free number', () => {
    expect(nextVersionName('Lasagne', all)).toBe('Lasagne (our version 2)');
    expect(nextVersionName('Lasagne (our version 3)', all)).toBe('Lasagne (our version 2)');
    expect(nextVersionName('Pie', all)).toBe('Pie (our version)');
  });

  it('lists the other versions, original first', () => {
    expect(versionsOf(all[2]!, all).map((r) => r.id)).toEqual(['1', '2']);
    expect(versionsOf(all[0]!, all).map((r) => r.id)).toEqual(['2', '3']);
    expect(versionsOf(all[3]!, all)).toEqual([]);
  });

  it('copies the recipe, tags it and notes where it came from', () => {
    const copy = versionCopy({
      name: 'Pie', ingredients: [{ text: 'pastry' }], tags: ['dinner'], notes: 'Freezes well', servings: 4,
    }, all);
    expect(copy).toMatchObject({
      name: 'Pie (our version)', ingredients: [{ text: 'pastry' }], servings: 4,
      tags: ['dinner', VERSION_TAG], notes: 'Our version of "Pie".\n\nFreezes well',
    });
  });
});
