/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ShoppingItem } from '@/types';
import { StaplesBar } from '../StaplesBar';
import { changeStaples, DEFAULT_STAPLES, readStaples, type StapleChange } from '../staples';

let user: { id: string } | null;
const requireAuth = async () => user;
jest.mock('@/components/ui/use-toast', () => ({ toast: jest.fn() }));

const row = (name: string, checked = false) => ({ id: name, listId: 'l1', name, checked }) as unknown as ShoppingItem;
let saved: string[];
beforeEach(() => {
  user = { id: 'u1' };
  saved = DEFAULT_STAPLES;
  localStorage.clear();
  global.fetch = jest.fn(async (_url: string, init?: RequestInit) => {
    if (init?.body) saved = changeStaples(saved, JSON.parse(String(init.body)) as StapleChange);
    return { ok: true, json: async () => ({ staples: saved }) };
  }) as unknown as typeof fetch;
});

describe('StaplesBar', () => {
  it('adds a staple with one tap, in its category', async () => {
    const onAdd = jest.fn().mockResolvedValue({});
    render(<StaplesBar items={[]} onAdd={onAdd} onUntick={jest.fn()} requireAuth={requireAuth} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add Milk' }));
    await waitFor(() => expect(onAdd).toHaveBeenCalledWith({ name: 'Milk', category: 'dairy' }));
  });

  it('cannot add one already to buy, and unticks one bought last time', async () => {
    const onAdd = jest.fn();
    const onUntick = jest.fn().mockResolvedValue(undefined);
    render(<StaplesBar items={[row('milk'), row('Bread', true)]} onAdd={onAdd} onUntick={onUntick} requireAuth={requireAuth} />);
    expect(await screen.findByRole('button', { name: 'Milk is on the list' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Add Bread' }));
    await waitFor(() => expect(onUntick).toHaveBeenCalledWith('Bread'));
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('makes a new staple by typing or tapping an idea, and removes one', async () => {
    render(<StaplesBar items={[]} onAdd={jest.fn()} onUntick={jest.fn()} requireAuth={requireAuth} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit staples' }));
    fireEvent.change(await screen.findByLabelText('New staple'), { target: { value: ' Cat litter ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await screen.findByRole('button', { name: 'Remove Cat litter from the staples' });
    fireEvent.click(screen.getByRole('button', { name: 'Add Dishwasher detergent to the staples' }));
    await screen.findByRole('button', { name: 'Remove Dishwasher detergent from the staples' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Rice from the staples' }));
    await waitFor(() => expect(saved).toEqual(['Bread', 'Milk', 'Fruit', 'Veggies', 'Cat litter', 'Dishwasher detergent']));
  });

  it('asks who is editing first', async () => {
    user = null;
    render(<StaplesBar items={[]} onAdd={jest.fn()} onUntick={jest.fn()} requireAuth={requireAuth} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit staples' }));
    await Promise.resolve();
    expect(screen.queryByLabelText('New staple')).toBeNull();
  });
});

describe('staples', () => {
  it('starts with the defaults, keeps an emptied list empty, and adds a name once', () => {
    expect(readStaples(undefined)).toEqual(DEFAULT_STAPLES);
    expect(readStaples([])).toEqual([]);
    expect(changeStaples(['Milk'], { op: 'add', name: 'milk' })).toEqual(['Milk']);
  });
});
