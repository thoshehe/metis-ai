import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { MetisShell, Card, Button } from '../../components/metis';
import { api } from '../../lib/api';

interface Draft { title: string; estimatedDurationMinutes: number; dependsOnIndices: number[] }
interface Placement { createdBlocks: { startTime: string; endTime: string }[]; unscheduledTasks: {remainingMinutes:number; details:string}[] }
export function AccountCreate({goal}: {goal:boolean}) {
  const client = useQueryClient();
  const [id, setId] = useState('');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [reviewed, setReviewed] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function perform(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError('');
    try { await operation(); } catch (e) { setError(e instanceof Error ? e.message : 'Request failed. Try again.'); }
    finally { setBusy(false); }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const title = String(data.get('title')).trim();
    const deadline = new Date(String(data.get('deadline'))).toISOString();
    await perform(async () => {
      if (goal) {
        let goalId = id;
        if (!goalId) { const result = await api.post<{goal:{id:string}}>('/goals',{title,targetDate:deadline}); goalId=result.goal.id; setId(goalId); }
        const result = await api.post<{tasks:Draft[]}>('/goals/'+goalId+'/decompose',{autoCreateTasks:false});
        setDrafts(result.tasks.map(t => ({...t, dependsOnIndices:t.dependsOnIndices || []})));
        await client.invalidateQueries({queryKey:['goals']});
      } else {
        let taskId = id;
        if (!taskId) {
          const task = await api.post<{id:string}>('/tasks',{title,deadline,estimatedDurationMinutes:Number(data.get('minutes'))});
          taskId=task.id; setId(taskId);
        }
        const result = await api.post<Placement>('/planner/generate',{taskIds:[taskId],startDate:new Date().toISOString(),endDate:deadline});
        setMessage([...result.createdBlocks.map(b=>'Scheduled '+new Date(b.startTime).toLocaleString()),
          ...result.unscheduledTasks.map(t=>t.remainingMinutes+' minutes unplaced. '+t.details)].join(' '));
        setSaved(true);
        await client.invalidateQueries({queryKey:['schedule']});
      }
    });
  }
  function update(index:number, change:Partial<Draft>) {
    setReviewed(false); setMessage(''); setDrafts(items=>items.map((item,i)=>i===index?{...item,...change}:item));
  }
  function review(confirm:boolean) {
    void perform(async () => {
      const result=await api.post<{feasibility:{status:string;workloadMinutes:number;availableCapacityMinutes:number}}>('/goals/'+id+'/review',{confirm,drafts});
      const f=result.feasibility;
      setMessage(confirm?'Reviewed tasks saved.':f.status+' · '+f.workloadMinutes+' minutes needed · '+f.availableCapacityMinutes+' available');
      setReviewed(true); setSaved(confirm);
      if(confirm) await client.invalidateQueries({queryKey:['goals']});
    });
  }
  return <MetisShell><div className="max-w-[720px] space-y-6"><h1 className="text-[28px] leading-9 font-semibold">{goal?'New goal':'New task'}</h1>
    <Card className="p-6 space-y-4">{!drafts.length && !saved && <form onSubmit={submit} className="grid gap-4">
      <label>Title<input className="block rounded-lg border p-2 w-full" required name="title" readOnly={!!id}/></label>
      <label>Deadline ({Intl.DateTimeFormat().resolvedOptions().timeZone})<input className="block rounded-lg border p-2" required type="datetime-local" name="deadline" readOnly={!!id}/></label>
      {!goal && <label>Estimated minutes<input className="block rounded-lg border p-2" required type="number" min="1" defaultValue="60" name="minutes" readOnly={!!id}/></label>}
      <Button disabled={busy} type="submit">{goal?'Review task breakdown':id?'Retry scheduling':'Create and schedule'}</Button>
    </form>}
    {!saved && drafts.map((draft,i)=><fieldset key={i} disabled={busy} className="grid gap-2 border-b pb-4">
      <legend>Task {i+1}</legend><label>Title<input className="block rounded-lg border p-2" value={draft.title} onChange={e=>update(i,{title:e.target.value})}/></label>
      <label>Estimated minutes<input className="block rounded-lg border p-2" type="number" min="1" value={draft.estimatedDurationMinutes} onChange={e=>update(i,{estimatedDurationMinutes:Number(e.target.value)})}/></label>
      <fieldset><legend>Prerequisites</legend>{drafts.map((other,j)=>i!==j && <label key={j} className="block"><input type="checkbox" checked={draft.dependsOnIndices.includes(j)} onChange={e=>update(i,{dependsOnIndices:e.target.checked?[...draft.dependsOnIndices,j]:draft.dependsOnIndices.filter(v=>v!==j)})}/> {other.title}</label>)}</fieldset>
    </fieldset>)}
    {!!drafts.length && !saved && <Button disabled={busy} onClick={()=>review(reviewed)}>{reviewed?'Confirm reviewed tasks':'Check feasibility'}</Button>}
    <p role="status">{message}</p>{error && <p role="alert">{error}</p>}
    <Link className="underline" to={goal?'/goals':'/plan'}>{saved?(goal?'View goals':'View plan'):'Cancel'}</Link>
    </Card></div></MetisShell>;
}
