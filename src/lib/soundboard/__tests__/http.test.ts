jest.mock('@/lib/utils/logError', () => ({ logError: jest.fn() }));

import { soundboardErrorResponse } from '../http';
import { SoundboardError } from '../storage';

const errno = (code: string) => Object.assign(new Error(`${code}: permission denied, mkdir '/app/data/sounds'`), { code });

describe('soundboardErrorResponse', () => {
  it('names the data-folder permission problem instead of a bare failure', async () => {
    for (const code of ['EACCES', 'EPERM']) {
      const res = soundboardErrorResponse(errno(code), 'load sounds');
      expect(res.status).toBe(500);
      expect((await res.json()).error).toMatch(/can't write to its data folder/);
    }
  });

  it('passes storage errors through with their status', async () => {
    const res = soundboardErrorResponse(new SoundboardError('Sound not found', 404), 'load sound');
    expect(res.status).toBe(404);
  });

  it('keeps other failures generic', async () => {
    const res = soundboardErrorResponse(new Error('boom'), 'load sounds');
    expect(await res.json()).toEqual({ error: 'Failed to load sounds' });
  });
});
