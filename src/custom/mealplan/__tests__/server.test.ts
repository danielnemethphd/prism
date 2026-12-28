const mockParse = jest.fn();
jest.mock('@anthropic-ai/sdk', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({ beta: { messages: { parse: mockParse } } })),
}));

import { readMealPlanPhoto } from '../server';

describe('readMealPlanPhoto', () => {
  beforeEach(() => mockParse.mockReset());

  it('sends the photo to Claude and returns the meals it read', async () => {
    mockParse.mockResolvedValue({
      stop_reason: 'end_turn',
      parsed_output: { meals: [
        { dayOfWeek: 'monday', mealType: 'dinner', name: ' Tacos ' },
        { dayOfWeek: 'tuesday', mealType: 'lunch', name: '  ' },
      ] },
    });
    const meals = await readMealPlanPhoto(Buffer.from('img'), 'image/jpeg');
    expect(meals).toEqual([{ dayOfWeek: 'monday', mealType: 'dinner', name: 'Tacos' }]);

    const req = mockParse.mock.calls[0][0];
    expect(req.model).toBe('claude-opus-5-5');
    expect(req.messages[0].content[0]).toEqual({
      type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.from('img').toString('base64') },
    });
  });

  it('throws when Claude declines', async () => {
    mockParse.mockResolvedValue({ stop_reason: 'refusal', parsed_output: null });
    await expect(readMealPlanPhoto(Buffer.from('img'), 'image/png')).rejects.toThrow('could not read');
  });
});
