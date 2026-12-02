export type AwardStatus = 'setup' | 'open' | 'closed';

export interface Award {
  id: number;
  position: number;
  emoji: string;
  title: string;
  description: string;
}

export interface AwardMember {
  id: string;
  name: string;
  code: string;
  voted: boolean;
}

export interface Nominee {
  id: string;
  name: string;
}

/** Lo que ve quien entra con su link personal. */
export interface BallotData {
  status: AwardStatus;
  voter: string;
  voted: boolean;
  awards: Award[];
  nominees: Nominee[];
}

export const MAX_MESSAGE = 120;

/** Mensaje anónimo que recibió el ganador de un premio. */
export interface WinnerMessage {
  id: string;
  award_id: number;
  member_name: string;
  body: string;
  hidden: boolean;
  /** Elegido por el admin para leerse en la ceremonia. */
  chosen: boolean;
}

export interface PodiumRow {
  award_id: number;
  member_name: string;
  votes: number;
  place: number;
}
