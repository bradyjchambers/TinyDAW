import { describe, expect, it } from 'vitest';
import { decodeStrudelUrl, encodeStrudelUrl } from '../strudelUrl';

describe('strudelUrl', () => {
  it('round-trips ASCII and UTF-8 Strudel code through strudel.cc/# URLs', () => {
    const sample = 'setcpm(32)\n// café groove ♪\ns("bd sd hh*2").bank("RolandTR909")';
    const url = encodeStrudelUrl(sample);
    expect(url.startsWith('https://strudel.cc/#')).toBe(true);

    const decoded = decodeStrudelUrl(url);
    expect(decoded).toEqual({ ok: true, code: sample });
  });

  it('decodes raw #hash, URL-safe base64, and percent-encoded hashes', () => {
    const code = 's("bd sd")';
    const stdB64 = btoa(code);
    expect(decodeStrudelUrl(`#${stdB64}`)).toEqual({ ok: true, code });
    expect(decodeStrudelUrl(`https://strudel.cc/#${encodeURIComponent(stdB64)}`)).toEqual({
      ok: true,
      code,
    });

    const urlSafe = stdB64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodeStrudelUrl(`#${urlSafe}`)).toEqual({ ok: true, code });
  });

  it('rejects empty, malformed, and binary hashes with clear errors', () => {
    expect(decodeStrudelUrl('')).toMatchObject({ ok: false });
    expect(decodeStrudelUrl('https://strudel.cc/#')).toMatchObject({ ok: false });
    expect(decodeStrudelUrl('https://strudel.cc/#!!!not-base64!!!')).toMatchObject({ ok: false });
    const binaryB64 = btoa('\x00\x01\x02hello');
    expect(decodeStrudelUrl(`#${binaryB64}`)).toMatchObject({ ok: false });
  });
});
