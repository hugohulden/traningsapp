import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { num } from '../lib/format';
import { ask } from '../ui/confirm';
import { toast } from '../ui/toast';
import { Button, Card, Field, Header, Sheet, inputCls } from '../ui/ui';
import { GOAL_HINT, recentItems } from './app';
import { joinFamily, updateMember } from './client';
import { addPhoto, deletePost, fetchProfile, react, useCachedFeed, useFeed, usePhotoUrl, type Feed, type Member, type Post, type ProfileData, type Reaction } from './feed';
import { clock, dayText, pace, statsText, thousands, when } from './format';
import { Applad, Close, Eld, Hjarta, Tumme } from './icons';
import { Avatar, COLORS } from './parts';
import { disablePush, enablePush } from './push';
import { openShare } from './Share';
import { db, saveSettings, useFamilySettings, type FamilySettings } from './store';

const REACTIONS: { id: Reaction; name: string; Icon: typeof Eld; cls: string }[] = [
  { id: 'eld', name: 'Eld', Icon: Eld, cls: 'bg-[#FBE7DA] text-[#A64614]' },
  { id: 'hjarta', name: 'Hjärta', Icon: Hjarta, cls: 'bg-[#F6E1E9] text-[#A3325F]' },
  { id: 'tumme', name: 'Tumme upp', Icon: Tumme, cls: 'bg-[#E3ECF7] text-[#1F4E8C]' },
  { id: 'applad', name: 'Applåd', Icon: Applad, cls: 'bg-[#E2F0E7] text-[#23653F]' },
];

type View = { name: 'flode' } | { name: 'profil'; id: string } | { name: 'inst' };

/** Hela familjedelen: flöde, profiler och inställningar. */
export function FamilyScreen({ onBack }: { onBack: () => void }) {
  const s = useFamilySettings();
  const [view, setView] = useState<View>({ name: 'flode' });
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);
  if (!s) return null;
  if (!s.member) return <Join s={s} onBack={onBack} />;
  const back = () => setView({ name: 'flode' });
  if (view.name === 'profil') return <Profile userId={view.id} onBack={back} />;
  if (view.name === 'inst') return <Settings s={s} onBack={back} />;
  return <FeedView me={s.member.userId} onBack={onBack} go={setView} />;
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Färg">
      {COLORS.map((c, i) => (
        <button key={c} type="button" aria-label={`Färg ${i + 1}`} aria-pressed={c === value} onClick={() => onChange(c)} className={`h-11 w-11 rounded-full border-4 ${c === value ? 'border-ink' : 'border-transparent'}`} style={{ background: c }} />
      ))}
    </div>
  );
}

