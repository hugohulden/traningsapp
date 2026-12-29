import { useEffect, useRef, useState } from 'react';
import { toast } from '../ui/toast';
import { Button, Field, Sheet, inputCls } from '../ui/ui';
import { fetchFeed, flushOutbox, share } from './feed';
import { statsText } from './format';
import { Camera, Check, Close, Picture } from './icons';
import { db, loadSettings, type ShareItem } from './store';

let open: ((x: ShareItem | null) => void) | null = null;

/** Öppnar Dela för ett pass. Ingenting skickas förrän man trycker på Dela. */
export const openShare = (x: ShareItem) => open?.(x);

/** Efter ett avslutat pass: fråga om det ska delas, om man är med i familjen. */
export async function offerShare(x: ShareItem) {
  try {
    if ((await loadSettings()).member && !(await db.handled.get(x.id))) openShare(x);
  } catch {
    /* familjedelen får aldrig störa loggningen */
  }
}

/** Ligger alltid i appen: visar Dela och håller flödet färskt i bakgrunden. */
export function ShareHost() {
  const [item, setItem] = useState<ShareItem | null>(null);
  useEffect(() => {
    open = setItem;
    const go = async () => {
      if (document.visibilityState !== 'visible' || !(await loadSettings()).member) return;
      await flushOutbox();
      await fetchFeed();
    };
    const run = () => void go().catch(() => {});
    run();
    document.addEventListener('visibilitychange', run);
    window.addEventListener('online', run);
    return () => {
      open = null;
      document.removeEventListener('visibilitychange', run);
      window.removeEventListener('online', run);
    };
  }, []);
  return item && <ShareSheet key={item.id} item={item} onClose={() => setItem(null)} />;
}

function ShareSheet({ item, onClose }: { item: ShareItem; onClose: () => void }) {
  const [files, setFiles] = useState<{ file: File; url: string }[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const cam = useRef<HTMLInputElement>(null);
  const lib = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const add = (l: FileList | null) => {
    const next = [...(l ?? [])].map((file) => ({ file, url: URL.createObjectURL(file) }));
    urls.current.push(...next.map((n) => n.url));
    setFiles((f) => [...f, ...next].slice(0, 4));
  };
  const no = async () => {
    onClose();
    await db.handled.put({ id: item.id, at: Date.now() });
  };
  const tile = 'flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-line text-sm font-semibold text-accent';
  return (
    <Sheet open onClose={onClose} title="Dela med familjen">
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl bg-panel2 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
            <Check />
          </span>
          <div className="min-w-0">
            <div className="text-lg font-bold">{item.title}</div>
            <div className="text-mute">{statsText(item.stats)}</div>
            {item.stats.highlight && <div className="text-sm font-semibold text-accent">{item.stats.highlight}</div>}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {files.map((f, i) => (
            <div key={f.url} className="relative aspect-square overflow-hidden rounded-2xl bg-panel2">
              <img src={f.url} alt={`Vald bild ${i + 1}`} className="h-full w-full object-cover" />
              <button aria-label="Ta bort bilden" onClick={() => setFiles(files.filter((x) => x !== f))} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-white">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/60">
                  <Close size={18} />
                </span>
              </button>
            </div>
          ))}
          {files.length < 4 && (
            <>
              <button className={tile} onClick={() => cam.current?.click()}>
                <Camera />
                Ta bild
              </button>
              <button className={tile} onClick={() => lib.current?.click()}>
                <Picture />
                Välj bild
              </button>
            </>
          )}
          <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (add(e.target.files), (e.target.value = ''))} />
          <input ref={lib} type="file" accept="image/*" multiple hidden onChange={(e) => (add(e.target.files), (e.target.value = ''))} />
        </div>
        <Field label="Egen rad (valfritt)">
          <input className={inputCls} maxLength={300} placeholder="Tungt men kul!" value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Button
          className="w-full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await share(item, text, files.map((f) => f.file));
              toast(r === 'delad' ? 'Delat med familjen' : 'Delas så fort det finns nät');
              onClose();
            } catch {
              toast('Det gick inte att dela. Prova utan bilden.');
              setBusy(false);
            }
          }}
        >
          {busy ? 'Delar…' : 'Dela med familjen'}
        </Button>
        <Button kind="soft" className="w-full" onClick={() => void no()}>
          Inte nu
        </Button>
        <div className="text-center text-xs text-mute">Bara familjen ser det du delar. Bilden kan läggas till senare.</div>
      </div>
    </Sheet>
  );
}
