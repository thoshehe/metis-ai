import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MetisShell, Card, Button } from '../../components/metis';
import { api } from '../../lib/api';
import type { DaySchedule, ScheduleBlock, Task, UserPreferences } from '../../types';
import { usePageTitle } from '../../hooks/metis';

interface FixedClass { id: string; title: string; startTime: string; endTime: string }

export function AccountSchedule({ userId, timezone, week }: { userId: string; timezone: string; week: boolean }) {
  const title = week ? 'Plan' : 'Today';
  usePageTitle(title);
  const range = week ? 'week' : 'today';
  const query = useQuery({
    queryKey: ['schedule', userId, range, timezone],
    queryFn: async () => {
      const schedule = await api.get<{days: DaySchedule[]; bounds: {start: string; end: string}}>('/schedule?range=' + range);
      const params = new URLSearchParams({startDate: schedule.bounds.start, endDate: schedule.bounds.end});
      const classes = await api.get<FixedClass[]>('/calendar/events?' + params);
      const [tasks, prefs] = await Promise.all([api.get<Task[]>('/tasks?limit=100'), api.get<UserPreferences>('/users/me/preferences')]);
      return { days: schedule.days, classes, tasks, prefs };
    },
  });
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  async function act(action: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    try { setFeedback(await action()); await Promise.all(['schedule','goals','tasks','reflection'].map(key=>client.invalidateQueries({queryKey:[key]}))); }
    catch (e) { setFeedback(e instanceof Error ? e.message : 'Could not apply change.'); }
    finally { setBusy(false); }
  }
  function sessionActions(b: ScheduleBlock) {
    if (!b.taskId || b.status !== 'PLANNED') return null;
    return <div className="w-full space-y-2"><form className="flex flex-wrap gap-2" onSubmit={e=>{
      e.preventDefault();
      const minutes = new FormData(e.currentTarget).get('minutes');
      void act(async()=>{ await api.patch('/tasks/'+b.taskId+'/complete',{scheduleBlockId:b.id,...(minutes && {actualDurationMinutes:Number(minutes)})}); return 'Completion recorded.'; });
    }}><label>Actual minutes (optional) <input type="number" min="1" max="1440" name="minutes" className="w-20 border rounded-lg p-1"/></label>
      <Button disabled={busy} type="submit">Complete session</Button></form>
      {!b.isLocked && query.data?.prefs.autonomyLevel !== 'MANUAL' && <Button disabled={busy} variant="secondary" onClick={()=>void act(async()=>{
        const res = await api.post<{unscheduledTasks:{taskId:string;remainingMinutes:number}[];scheduleBlocks:ScheduleBlock[]}>('/planner/replan',{trigger:'MISSED_TASK',scheduleBlockId:b.id,startDate:new Date().toISOString()});
        const gap = res.unscheduledTasks.find(t=>t.taskId === b.taskId);
        const replacement=res.scheduleBlocks.find(item=>item.taskId===b.taskId && item.status==='PLANNED');
        return gap ? gap.remainingMinutes+' minutes unplaced.' : replacement ? 'Replacement scheduled '+new Date(replacement.startTime).toLocaleString() : 'No replacement was placed.';
      })}>Confirm missed session and repair</Button>}
    </div>;
  }
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year:'numeric', month:'2-digit', day:'2-digit' });
  const time = new Intl.DateTimeFormat(undefined, {timeZone: timezone, hour:'numeric', minute:'2-digit'});
  return <MetisShell><div className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-[28px] leading-9 font-semibold">{title}</h1>
      <Link className="rounded-lg bg-black px-4 py-2 text-white" to="/new-task">+ New task</Link></header>
    <p className="text-sm">{timezone} · <Link className="underline" to="/settings">Manage hours and classes</Link></p>
    {query.isPending && <p role="status">Loading schedule…</p>}
    {query.isError && <p role="alert">Could not load your schedule. <Button onClick={() => void query.refetch()}>Retry</Button></p>}
    {query.data?.days.map(day => {
      const blocks = [...day.blocks, ...query.data.classes.filter(c => date.format(new Date(c.startTime)) <= day.date && date.format(new Date(+new Date(c.endTime)-1)) >= day.date)]
        .sort((a,b) => a.startTime.localeCompare(b.startTime));
      return <Card key={day.date} className="space-y-3 p-5"><h2 className="font-semibold">{day.date}</h2>
        {blocks.length === 0 && <p>No sessions scheduled.</p>}
        {blocks.map(b => <div key={b.id} className="flex flex-wrap justify-between gap-2 border-t py-2"><span>{b.title || 'Study session'} · {'status' in b ? b.status : 'Class'}</span><span className="font-mono">{time.format(new Date(b.startTime))} – {time.format(new Date(b.endTime))}</span>{'status' in b && sessionActions(b as ScheduleBlock)}</div>)}
      </Card>;
    })}
    <p role="status">{feedback}</p>
    {week && query.data && <Card className="p-5 space-y-3"><h2 className="font-semibold">Tasks awaiting placement</h2>
      {query.data.tasks.filter(t=>t.status==='PENDING').map(t=><div key={t.id}><p>{t.title} · {t.estimatedDurationMinutes} minutes</p>
        {query.data.prefs.autonomyLevel !== 'MANUAL' && <Button disabled={busy} onClick={()=>void act(async()=>{
          const result=await api.post<{createdBlocks:ScheduleBlock[];unscheduledTasks:{remainingMinutes:number}[]}>('/planner/generate',{taskIds:[t.id],startDate:new Date().toISOString(),endDate:t.deadline || t.dueDate || new Date(Date.now()+7*86400000).toISOString()});
          return result.unscheduledTasks.length ? result.unscheduledTasks[0].remainingMinutes+' minutes unplaced.' : result.createdBlocks.length+' sessions scheduled.';
        })}>Schedule {t.title}</Button>}</div>)}</Card>}
  </div></MetisShell>;
}