function Join({ s, onBack }: { s: FamilySettings; onBack: () => void }) {
  const [name, setName] = useState(s.name);
  const [color, setColor] = useState(s.color);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    const n = name.trim();
    setBusy(true);
    setErr('');
    try {
      let r = await joinFamily(code, n, color);
      if (r === 'taken') {
        if (!(await ask(`${n} finns redan i familjen. Är det du, på en ny telefon? Då flyttar dina inlägg med hit och den gamla telefonen kopplas bort.`, { ok: 'Ja, det är jag' }))) {
          setErr('Välj ett annat namn och försök igen.');
          return;
        }
        r = await joinFamily(code, n, color, true);
      }
      if (r === 'wrong_code') setErr('Koden stämmer inte. Kontrollera den och försök igen.');
      else toast('Välkommen till familjen!');
    } catch {
      setErr('Kunde inte ansluta just nu. Försök igen om en stund.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="pb-28">
      <Header title="Familj" onBack={onBack} />
      <div className="p-4">
        <Card className="space-y-4">
          <p>Här ser ni varandras pass, bilder och hejarop. Bara det du själv väljer att dela syns.</p>
          <Field label="Ditt namn">
            <input className={inputCls} maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <ColorPicker value={color} onChange={setColor} />
          <Field label="Familjekod">
            <input className={`${inputCls} uppercase tracking-widest`} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
          {err && (
            <div role="alert" className="font-semibold text-bad">
              {err}
            </div>
          )}
          <Button className="w-full" disabled={code.trim().length < 6 || !name.trim() || busy} onClick={() => void go()}>
            {busy ? 'Ansluter…' : 'Gå med i familjen'}
          </Button>
        </Card>
      </div>
    </div>
  );
}

function FeedView({ me, onBack, go }: { me: string; onBack: () => void; go: (v: View) => void }) {
  const { feed, error, reload, more } = useFeed(true);
  const waiting = useLiveQuery(() => db.outbox.toArray(), []) ?? [];
  const [photo, setPhoto] = useState<string | null>(null);
  const [pick, setPick] = useState(false);
  return (
    <div className="pb-28">
      <Header
        title="Familj"
        onBack={onBack}
        right={
          <button className="min-h-11 px-2 font-semibold text-accent" onClick={() => go({ name: 'inst' })}>
            Inställningar
          </button>
        }
      />
      <div className="space-y-4 p-4">
        {error && (
          <Card className="flex items-center justify-between gap-3">
            <span className="font-semibold">Kunde inte hämta just nu</span>
            <Button kind="soft" className="shrink-0" onClick={reload}>
              Försök igen
            </Button>
          </Card>
        )}
        {feed && (
          <Card className="grid grid-cols-4 gap-1 !px-2 text-center">
            {feed.members.map((m) => (
              <button key={m.user_id} onClick={() => go({ name: 'profil', id: m.user_id })} className="flex min-w-0 flex-col items-center gap-1">
                <Avatar name={m.name} color={m.color} />
                <span className="w-full truncate text-xs text-mute">{m.name}</span>
                <span className="font-bold">{feed.week[m.user_id] ?? 0} pass</span>
              </button>
            ))}
          </Card>
        )}
        <Button className="w-full" onClick={() => setPick(true)}>
          Dela ett pass
        </Button>
        {waiting.map((o) => (
          <Card key={o.id} className="text-mute">
            <b className="text-ink">{o.title}</b> delas så fort det finns nät.
          </Card>
        ))}
        {feed?.posts.map((p) => {
          const m = feed.members.find((x) => x.user_id === p.user_id);
          return m && <PostCard key={p.id} p={p} m={m} members={feed.members} me={me} reload={reload} onPhoto={setPhoto} onPerson={() => go({ name: 'profil', id: m.user_id })} />;
        })}
        {feed && !feed.posts.length && <Card className="text-mute">Inget delat än. Dela ditt senaste pass så är du först.</Card>}
        {!feed && !error && <Card className="text-mute">Hämtar…</Card>}
        {feed?.more && (
          <Button kind="ghost" className="w-full" onClick={more}>
            Visa fler
          </Button>
        )}
      </div>
      {photo && <FullPhoto path={photo} onClose={() => setPhoto(null)} />}
      <PickSheet open={pick} onClose={() => setPick(false)} />
    </div>
  );
}

/** Välj bland de senaste passen, även de från klockan. */
function PickSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const items = useLiveQuery(async () => {
    const shared = new Set((await db.handled.toArray()).filter((h) => h.postId).map((h) => h.id));
    return (await recentItems()).map((x) => ({ ...x, shared: shared.has(x.id) }));
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title="Dela ett pass">
      <div className="space-y-2">
        {items?.map((x) => (
          <button
            key={x.id}
            disabled={x.shared}
            onClick={() => {
              onClose();
              openShare(x);
            }}
            className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-panel2 px-4 py-3 text-left disabled:opacity-50"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{x.title}</span>
              <span className="block truncate text-sm text-mute">{[dayText(x.stats.date), statsText(x.stats)].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="shrink-0 text-sm font-semibold text-accent">{x.shared ? 'Delat' : 'Välj'}</span>
          </button>
        ))}
        {items && !items.length && <div className="text-mute">Inga gjorda pass de senaste sju dagarna.</div>}
      </div>
    </Sheet>
  );
}

function facts(p: Post): [string, string][] {
  const { km, meters, minutes, sets, exercises } = p.stats;
  const out: [string, string][] = [];
  if (km) out.push([`${num(km)} km`, 'distans']);
  if (meters) out.push([`${thousands(meters)} m`, 'distans']);
  if (minutes && (km || meters || sets)) out.push([clock(minutes), 'tid']);
  if (km && minutes) out.push([pace(minutes, km), 'min/km']);
  if (exercises) out.push([String(exercises), 'övningar']);
  if (sets) out.push([String(sets), 'set']);
  return out;
}

function PostCard({ p, m, members, me, reload, onPhoto, onPerson }: { p: Post; m: Member; members: Feed['members']; me: string; reload: () => void; onPhoto: (path: string) => void; onPerson: () => void }) {
  const [pick, setPick] = useState(false);
  const [menu, setMenu] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const f = facts(p);
  const act = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch {
      toast('Det gick inte just nu. Försök igen.');
    }
    reload();
  };
  const all = REACTIONS.map((r) => ({ ...r, by: p.reactions.filter((x) => x.emoji === r.id) }));
  return (
    <Card className="overflow-hidden !p-0">
      <div className="flex items-center gap-2.5 px-4 pb-2.5 pt-3.5">
        <button className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={onPerson}>
          <Avatar name={m.name} color={m.color} />
          <span className="min-w-0">
            <span className="block truncate font-bold">
              {m.name} · {p.title}
            </span>
            <span className="block text-xs text-mute">{when(p.created_at)}</span>
          </span>
        </button>
        {!f.length && p.stats.minutes ? <span className="shrink-0 text-lg font-bold">{p.stats.minutes} min</span> : null}
        {p.user_id === me && (
          <button aria-label="Mer om inlägget" onClick={() => setMenu(true)} className="-mr-2 h-11 w-9 text-xl font-bold text-mute">
            ⋮
          </button>
        )}
      </div>
      {p.photos.length > 0 && (
        <div className="flex snap-x snap-mandatory overflow-x-auto">
          {p.photos.map((x) => (
            <Photo key={x} path={x} onClick={() => onPhoto(x)} alt={`Bild från ${m.name}s pass`} />
          ))}
        </div>
      )}
      <div className="space-y-2.5 px-4 pb-3.5 pt-1.5">
        {f.length > 0 && (
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {f.map(([v, l]) => (
              <div key={l}>
                <div className="text-xl font-bold">{v}</div>
                <div className="text-xs text-mute">{l}</div>
              </div>
            ))}
          </div>
        )}
        {p.stats.highlight && <div className="font-semibold text-accent">{p.stats.highlight}</div>}
        {p.text && <div className="break-words">{p.text}</div>}
        <div className="flex flex-wrap gap-2">
          {(pick ? all : all.filter((r) => r.by.length)).map((r) => {
            const mine = r.by.some((x) => x.user_id === me);
            return (
              <button
                key={r.id}
                aria-label={`${r.name}, ${r.by.length}`}
                title={r.by.map((x) => members.find((y) => y.user_id === x.user_id)?.name).join(', ')}
                aria-pressed={mine}
                onClick={() => {
                  setPick(false);
                  void act(() => react(p, r.id, me));
                }}
                className={`flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 font-bold ${r.cls} ${mine ? 'ring-2 ring-inset ring-current' : ''}`}
              >
                <r.Icon size={20} />
                {r.by.length || ''}
              </button>
            );
          })}
          <button aria-label={pick ? 'Stäng' : 'Reagera'} onClick={() => setPick(!pick)} className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-xl font-bold text-mute">
            {pick ? <Close size={18} /> : '+'}
          </button>
        </div>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const x = e.target.files?.[0];
          e.target.value = '';
          if (x) void act(() => addPhoto(p, x));
        }}
      />
      <Sheet open={menu} onClose={() => setMenu(false)} title="Ditt inlägg">
        <div className="space-y-2">
          {p.photos.length < 6 && (
            <Button
              kind="soft"
              className="w-full"
              onClick={() => {
                file.current?.click();
                setMenu(false);
              }}
            >
              Lägg till bild
            </Button>
          )}
          <Button
            kind="danger"
            className="w-full"
            onClick={async () => {
              setMenu(false);
              if (await ask('Ta bort inlägget för alla i familjen? Passet finns kvar i din egen logg.', { ok: 'Ta bort', danger: true })) void act(() => deletePost(p));
            }}
          >
            Ta bort inlägget
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}

