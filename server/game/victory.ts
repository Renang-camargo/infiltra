import { eliminationTarget } from '../../shared/rules.js';

export type Winner = 'crew' | 'impostors' | null;

export interface VictoryInput {
  impostorsAlive: number;
  crewAlive: number;
  /** quantidade de impostores sorteada no INÍCIO da partida (a meta não diminui) */
  initialImpostors: number;
  /** total de eliminações da partida (votação + tempo esgotado no modo online) */
  eliminations: number;
}

/**
 * - Jogadores comuns vencem quando todos os impostores foram eliminados (verificado primeiro).
 * - Impostores vencem ao atingir a meta de eliminações: 1 → 3, 2 → 4, 3 → 5.
 * - Salvaguarda: sem nenhum jogador comum ativo, os impostores vencem (a partida não pode continuar).
 */
export function checkWinner({ impostorsAlive, crewAlive, initialImpostors, eliminations }: VictoryInput): Winner {
  if (impostorsAlive <= 0) return 'crew';
  if (eliminations >= eliminationTarget(initialImpostors)) return 'impostors';
  if (crewAlive <= 0) return 'impostors';
  return null;
}
