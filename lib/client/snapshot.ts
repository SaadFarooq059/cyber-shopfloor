/**
 * Snapshot of the factory view as a PNG, made in the browser: the 3D canvas over its sky gradient, or the 2D plan's
 * SVG. A caption names the company and the date. Nothing is uploaded; the file downloads straight to the device.
 */
function download(dataUrl: string, name: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function caption(ctx: CanvasRenderingContext2D, w: number, h: number, text: string) {
  ctx.font = '600 14px system-ui, sans-serif';
  const pad = 8;
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(pad, h - 30, tw + 16, 22);
  ctx.fillStyle = '#111111';
  ctx.fillText(text, pad + 8, h - 14);
  void w;
}

export async function snapshotFactory(container: HTMLElement, opts: { company: string; sky: [string, string]; fileBase: string }): Promise<boolean> {
  const date = new Date().toISOString().slice(0, 10);
  const text = `${opts.company} · factory view · ${date}`;
  const gl = container.querySelector('canvas');
  const svg = container.querySelector('svg[role="group"]');
  if (gl) {
    const out = document.createElement('canvas');
    out.width = gl.width;
    out.height = gl.height;
    const ctx = out.getContext('2d');
    if (!ctx) return false;
    const g = ctx.createLinearGradient(0, 0, 0, out.height);
    g.addColorStop(0, opts.sky[0]);
    g.addColorStop(0.62, opts.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(gl, 0, 0);
    caption(ctx, out.width, out.height, text);
    download(out.toDataURL('image/png'), `${opts.fileBase}-3d-${date}.png`);
    return true;
  }
  if (svg) {
    const clone = svg.cloneNode(true) as SVGSVGElement;
    const box = svg.getBoundingClientRect();
    const w = Math.round(box.width * 2);
    const h = Math.round(box.height * 2);
    clone.setAttribute('width', String(w));
    clone.setAttribute('height', String(h));
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('font-family', 'Archivo, system-ui, sans-serif');
    const src = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    const url = URL.createObjectURL(new Blob([src], { type: 'image/svg+xml' }));
    try {
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error('svg'));
        img.src = url;
      });
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return false;
      ctx.drawImage(img, 0, 0, w, h);
      caption(ctx, w, h, text);
      download(out.toDataURL('image/png'), `${opts.fileBase}-plan-${date}.png`);
      return true;
    } catch {
      return false;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return false;
}
