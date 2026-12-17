import { DraftState, PickMode, Player } from '@/types/draft7';

export type Team = 'A' | 'B';

/** Formas de repartir los turnos que se pueden elegir al crear una sala. */
export const PICK_MODES: { id: PickMode; label: string; description: string }[] = [
  {
    id: '1-2-2',
    label: '1-2-2',
    description: 'A elige 1, después cada capitán elige de a 2.',
  },
  {
    id: '1-1',
    label: '1 a 1',
    description: 'Los capitanes eligen de a uno, alternando.',
  },
  {
    id: '1-2-1',
    label: '1-2-1-1-1',
    description: 'A elige 1, B elige 2 una sola vez para compensar, y después de a uno.',
  },
];

/** Las salas viejas no tienen modo guardado: eran todas 1-2-2. */
export function pickModeOf(state: Pick<DraftState, 'pickMode'>): PickMode {
  return state.pickMode ?? '1-2-2';
}

export function pickModeLabel(mode: PickMode): string {
  return PICK_MODES.find((m) => m.id === mode)?.label ?? mode;
}

// Orden de picks (sin contar a los capitanes): 1-2-2-2...
export const PICK_PATTERN: Team[] = [
  'A',
  'B',
  'B',
  'A',
  'A',
  'B',
  'B',
  'A',
  'A',
  'B',
  'B',
  'A',
  'A',
  'B',
  'B',
];

/** Equipo al que le toca el pick número `index` (0-based, sin capitanes). */
export function turnForPick(index: number, mode: PickMode = '1-2-2'): Team {
  if (mode === '1-1') return index % 2 === 0 ? 'A' : 'B';
  if (mode === '1-2-1') {
    // A, B, B y después alternando: A, B, A, B...
    if (index === 0) return 'A';
    if (index <= 2) return 'B';
    return (index - 3) % 2 === 0 ? 'A' : 'B';
  }
  if (index < PICK_PATTERN.length) return PICK_PATTERN[index];
  // Más allá del patrón, se sigue alternando en bloques de a dos.
  return Math.floor((index - 1) / 2) % 2 === 0 ? 'B' : 'A';
}

/** Cantidad de picks hechos (los capitanes tienen pickOrder 0 y no cuentan). */
export function picksMade(state: DraftState): number {
  return state.players.filter((p) => p.pickedBy && p.pickOrder !== 0).length;
}

/** Total de picks del draft (todos menos los capitanes). */
export function totalPicks(state: DraftState): number {
  return state.players.filter((p) => p.pickOrder !== 0).length;
}

export function applyPick(state: DraftState, playerId: string): DraftState {
  const playerIndex = state.players.findIndex((p) => p.id === playerId);
  if (playerIndex === -1 || state.players[playerIndex].pickedBy || state.isComplete) return state;

  const newPlayers = [...state.players];
  const pickOrder = state.players.filter((p) => p.pickedBy).length + 1;
  newPlayers[playerIndex] = { ...newPlayers[playerIndex], pickedBy: state.currentTurn, pickOrder };

  const made = newPlayers.filter((p) => p.pickedBy && p.pickOrder !== 0).length;
  const isComplete = newPlayers.every((p) => p.pickedBy);

  return {
    ...state,
    players: newPlayers,
    currentTurn: turnForPick(made, pickModeOf(state)),
    isComplete,
  };
}

/** Cuántos jugadores va a tener cada equipo al terminar el draft. */
export function finalTeamSize(state: DraftState, team: Team): number {
  const picks = totalPicks(state);
  let size = 1; // capitán
  for (let i = 0; i < picks; i++) if (turnForPick(i, pickModeOf(state)) === team) size++;
  return size;
}

/** Jugadores de un equipo: capitán primero y después en orden de pick. */
export function teamPlayers(state: DraftState, team: Team): Player[] {
  return state.players
    .filter((p) => p.pickedBy === team)
    .sort((a, b) => (a.pickOrder ?? 0) - (b.pickOrder ?? 0));
}

/** Próximos turnos a partir del pick actual (para mostrar la secuencia). */
export function upcomingTurns(state: DraftState, count: number): Team[] {
  const made = picksMade(state);
  const remaining = totalPicks(state) - made;
  return Array.from({ length: Math.min(count, remaining) }, (_, i) =>
    turnForPick(made + i, pickModeOf(state))
  );
}

/** Último jugador elegido (el de mayor pickOrder), si hay alguno. */
export function lastPick(state: DraftState): Player | null {
  return state.players.reduce<Player | null>(
    (last, p) => (p.pickedBy && (p.pickOrder ?? 0) > (last?.pickOrder ?? 0) ? p : last),
    null
  );
}
