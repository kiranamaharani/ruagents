import { useState } from 'react';
import { useApp } from '../ctx';
import TaskCard from '../components/TaskCard';
import { Blob, Icon } from '../components/Art';
import { assigned, effStatus, isOverdue, sortTasks } from '../lib/derive';
import { flexOpen, todayList } from './Home';
import type { EffStatus } from '../lib/types';

type Seg = 'overdue' | 'today' | 'up' | 'done';

export default function Tasks() {
  const { tasks, brands, profiles, me, isOwner, day, open } = useApp();
  const [seg, setSeg] = useState<Seg>('today');
  const [brand, setBrand] = useState('all');
  const [person, setPerson] = useState('all');
  const [status, setStatus] = useState<'all' | EffStatus>('all');

  let scope = isOwner ? tasks : tasks.filter((t) => assigned(t, me!.id));
  if (brand !== 'all') scope = scope.filter((t) => (brand === 'internal' ? !t.brand_id : t.brand_id === brand));
  if (person.startsWith('p:')) scope = scope.filter((t) => assigned(t, person.slice(2)));
  if (person.startsWith('t:')) scope = scope.filter((t) => t.talent_id === person.slice(2));
  if (status !== 'all') scope = scope.filter((t) => effStatus(t, day) === status);

  const lists: Record<Seg, typeof tasks> = {
    overdue: scope.filter((t) => isOverdue(t, day)).sort(sortTasks),
    today: [...todayList(scope, day).sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || a.due_time.localeCompare(b.due_time)), ...flexOpen(scope, day).sort(sortTasks)],
    up: scope.filter((t) => t.date > day && t.status !== 'done').sort(sortTasks),
    done: scope.filter((t) => t.status === 'done' && t.date < day).sort(sortTasks).reverse().slice(0, 60)
  };
  const list = lists[seg];
  const usedBrands = brands.filter((b) => b.status !== 'deleted' && tasks.some((t) => t.brand_id === b.id && (isOwner || assigned(t, me!.id))));

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 className="h1">Tugas</h1>
        <button className="btn btn-lime" onClick={() => open({ kind: 'new', date: day })}><Icon name="plus" size={16} stroke={2.6} />Tugas custom</button>
      </div>
      <div className="seg">
        {([['overdue', `Overdue ${lists.overdue.length}`], ['today', 'Hari ini'], ['up', 'Upcoming'], ['done', 'Selesai']] as [Seg, string][]).map(([k, l]) => (
          <button key={k} className={seg === k ? 'on' : ''} onClick={() => setSeg(k)}>{l}</button>
        ))}
      </div>
      <div className="hscroll" style={{ margin: '0 -18px', padding: '0 18px 2px' }}>
        {[{ id: 'all', name: 'Semua brand', ink: '#3E2F59' }, ...usedBrands, ...(tasks.some((t) => !t.brand_id) ? [{ id: 'internal', name: 'Internal', ink: '#6E6384' }] : [])].map((b) => (
          <button key={b.id} className={'chip dark' + (brand === b.id ? ' on' : '')} onClick={() => setBrand(b.id)}>
            <span className="dot" style={{ background: brand === b.id ? 'var(--lime)' : b.ink }} />{b.name}
          </button>
        ))}
      </div>
      <div className="row wrap" style={{ gap: 6 }}>
        {isOwner && (
          <select className="input" style={{ width: 'auto', height: 38, fontSize: 13, flex: '1 1 150px' }} value={person} onChange={(e) => setPerson(e.target.value)} aria-label="Filter orang">
            <option value="all">Semua orang</option>
            {profiles.map((p) => <option key={'p' + p.id} value={'p:' + p.id}>Dikerjakan {p.name}</option>)}
            {profiles.map((p) => <option key={'t' + p.id} value={'t:' + p.id}>Talent: {p.name}</option>)}
          </select>
        )}
        <select className="input" style={{ width: 'auto', height: 38, fontSize: 13, flex: '1 1 150px' }} value={status} onChange={(e) => setStatus(e.target.value as any)} aria-label="Filter status">
          <option value="all">Semua status</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="ready">Ready</option>
          <option value="done">Done</option>
          <option value="overdue">Overdue</option>
        </select>
      </div>
      <div className="list tasks-grid">
        {list.map((t) => <TaskCard key={t.id} t={t} />)}
      </div>
      {list.length === 0 && (
        <div className="tile b8" style={{ background: 'var(--lime-soft)', textAlign: 'center', padding: 24 }}>
          <Blob size={64} closed />
          <div>{seg === 'overdue' ? 'Nggak ada yang telat!' : 'Kosong! Santai dulu.'}</div>
        </div>
      )}
    </div>
  );
}
