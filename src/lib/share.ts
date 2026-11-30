import { toast } from '../net/client';

/** Copia texto com fallback para contextos sem Clipboard API (ex.: http na rede local). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* usa fallback */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

export const inviteLink = (code: string) => `${location.origin}/?sala=${code}`;

export async function copyCode(code: string) {
  const ok = await copyText(code);
  toast(ok ? `Código ${code} copiado!` : 'Não foi possível copiar.', ok ? 'success' : 'error');
}

export async function shareRoom(code: string) {
  const url = inviteLink(code);
  const text = `Entra na minha sala do INFILTRA! Código: ${code}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'INFILTRA', text, url });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const ok = await copyText(`${text}\n${url}`);
  toast(ok ? 'Convite copiado! Cole para seus amigos.' : 'Não foi possível copiar o convite.', ok ? 'success' : 'error');
}
