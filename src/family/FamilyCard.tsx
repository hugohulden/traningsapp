import { useLiveQuery } from 'dexie-react-hooks';
import { Button, Card } from '../ui/ui';
import { addDays, today } from '../lib/dates';
import { recentItems } from './app';
import { useCachedFeed } from './feed';
import { statsText, when } from './format';
import { Avatar } from './parts';
import { openShare } from './Share';
import { db, useFamilySettings } from './store';

/** På Idag: senaste nytt från familjen, och ett nytt pass från klockan som går att dela. Tomt tills man är med. */
export function FamilyCard({ onOpen }: { onOpen: () => void }) {
  const s = useFamilySettings();
  const feed = useCachedFeed();
  const item = useLiveQuery(async () => {
    const handled = new Set(await db.handled.toCollection().primaryKeys());
    return (await recentItems()).find((x) => x.stats.date >= addDays(today(), -1) && !handled.has(x.id));
  }, []);
  if (!s?.member) return null;
  const p = feed?.posts.find((x) => x.user_id !== s.member!.userId);
  const m = p && feed!.members.find((x) => x.user_id === p.user_id);
  return (
    <Card className="space-y-3">
      <button onClick={onOpen} className="flex min-h-11 w-full items-center gap-3 text-left">
        {m && <Avatar name={m.name} color={m.color} />}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{m ? `${m.name} körde ${p.title}` : 'Familjen'}</span>
          <span className="block truncate text-sm text-mute">{m ? [statsText(p.stats), when(p.created_at)].filter(Boolean).join(' · ') : 'Inget nytt än'}</span>
        </span>
        <span className="text-2xl text-mute" aria-hidden>
          ›
        </span>
      </button>
      {item && (
        <div className="flex items-center gap-3 border-t border-line pt-3">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{item.title}</span>
            <span className="block truncate text-sm text-mute">{statsText(item.stats)}</span>
          </span>
          <Button kind="soft" className="shrink-0" onClick={() => openShare(item)}>
            Dela
          </Button>
        </div>
      )}
    </Card>
  );
}
