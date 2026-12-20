/**
 * Encodes Strudel code into a shareable `https://strudel.cc/#<base64>` URL.
 */
export function encodeStrudelUrl(code: string): string {
  const bytes = new TextEncoder().encode(code);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary);
  return `https://strudel.cc/#${encodeURIComponent(b64)}`;
}

/**
 * Decodes a `strudel.cc/#<base64>` URL, `#<base64>` hash, or raw base64 snippet into Strudel code.
 */
export function decodeStrudelUrl(
  input: string,
): { ok: true; code: string } | { ok: false; error: string } {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a strudel.cc/# URL or base64 code hash.' };
  }

  const hashIdx = trimmed.indexOf('#');
  const rawHash = hashIdx >= 0 ? trimmed.slice(hashIdx + 1).trim() : trimmed;
  if (!rawHash) {
    return { ok: false, error: 'No code hash found after "#".' };
  }

  let decodedUri = rawHash;
  try {
    decodedUri = decodeURIComponent(rawHash);
  } catch {
    return { ok: false, error: 'Invalid percent-encoding in URL hash.' };
  }

  // Normalize URL-safe base64 and restore '=' padding
  const normalized = decodedUri.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized) || normalized.length === 0) {
    return { ok: false, error: 'Hash is not valid base64-encoded Strudel code.' };
  }

  const rem = normalized.length % 4;
  const padded = rem === 0 ? normalized : normalized + '='.repeat(4 - rem);

  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    return { ok: false, error: 'Failed to decode base64 hash.' };
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  let code: string;
  try {
    code = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, error: 'Decoded hash is not valid UTF-8 text.' };
  }

  // Reject binary/control-character gibberish (allow tab \t, LF \n, CR \r)
  if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(code)) {
    return { ok: false, error: 'Decoded hash contains binary control characters.' };
  }

  if (!code.trim()) {
    return { ok: false, error: 'Decoded hash is empty.' };
  }

  return { ok: true, code };
}
