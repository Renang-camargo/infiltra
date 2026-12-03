/**
 * Filtro básico de linguagem ofensiva para o chat de votação.
 *
 * Não é só uma lista de palavras: antes da comparação o texto é normalizado para
 * pegar as tentativas comuns de burlar filtros —
 *   • acentos e maiúsculas          ("PÔRRA")
 *   • leetspeak                     ("p0rr4", "f0d@")
 *   • letras repetidas              ("porraaaa", "merrrda")
 *   • letras separadas              ("p o r r a", "p.o.r.r.a", "p-o-r-r-a")
 *   • símbolos no meio da palavra   ("c*ralho", "merd@")
 * A comparação é feita por palavra inteira (ou por radicais longos e inequívocos),
 * para não censurar conversas normais: "computador", "viaduto", "porão",
 * "piranha" (animal do jogo) e "cornetada" passam normalmente.
 */

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i', '|': 'i' };

/** Colapsa letras repetidas: "porraaa" → "pora", "merrda" → "merda". */
const collapse = (s: string) => s.replace(/(.)\1+/g, '$1');

/** Palavras inteiras proibidas (já na forma colapsada). */
const EXACT_RAW = [
    // palavrões
    'porra', 'poha', 'pora', 'merda', 'bosta', 'caralho', 'karalho', 'krl', 'crl', 'cacete', 'kct', 'buceta', 'boceta', 'xoxota', 'piroca',
    'cu', 'cuzao', 'foda', 'fodase', 'fodasse', 'foder', 'fodido', 'fodida', 'fudido', 'fudida', 'fuder', 'puta', 'puto', 'putas', 'putaria', 'putinha',
    'pqp', 'fdp', 'vsf', 'vtnc', 'tnc', 'pnc', 'tmnc',
    // insultos
    'idiota', 'idiotas', 'imbecil', 'imbecis', 'otario', 'otaria', 'otarios', 'babaca', 'babacas', 'retardado', 'retardada', 'cretino', 'cretina',
    'escroto', 'escrota', 'arrombado', 'arrombada', 'desgracado', 'desgracada', 'vagabundo', 'vagabunda', 'vadia', 'corno', 'corna', 'cornos',
    'viado', 'viadinho', 'viados', 'baitola', 'sapatao', 'traveco', 'mongoloide',
    // inglês
    'fuck', 'fucking', 'fucker', 'shit', 'bitch', 'asshole', 'dick', 'cunt', 'retard', 'nigger', 'nigga', 'faggot', 'kys',
];
const EXACT = new Set(EXACT_RAW.map((w) => collapse(w)));

/** Radicais longos e inequívocos (prefixo da palavra). */
const STEMS = ['caralh', 'karalh', 'bucet', 'bocet', 'fodend', 'fudend', 'arombad', 'desgracad', 'vagabund', 'filhadaput', 'filhodaput', 'putaqu', 'escrot', 'imbecil', 'retardad', 'otari', 'idiot', 'babac', 'cretin', 'merdinh', 'merdos', 'putari', 'motherfuck'].map(collapse);

/** Ameaças e incitação (sobre o texto normalizado com espaços). */
const THREATS: RegExp[] = [
  /\b(vou|vamo|vamos|irei|quero)\s+(te\s+)?(matar|mata|espancar|bater em voce|socar)\b/,
  /\bte\s+(mato|matar|espanco|pego la fora|quebro)\b/,
  /\bvai\s+(se\s+)?(matar|morer)\b/,
  /\bse\s+mat(a|e)\b/,
  /\b(morre|morra)\s+(seu|sua|logo)\b/,
  /\bfilh[oa]\s+d[ae]\s+puta\b/,
  /\bvai\s+(tomar|toma)\s+n[oa]\b/,
  /\bvai\s+(se\s+)?fu?o?der\b/,
  /\bpau\s+no\s+cu\b/,
  /\bsua?\s+m[ae]e\b.*\b(puta|vagabunda|vadia)\b/,
];

function normalize(text: string): string {
  let s = text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  s = s.replace(/[0-9@$!|]/g, (c) => LEET[c] ?? c);
  // símbolo usado como curinga entre letras ("c*ralho", "m3rd@") vira nada
  s = s.replace(/([a-z])[*#%^~+_]+(?=[a-z])/g, '$1');
  return s;
}

function tokens(s: string): string[] {
  const raw = s.split(/[^a-z]+/).filter(Boolean);
  // junta sequências de letras isoladas: "p o r r a" / "p.o.r.r.a" → "porra"
  const out: string[] = [];
  let run = '';
  for (const t of raw) {
    if (t.length === 1) run += t;
    else {
      if (run.length >= 2) out.push(run);
      else if (run) out.push(run);
      run = '';
      out.push(t);
    }
  }
  if (run) out.push(run);
  return out;
}

function isBadToken(token: string): boolean {
  const c = collapse(token);
  if (EXACT.has(c)) return true;
  if (c.length >= 5 && STEMS.some((stem) => c.startsWith(stem))) return true;
  return false;
}

export interface ModerationResult {
  ok: boolean;
  reason?: string;
}

/** Símbolo no lugar de letra ("c*ralho", "p#rra"): o símbolo vale por 1–2 letras quaisquer. */
function hasMaskedWord(lowered: string): boolean {
  const masked = lowered.split(/[^a-z*#]+/).filter((t) => /[*#]/.test(t) && /[a-z]/.test(t) && t.length >= 3);
  return masked.some((t) => {
    const re = new RegExp(`^${t.replace(/[*#]+/g, '[a-z]{1,2}')}$`);
    return EXACT_RAW.some((w) => re.test(w)) || STEMS.some((stem) => new RegExp(`^${t.replace(/[*#]+/g, '[a-z]{1,2}')}`).test(stem + 'o'));
  });
}

export function moderate(text: string): ModerationResult {
  const lowered = text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[0-9@$!|]/g, (c) => LEET[c] ?? c);
  const n = normalize(text);
  if (hasMaskedWord(lowered) || tokens(n).some(isBadToken)) return { ok: false, reason: 'Mensagem bloqueada: linguagem ofensiva não é permitida. Use as reações 😈' };
  const spaced = collapse(n.replace(/[^a-z]+/g, ' ')).trim();
  if (THREATS.some((re) => re.test(spaced)) || THREATS.some((re) => re.test(n.replace(/[^a-z]+/g, ' ')))) {
    return { ok: false, reason: 'Mensagem bloqueada: ameaças e ofensas não são permitidas.' };
  }
  return { ok: true };
}

/** Limpa o texto do chat (sem caracteres de controle, espaços normalizados). */
export function cleanChatText(raw: unknown, max: number): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  return text.length ? text : null;
}
