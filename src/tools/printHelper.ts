/**
 * Reliable browser Print-to-PDF helper that works cleanly inside embedded iframes
 * (including Google AI Studio preview) without pop-ups or window.open().
 *
 * Strategy:
 * 1. Injects a clean standalone A4 HTML document into a dedicated same-origin hidden iframe
 *    (with real layout dimensions and opacity: 0 so Chromium/WebKit paints all pages & images).
 * 2. Waits for all <img> assets (inline data URIs / local assets) to load and decode.
 * 3. Calls focus() then print() on the iframe window and cleans up after print.
 * 4. Automatically falls back to window.focus() + window.print() (@media print) if iframe printing fails.
 */

function waitForImages(doc: Document, timeoutMs = 2000): Promise<void> {
  const images = Array.from(doc.images || []);
  if (images.length === 0) return Promise.resolve();

  const perImage = images.map(
    (img) =>
      new Promise<void>((resolve) => {
        const done = () => {
          if (typeof img.decode === 'function') {
            img.decode().catch(() => {}).finally(resolve);
          } else {
            resolve();
          }
        };
        if (img.complete && img.naturalWidth > 0) {
          done();
          return;
        }
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      })
  );

  return Promise.race([
    Promise.all(perImage).then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

function nextPaintFrames(win: Window): Promise<void> {
  return new Promise((resolve) => {
    const raf = win.requestAnimationFrame?.bind(win) ?? ((cb: FrameRequestCallback) => setTimeout(cb, 16));
    raf(() => {
      raf(() => resolve());
    });
  });
}

export async function printHtmlDocument(html: string): Promise<'iframe' | 'fallback'> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return 'fallback';
  }

  let iframe: HTMLIFrameElement | null = null;
  let cleanedUp = false;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (iframe && iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
    iframe = null;
  };

  try {
    iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.setAttribute('title', 'Print Preview Frame');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '210mm';
    iframe.style.height = '297mm';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.zIndex = '-1';

    document.body.appendChild(iframe);

    const iframeWin = iframe.contentWindow;
    const iframeDoc = iframe.contentDocument || iframeWin?.document;
    if (!iframeWin || !iframeDoc) {
      throw new Error('Tidak dapat mengakses dokumen iframe cetak.');
    }

    const loadPromise = new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      iframe?.addEventListener('load', finish, { once: true });
      setTimeout(finish, 400);
    });

    iframeDoc.open();
    iframeDoc.write(html);
    iframeDoc.close();

    await loadPromise;
    await waitForImages(iframeDoc, 2000);
    await nextPaintFrames(iframeWin);

    iframeWin.addEventListener('afterprint', cleanup, { once: true });
    // Safety cleanup if browser does not fire afterprint (e.g. certain embedded preview environments)
    setTimeout(cleanup, 60_000);

    iframeWin.focus();
    iframeWin.print();
    return 'iframe';
  } catch {
    cleanup();
    try {
      window.focus();
      window.print();
    } catch {
      // Ignore if print is fully blocked by host environment
    }
    return 'fallback';
  }
}

/**
 * Prevents awkward mid-number line breaks in Kop Surat address lines
 * (keeps phone/fax prefixes together with their area codes & numbers).
 */
export function formatKopAddressLine(address: string): string {
  return (address || '-')
    .replace(/\b(TELEPON|TELP\.?|FAKSIMILE|FAX\.?)\s+(\(\d+\))\s+([\d-]+)/gi, '$1\u00A0$2\u00A0$3')
    .replace(/\b(NOMOR|NO\.?)\s+([\w/-]+)/gi, '$1\u00A0$2');
}
