import { Award, PodiumRow, WinnerMessage } from '@/types/premios';

export interface Results {
  awards: Award[];
  podium: PodiumRow[];
  /** Cantidad de personas que votaron. Cada una vota una vez en cada premio. */
  voters: number;
  messages: WinnerMessage[];
}

/** Terna de un premio en orden alfabético, para no anticipar al ganador. */
export function nominees(results: Results, awardId: number): PodiumRow[] {
  return results.podium
    .filter((p) => p.award_id === awardId)
    .sort((a, b) => a.member_name.localeCompare(b.member_name, 'es'));
}

export function percent(results: Results, row: PodiumRow): string {
  return `${Math.round((row.votes / results.voters) * 100)}%`;
}

/**
 * El mensaje que se lee en un premio: el que eligió el admin o, si no eligió,
 * uno al azar entre los no ocultos. Los id son aleatorios, así que el menor es
 * un sorteo que no cambia al recargar.
 */
export function drawnMessage(
  messages: WinnerMessage[],
  awardId: number
): WinnerMessage | undefined {
  const visible = messages.filter((m) => m.award_id === awardId && !m.hidden);
  return (
    visible.find((m) => m.chosen) ??
    visible.reduce<WinnerMessage | undefined>(
      (min, m) => (min && min.id < m.id ? min : m),
      undefined
    )
  );
}
