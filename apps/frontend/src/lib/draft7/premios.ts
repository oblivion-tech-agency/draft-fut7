import { randomInt } from 'crypto';

// Sin 0/O ni 1/I/L, para que el código se pueda dictar.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function newVoteCode(): string {
  const chars = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return `${chars.slice(0, 5)}-${chars.slice(5)}`;
}

const MESSAGES: Record<string, [status: number, message: string]> = {
  not_open: [409, 'La votación no está abierta.'],
  bad_code: [404, 'Este link no es válido. Pedí uno nuevo al organizador.'],
  already_voted: [409, 'Con este link ya se votó.'],
  bad_ballot: [400, 'Los premios o los integrantes cambiaron. Recargá la página y revisá tu voto.'],
  self_vote: [400, 'No te podés votar a vos mismo.'],
  bad_message: [400, 'Algún mensaje es demasiado largo. Revisalo y probá de nuevo.'],
  not_ready: [409, 'Para abrir hacen falta al menos un premio y tres integrantes.'],
  has_votes: [409, 'Ya hay votos: no se puede volver a preparación sin reiniciar.'],
  few_votes: [409, 'Hacen falta al menos 3 votos para cerrar y mantener el anonimato.'],
  bad_transition: [409, 'La votación ya cambió de estado. Recargá la página.'],
  not_closed: [409, 'Los resultados se ven cuando cierra la votación.'],
};

/** Traduce los `raise exception` de las funciones SQL a una respuesta legible. */
export function explainDbError(error: { message: string; code?: string }) {
  if (error.code === '23505') return { status: 409, message: 'Ya hay alguien con ese nombre.' };
  const [status, message] = MESSAGES[error.message] ?? [500, error.message];
  return { status, message };
}
