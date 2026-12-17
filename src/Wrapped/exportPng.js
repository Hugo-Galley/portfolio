// A card photographed in the browser, at its real size (1080x1350), for a visitor's Wrapped.
import { toPng } from 'html-to-image';

export async function downloadPng(node, fileName) {
  await (document.fonts?.ready ?? Promise.resolve());
  const url = await toPng(node, { width: 1080, height: 1350, pixelRatio: 1, cacheBust: true });
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
