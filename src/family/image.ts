/** Krymper bilden i telefonen till högst ca 300 kB. Platsinfo och annan metadata följer inte med. */
const MAX_BYTES = 300 * 1024;

async function load(file: Blob): Promise<CanvasImageSource & { width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

export async function shrink(file: Blob): Promise<Blob> {
  const img = await load(file);
  let side = 1600;
  let best: Blob | null = null;
  for (let i = 0; i < 6; i++) {
    const k = Math.min(1, side / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k));
    c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.82, 0.7, 0.55]) {
      const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', q));
      if (!b) continue;
      best = b;
      if (b.size <= MAX_BYTES) return b;
    }
    side *= 0.75;
  }
  if (!best) throw new Error('Bilden kunde inte läsas.');
  return best;
}
