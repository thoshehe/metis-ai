import { useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Button } from '../../components/metis/ui/Button';
import { Card } from '../../components/metis/ui/Card';

interface ClassEvent { id: string; title: string; startTime: string; endTime: string; eventType: string }

export function ClassSchedule({ userId }: { userId: string }) {
  const client = useQueryClient();
  const key = ['calendar', 'events', userId];
  const events = useQuery({ queryKey: key, queryFn: () => api.get<ClassEvent[]>('/calendar/events') });
  const [error, setError] = useState('');
  const save = useMutation({ mutationFn: (event: Omit<ClassEvent, 'id'>) => api.post('/calendar/events', event),
    onSuccess: () => client.invalidateQueries({ queryKey: key }) });
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    const title = String(values.get('title')).trim();
    const start = new Date(String(values.get('start')));
    const end = new Date(String(values.get('end')));
    if (!title || !(end > start)) { setError('Enter a class name and an end time after the start.'); return; }
    setError('');
    try {
      await save.mutateAsync({ title, startTime: start.toISOString(), endTime: end.toISOString(), eventType: 'FIXED_EVENT' });
      form.reset();
    } catch { setError('Could not save the class. Try again.'); }
  }
  return <Card className="p-6 space-y-4"><h2 className="font-semibold">Fixed classes</h2>
    <form onSubmit={submit} className="grid gap-3">
      <p>Enter times in {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p>
      {(['title', 'start', 'end'] as const).map((name, i) => <label className="grid gap-1" key={name}>
        {['Class name', 'Class starts', 'Class ends'][i]}<input required name={name} type={i ? 'datetime-local' : 'text'} className="rounded-lg border border-metis-control p-2" /></label>)}
      <Button type="submit" disabled={save.isPending}>Add class</Button>
      {error && <p role="alert">{error}</p>}
    </form>
    {events.isError && <p role="alert">Could not load classes.</p>}
    <ul>{events.data?.filter(item => item.eventType === 'FIXED_EVENT').map(item => <li key={item.id}>{item.title} · {new Date(item.startTime).toLocaleString()} – {new Date(item.endTime).toLocaleTimeString()}</li>)}</ul>
  </Card>;
}