function Photo({ path, onClick, alt }: { path: string; onClick: () => void; alt: string }) {
  const url = usePhotoUrl(path);
  return (
    <button onClick={onClick} aria-label="Visa bilden i helskärm" className="aspect-video w-full shrink-0 snap-center bg-panel2">
      {url && <img src={url} alt={alt} loading="lazy" className="h-full w-full object-cover" />}
    </button>
  );
}

function FullPhoto({ path, onClose }: { path: string; onClose: () => void }) {
  const url = usePhotoUrl(path);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black" role="dialog" aria-label="Bild" onClick={onClose}>
      {url && <img src={url} alt="Bild från passet" className="max-h-full max-w-full object-contain" style={{ touchAction: 'pinch-zoom' }} />}
      <button aria-label="Stäng" className="absolute right-4 top-[max(env(safe-area-inset-top),16px)] flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-white">
        <Close />
      </button>
    </div>,
    document.body,
  );
}

function Profile({ userId, onBack }: { userId: string; onBack: () => void }) {
  const m = useCachedFeed()?.members.find((x) => x.user_id === userId);
  const [d, setD] = useState<ProfileData | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    fetchProfile(userId).then(setD, () => setErr(true));
  }, [userId]);
  const tiles: [string, string][] = d ? [[`${num(d.runKm, 0)} km`, 'löpning'], [String(d.count), 'träningspass'], [`${num(d.minutes / 60, d.minutes < 600 ? 1 : 0)} h`, 'träning'], [`${num(d.longest)} km`, 'längsta löprunda']] : [];
  return (
    <div className="pb-28">
      <Header title={m?.name ?? 'Profil'} onBack={onBack} />
      <div className="space-y-4 p-4">
        {m && (
          <div className="flex flex-col items-center gap-2 text-center">
            <Avatar name={m.name} color={m.color} size={84} />
            {m.goal && <div className="text-mute">{m.goal}</div>}
          </div>
        )}
        {err && <Card className="font-semibold">Kunde inte hämta just nu</Card>}
        {d && (
          <>
            <h2 className="font-bold">I år</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {tiles.map(([v, l]) => (
                <Card key={l}>
                  <div className="text-2xl font-extrabold">{v}</div>
                  <div className="text-sm text-mute">{l}</div>
                </Card>
              ))}
            </div>
            <div className="text-sm text-mute">Räknat på pass som delats med familjen.</div>
            <h2 className="font-bold">Senaste passen</h2>
            <Card className="!py-1">
              {d.latest.map((p) => (
                <div key={p.id} className="flex justify-between gap-3 border-b border-line py-3 last:border-0">
                  <span className="truncate font-semibold">{p.title}</span>
                  <span className="shrink-0 text-sm text-mute">{[when(p.created_at, true), p.stats.km ? `${num(p.stats.km)} km` : p.stats.meters ? `${thousands(p.stats.meters)} m` : p.stats.minutes ? `${p.stats.minutes} min` : ''].filter(Boolean).join(' · ')}</span>
                </div>
              ))}
              {!d.latest.length && <div className="py-3 text-mute">Inget delat i år än.</div>}
            </Card>
          </>
        )}
      </div>
    </div>
  );
}

