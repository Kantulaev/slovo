/**
 * Verified downloader for TheWordSlovo.ttf directly (.ttf file, no zip).
 * Fetches with cache-bypass, checks TrueType SFNT magic bytes (0x00010000) and
 * loads via FontFace in-browser before triggering download so an HTML fallback or
 * proxy error page is never silently saved as a broken .ttf file.
 */
export async function downloadSlovoPinyinFont(url = '/fonts/TheWordSlovo.ttf?v=10&download=1'): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 200_000) {
      return { ok: false, error: `Unexpected small response (${buf.byteLength} bytes)` };
    }
    const view = new DataView(buf);
    const sfnt = view.getUint32(0, false);
    if (sfnt !== 0x00010000) {
      return { ok: false, error: `Invalid TTF header (0x${sfnt.toString(16)})` };
    }

    // Verify browser font parser (OTS / DirectWrite / CoreText) accepts it cleanly
    if (typeof FontFace !== 'undefined') {
      const checkFace = new FontFace('SlovoPinyinVerify', buf);
      await checkFace.load();
    }

    const blob = new Blob([buf], { type: 'font/ttf' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = 'TheWordSlovo.ttf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
