import { CLASSES, HAIRS, SKINS, type Character, type QuestState } from './state';

export type PartyMember = { id: string; name: string; role: 'parent' | 'child' | 'guest'; color: string };
export type PartyCharacter = PartyMember & { character: Character };

/** Who someone is until they pick: a different class for each person in the family. */
export function defaultCharacter(member: Pick<PartyMember, 'role'>, index: number): Character {
  return {
    class: (['warrior', 'mage', 'hunter', 'druid', 'rogue', 'priest', 'paladin', 'shaman', 'warlock'] as const)[index % CLASSES.length]!,
    level: member.role === 'parent' ? 30 : 10,
    skin: SKINS[1],
    hair: HAIRS[index % 4]!,
    hairStyle: 'short',
  };
}

export function buildParty(members: PartyMember[], state: QuestState): PartyCharacter[] {
  return members.map((m, i) => ({ ...m, character: state.characters[m.id] ?? defaultCharacter(m, i) }));
}
