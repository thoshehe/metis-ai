import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MetisShell, Card, Button } from '../../components/metis';
import { useAuth } from '../../hooks/useAuth';
import { useAssistant } from '../../hooks/useAssistant';
import { api } from '../../lib/api';

export function AccountNivi() {
  const chat = useAssistant();
  const { user } = useAuth();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  return <MetisShell isChatPage><div className="space-y-4 max-w-[720px]"><h1 className="text-[28px] leading-9 font-semibold">Nivi</h1>
    <label>Conversation <select disabled={chat.isSending || chat.isConfirmingProposal} className="max-w-full rounded-lg border p-2" value={chat.activeSessionId || ''} onChange={e=>{chat.setPendingProposal(null);setError('');chat.setSelectedSessionId(e.target.value);}}>
      {chat.sessions.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
    <Button disabled={chat.isCreatingSession || chat.isSending || chat.isConfirmingProposal} onClick={()=>{chat.setPendingProposal(null);void chat.createSession('Planning session').catch(()=>setError('Could not start conversation.'));}}>New conversation</Button>
    {chat.sessionsError && <p role="alert">Could not load conversations.</p>}
    {chat.messages.map(m=><Card key={m.id} className="p-4"><h2 className="font-semibold">{m.sender==='user'?'You':'Nivi'}</h2><p className="whitespace-pre-wrap">{m.text}</p>
      {m.actionCard?.requiresConfirmation && m.actionCard.confirmationToken && <Button variant="secondary" onClick={()=>chat.setPendingProposal({
        id:m.actionCard!.proposalId || m.actionCard!.id,confirmationToken:m.actionCard!.confirmationToken!,actions:m.actionCard!.actions || [],title:m.actionCard!.title
      })}>Review proposal</Button>}</Card>)}
    {chat.pendingProposal && <Card className="p-4"><h2>Review proposed changes</h2><ul>{chat.pendingProposal.actions.map((a,i)=><li key={i} className="py-1">
        <p>{a.type.replace(/_/g, ' ').toLowerCase()} · {a.displaySummary?.title}</p>
        {a.displaySummary?.details?.estimatedDurationMinutes != null && <p>{a.displaySummary.details.estimatedDurationMinutes} minutes</p>}
        {a.displaySummary?.details?.dueDate && <p>Due {new Date(a.displaySummary.details.dueDate).toLocaleString(undefined, {
          timeZone: user?.timezone || 'UTC', dateStyle: 'medium', timeStyle: 'short',
        })} ({user?.timezone || 'UTC'})</p>}
      </li>)}</ul>
      <Button disabled={chat.isConfirmingProposal} onClick={()=>void chat.confirmProposal(chat.pendingProposal!.id,chat.pendingProposal!.confirmationToken).catch(()=>setError('Could not confirm proposal.'))}>Confirm changes</Button>
      <Button disabled={chat.isConfirmingProposal} onClick={()=>void chat.cancelProposal(chat.pendingProposal!.id).catch(()=>setError('Could not cancel proposal.'))}>Cancel</Button></Card>}
    <p role="status">{chat.streamingMessage || chat.streamingStatus}</p>
    <form className="grid gap-2" onSubmit={async e=>{e.preventDefault();if (!draft.trim()) return;setError('');try{await chat.sendMessage({message:draft,sessionId:chat.activeSessionId});setDraft('');}catch{setError('Message could not be delivered. Check the conversation before retrying.');}}}>
      <label htmlFor="ask-nivi">Message Nivi</label><textarea required id="ask-nivi" className="rounded-lg border p-3" value={draft} onChange={e=>setDraft(e.target.value)}/><Button disabled={chat.isSending} type="submit">Send</Button>
    </form>{error && <p role="alert">{error}</p>}</div></MetisShell>;
}

export function AccountReflection({learned,userId}:{learned:boolean;userId:string}) {
  const query=useQuery({queryKey:['reflection',userId,'weekly'],queryFn:()=>api.get<{eligibleBlocksCount:number;completedBlocksCount:number;measuredTaskCount:number;durationAccuracy:number}>('/reflection/weekly')});
  const result=query.data;
  return <MetisShell><div className="space-y-5"><h1 className="text-[28px] leading-9 font-semibold">{learned?'What Metis learned':'Stats'}</h1>
    {query.isPending && <p role="status">Loading weekly reflection…</p>}
    {query.isError && <p role="alert">Could not load reflection. <Button onClick={()=>void query.refetch()}>Retry</Button></p>}
    {result && <Card className="p-5 space-y-2"><h2 className="font-semibold">This week</h2><p>{result.completedBlocksCount} of {result.eligibleBlocksCount} sessions completed.</p>
      <p>{result.measuredTaskCount} measured tasks.</p><p>{result.measuredTaskCount<6?'Insufficient data for a duration pattern.':'Median actual time was '+Math.round(result.durationAccuracy*100)+'% of the estimate.'}</p></Card>}
    <Link className="underline" to={learned?'/stats':'/learned'}>{learned?'View stats':'What Metis learned'}</Link></div></MetisShell>;
}