const PUSH_TEXT = {
  ok: 'Notiser är på',
  nekad: 'Notiser är avstängda för appen. Slå på dem i telefonens Inställningar → Notiser → Träning.',
  'stöds-inte': 'Öppna appen från ikonen på hemskärmen för att kunna få notiser (iOS 16.4 eller senare).',
  fel: 'Notiserna kunde inte slås på just nu.',
};

function Settings({ s, onBack }: { s: FamilySettings; onBack: () => void }) {
  const saved = useCachedFeed()?.members.find((m) => m.user_id === s.member?.userId)?.goal ?? '';
  const [name, setName] = useState(s.name);
  const [color, setColor] = useState(s.color);
  const [goal, setGoal] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="pb-28">
      <Header title="Familj" sub="Inställningar" onBack={onBack} />
      <div className="space-y-4 p-4">
        <Card className="space-y-4">
          <Field label="Ditt namn">
            <input className={inputCls} maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <ColorPicker value={color} onChange={setColor} />
          <Field label="Mål (syns i din profil)">
            <input className={inputCls} maxLength={80} placeholder={GOAL_HINT} value={goal ?? saved} onChange={(e) => setGoal(e.target.value)} />
          </Field>
          <Button
            className="w-full"
            disabled={!name.trim()}
            onClick={async () => {
              try {
                await updateMember({ name: name.trim(), color, ...(goal != null ? { goal: goal.trim() || null } : {}) });
                await saveSettings({ name: name.trim(), color });
                toast('Sparat');
                onBack();
              } catch (e) {
                toast((e as { code?: string }).code === '23505' ? 'Någon annan i familjen heter så redan' : 'Kunde inte spara just nu');
              }
            }}
          >
            Spara
          </Button>
        </Card>
        <Card>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold">Notiser {s.pushOn ? 'är på' : 'är av'}</div>
              <div className="text-sm text-mute">När någon delar ett pass eller reagerar på ditt</div>
            </div>
            <Button
              kind="soft"
              className="shrink-0"
              disabled={busy}
              onClick={async () => {
                setMsg('');
                setBusy(true);
                if (s.pushOn) await disablePush();
                else {
                  const r = await enablePush();
                  if (r !== 'ok') setMsg(PUSH_TEXT[r]);
                }
                setBusy(false);
              }}
            >
              {s.pushOn ? 'Stäng av' : 'Slå på'}
            </Button>
          </div>
          {msg && (
            <div role="alert" className="mt-2 font-semibold text-warn">
              {msg}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
