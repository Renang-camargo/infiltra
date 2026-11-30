export type Winner = 'crew' | 'impostors' | null;

/**
 * - Jogadores comuns vencem quando todos os impostores foram eliminados.
 * - Impostores vencem quando são tantos quanto (ou mais que) os comuns restantes.
 */
export function checkWinner(impostorsAlive: number, crewAlive: number): Winner {
  if (impostorsAlive <= 0) return 'crew';
  if (impostorsAlive >= crewAlive) return 'impostors';
  return null;
}
