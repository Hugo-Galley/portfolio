// A card photographed in the browser, at its real size (1080x1350).
import { toPng } from 'html-to-image';

export async function cardToPng(node) {
  await (document.fonts?.ready ?? Promise.resolve());
  return toPng(node, { width: 1080, height: 1350, pixelRatio: 1, cacheBust: true });
}

export function downloadDataUrl(url, fileName) {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// A data: URL as a File, without fetch (the CSP's connect-src does not allow data:).
export function dataUrlToFile(url, fileName) {
  const [head, b64] = url.split(',');
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new File([bytes], fileName, { type: head.slice(5, head.indexOf(';')) || 'image/png' });
}
