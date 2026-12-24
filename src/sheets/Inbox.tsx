import { useApp } from '../ctx';
import { Sheet } from '../components/ui';
import { Avatar } from '../components/Art';
import { KIND_LABEL, assigned, isOverdue } from '../lib/derive';
import { relDay, tsDate, tsHM } from '../lib/date';
import { todayList } from '../screens/Home';
import PlanCard from '../components/PlanCard';
import { splitPlan } from '../lib/ai';

export default function Inbox() {
  const { messages, profiles, me, tasks, reminders, isOwner, day, close, ackMessage, open } = useApp();
  const now = new Date();
  const scope = isOwner ? tasks : tasks.filter((t) => assigned(t, me!.id));
  const today = todayList(scope, day);
  const done = today.filter((t) => t.status === 'done').length;
  const overdue = scope.filter((t) => isOverdue(t, day));
  const nextRem = reminders
    .filter((r) => (isOwner || r.person_id === me!.id) && !r.done && tsDate(r.remind_at) === day && new Date(r.remind_at) >= now)
    .sort((a, b) => a.remind_at.localeCompare(b.remind_at))[0];

  const inbox = messages.filter((m) => (m.to_id === me!.id || m.from_id === me!.id) && new Date(m.send_at) <= new Date(now.getTime() + 864e5 * 2)).sort((a, b) => b.send_at.localeCompare(a.send_at)).slice(0, 30);
  const rt = me!.reminder_times;

  return (
    <Sheet onClose={close}>
      <div className="fd" style={{ fontSize: 22 }}>Notifikasi</div>
      <div className="list" style={{ marginTop: 10 }}>
        {nextRem && (
          <div className="row" style={{ padding: 12, borderRadius: 18, background: 'var(--lime-soft)', alignItems: 'flex-start' }}>
            <span className="fd none" style={{ width: 34, height: 34, borderRadius: 12, background: 'var(--ink)', color: 'var(--lime)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>R</span>
            <div className="grow"><div className="b8" style={{ fontSize: 13 }}>Next: {KIND_LABEL[nextRem.kind]} jam {tsHM(nextRem.remind_at)}{isOwner && nextRem.person_id !== me!.id ? ' · ' + profiles.find((p) => p.id === nextRem.person_id)?.name : ''}</div><div className="small muted2" style={{ fontWeight: 600 }}>{tasks.find((t) => t.id === nextRem.task_id)?.title}</div></div>
          </div>
        )}
        {inbox.map((m) => {
          if (m.kind === 'plan') return <PlanCard key={m.id} m={m} />;
          const mine = m.from_id === me!.id;
          const p = profiles.find((x) => x.id === (mine ? m.to_id : m.from_id));
          const future = new Date(m.send_at) > now;
          return (
            <div key={m.id} className="row" style={{ padding: 12, borderRadius: 18, alignItems: 'flex-start', background: !mine && !m.acked_at ? 'var(--soft)' : '#fff', border: '1.5px solid var(--line)' }}>
              <Avatar who={mine ? me!.avatar : p?.avatar} size={34} />
              <div className="grow">
                <div className="b8" style={{ fontSize: 13 }}>{mine ? `Kamu → ${p?.name}` : `Reminder dari ${p?.name}`}{future ? ' · terjadwal' : ''}</div>
                <div className="small muted2" style={{ fontWeight: 600, whiteSpace: 'pre-wrap' }}>{splitPlan(m.body).text}</div>
                <div className="tiny b8 muted" style={{ marginTop: 2 }}>{relDay(tsDate(m.send_at))} {tsHM(m.send_at)}{m.acked_at ? ' · dibalas “Siap!”' : mine && !future ? ' · belum dibaca' : ''}</div>
              </div>
              {!mine && !m.acked_at && <button className="btn btn-ink btn-sm" onClick={() => ackMessage(m.id)}>Siap!</button>}
              {m.task_id && <button className="btn btn-ghost btn-sm" onClick={() => open({ kind: 'detail', id: m.task_id! })}>Buka</button>}
            </div>
          );
        })}
        {overdue.slice(0, 3).map((t) => (
          <button key={t.id} className="row link-btn" style={{ padding: 12, borderRadius: 18, background: '#FFF0F0', width: '100%' }} onClick={() => open({ kind: 'detail', id: t.id })}>
            <span className="fd none" style={{ width: 34, height: 34, borderRadius: 12, background: 'var(--ink)', color: 'var(--lime)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>R</span>
            <div className="grow"><div className="b8" style={{ fontSize: 13 }}>Overdue: {t.title}</div><div className="small muted2" style={{ fontWeight: 600 }}>Masih di list kamu, nggak dihapus</div></div>
          </button>
        ))}
        <div className="card" style={{ borderRadius: 18 }}>
          <div className="small b8">Ringkasan hari ini</div>
          <div className="small muted2" style={{ fontWeight: 600, marginTop: 2 }}>{done} dari {today.length} tugas beres · {overdue.length} overdue</div>
          <div className="tiny b8 muted" style={{ marginTop: 6 }}>
            Jadwal notifikasi kamu: {[['brief', 'Briefing'], ['start', 'Mulai'], ['check', 'Progress'], ['remain', 'Sisa tugas'], ['eod', 'Review']].filter(([k]) => (rt as any)[k]?.on).map(([k, l]) => `${l} ${(rt as any)[k].time}`).join(' · ')}
          </div>
        </div>
      </div>
      <button className="btn btn-ghost btn-block" style={{ marginTop: 12 }} onClick={() => open({ kind: 'profile' })}>Atur notifikasi & push</button>
    </Sheet>
  );
}
