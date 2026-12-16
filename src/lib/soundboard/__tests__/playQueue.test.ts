import { playInOrder } from '../playQueue';

describe('playInOrder', () => {
  it('plays every sound in board order, each after the last one ends', async () => {
    const log: string[] = [];
    const result = await playInOrder(
      ['dog', 'cat', 'cow'],
      async (name) => {
        log.push(`start ${name}`);
        await new Promise((r) => setTimeout(r, 5));
        log.push(`end ${name}`);
      },
      new AbortController().signal,
      0,
    );
    expect(result).toBe('done');
    expect(log).toEqual(['start dog', 'end dog', 'start cat', 'end cat', 'start cow', 'end cow']);
  });

  it('skips a sound that fails and carries on', async () => {
    const played: string[] = [];
    await playInOrder(
      ['dog', 'broken', 'cow'],
      async (name) => {
        if (name === 'broken') throw new Error('decode error');
        played.push(name);
      },
      new AbortController().signal,
      0,
    );
    expect(played).toEqual(['dog', 'cow']);
  });

  it('stops straight away when Stop is pressed, even during the pause', async () => {
    const controller = new AbortController();
    const played: string[] = [];
    const run = playInOrder(
      ['dog', 'cat', 'cow'],
      async (name) => {
        played.push(name);
      },
      controller.signal,
      10_000,
    );
    await new Promise((r) => setTimeout(r, 5));
    controller.abort();
    expect(await run).toBe('stopped');
    expect(played).toEqual(['dog']);
  });
});
