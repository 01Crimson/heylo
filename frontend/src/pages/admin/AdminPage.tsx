import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { Form, FormError, SelectField } from '@/components/forms';
import { Gallery } from '@/components/posts/Gallery';
import { ProfileCard } from '@/components/profile/ProfileCard';
import { Button, Chip, SegmentedControl, Skeleton, TextField } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { useProfile } from '@/hooks/useProfile';
import { PageHeader } from '@/layouts/PageHeader';
import {
  answerAppeal, assignReport, lookUp, myRole, openAppeals, openReports, recentAudit, removeRole, resolveReport,
  restore, setRole, statistics, suspend, type AppealRow, type AuditRow, type Person, type ReportRow, type Role,
} from '@/services/admin';
import { deleteComment, findPost, removeAsStaff } from '@/services/posts';
import { useSession } from '@/stores/session';
import type { Post } from '@/types/post';
import { REPORT_CATEGORIES } from '@/types/social';

type Tab = 'overview' | 'reports' | 'appeals' | 'people' | 'log';
const when = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const categoryName = (value: string) => REPORT_CATEGORIES.find((c) => c.value === value)?.label ?? value;

function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const { error, run } = useAction();
  const reload = useCallback(() => run(async () => setData(await load())), [run, load]);
  useEffect(() => void reload(), [reload]);
  return { data, error, reload };
}

function Name({ uid }: { uid: string }) {
  const profile = useProfile(uid);
  return <>{profile ? `@${profile.username}` : profile === null ? 'deleted account' : '…'}</>;
}

export default function AdminPage() {
  const me = useSession((s) => s.uid);
  const [role, setRoleState] = useState<Role | null | undefined>();
  const [tab, setTab] = useState<Tab>('overview');
  useEffect(() => void myRole(me).then(setRoleState).catch(() => setRoleState(null)), [me]);
  if (role === undefined) return <Skeleton className="h-40 rounded-3xl!" />;
  if (role === null) return <Navigate to="/home" replace />;
  return (
    <>
      <PageHeader title="Moderation" back="/settings" />
      <div className="mb-6 overflow-x-auto">
        <div className="min-w-[34rem]">
          <SegmentedControl
            label="Section"
            value={tab}
            options={[
              { value: 'overview', label: 'Overview' }, { value: 'reports', label: 'Reports' },
              { value: 'appeals', label: 'Appeals' }, { value: 'people', label: 'People' }, { value: 'log', label: 'Log' },
            ]}
            onChange={setTab}
          />
        </div>
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'reports' && <Reports me={me} role={role} />}
      {tab === 'appeals' && <Appeals me={me} />}
      {tab === 'people' && <People me={me} role={role} />}
      {tab === 'log' && <Log />}
    </>
  );
}

function Overview() {
  const { data, error, reload } = useLoad(statistics);
  return (
    <>
      <FormError>{error}</FormError>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 md:grid-cols-4">
        {(data ?? []).map(({ label, value }) => (
          <div key={label} className="border-t border-line pt-3">
            <dt className="text-note text-ink-2">{label}</dt>
            <dd className="text-[1.5rem] font-bold tracking-[-0.02em] tabular-nums">{value}</dd>
          </div>
        ))}
        {!data && !error && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-2xl!" />)}
      </dl>
      <Button className="mt-7" onClick={() => void reload()}>Refresh</Button>
    </>
  );
}

function PenaltyForm({ me, uid, role, onDone }: { me: string; uid: string; role: Role; onDone: () => void }) {
  const [length, setLength] = useState('1');
  const [reason, setReason] = useState('');
  const { pending, error, run } = useAction();
  return (
    <Form onSubmit={() => void run(async () => { await suspend(me, uid, length === 'ban' ? null : Number(length), reason.trim()); onDone(); })}>
      <SelectField
        label="Penalty"
        value={length}
        onChange={setLength}
        options={[
          { value: '1', label: 'Suspend for 1 day' }, { value: '7', label: 'Suspend for 7 days' }, { value: '30', label: 'Suspend for 30 days' },
          ...(role === 'administrator' ? [{ value: 'ban', label: 'Ban permanently' }] : []),
        ]}
      />
      <TextField label="Reason, shown to the person" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      <FormError>{error}</FormError>
      <Button type="submit" variant="danger" loading={pending} disabled={reason.trim().length < 3}>Apply</Button>
    </Form>
  );
}

function Reports({ me, role }: { me: string; role: Role }) {
  const { data, error, reload } = useLoad(openReports);
  const [category, setCategory] = useState('');
  const counts = new Map<string, Set<string>>();
  for (const r of data ?? []) counts.set(r.against, (counts.get(r.against) ?? new Set()).add(r.from));
  // Safety first, then people reported by several others, then the oldest.
  const urgent = (r: ReportRow) => (['underage', 'threats'].includes(r.category) ? 100 : 0) + (counts.get(r.against)?.size ?? 0);
  const shown = (data ?? []).filter((r) => !category || r.category === category).sort((a, b) => urgent(b) - urgent(a) || a.at - b.at);
  return (
    <div className="space-y-5">
      <SelectField label="Category" placeholder="All" options={REPORT_CATEGORIES} value={category} onChange={setCategory} />
      <FormError>{error}</FormError>
      {data && shown.length === 0 && <p className="text-ink-2">No open reports.</p>}
      {shown.map((r) => <ReportCard key={r.id} report={r} me={me} role={role} reporters={counts.get(r.against)?.size ?? 1} onDone={() => void reload()} />)}
    </div>
  );
}

function ReportCard({ report: r, me, role, reporters, onDone }: { report: ReportRow; me: string; role: Role; reporters: number; onDone: () => void }) {
  const [decision, setDecision] = useState('');
  const [penalty, setPenalty] = useState(false);
  const { pending, error, run } = useAction();
  return (
    <article className="glass space-y-4 rounded-3xl p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-headline mr-auto">{categoryName(r.category)}</h2>
        {reporters > 1 && <Chip className="text-warn!">Reported by {reporters} people</Chip>}
        {r.assignedTo && <Chip>Taken by <Name uid={r.assignedTo} /></Chip>}
      </div>
      <p className="text-ink-2"><Name uid={r.from} /> reported <strong className="text-ink"><Name uid={r.against} /></strong> on {when(r.at)}{r.comment ? ' for a comment' : r.post ? ' for a post' : r.callId ? ' after a call' : ''}.</p>
      {r.comment ? <ReportedComment report={r} me={me} /> : r.post && <ReportedPost report={r} me={me} />}
      {r.details && <p className="break-words whitespace-pre-wrap">{r.details}</p>}
      {!r.post && r.messages.length > 0 && (
        <details>
          <summary className="cursor-pointer font-medium">Chat messages ({r.messages.length})</summary>
          <p className="text-note mt-1 text-ink-3">Sent by the person reporting. They can’t be independently confirmed.</p>
          <ul className="mt-2 space-y-1 text-ink-2">{r.messages.map((m, i) => <li key={i} className="break-words">{m}</li>)}</ul>
        </details>
      )}
      {penalty && <PenaltyForm me={me} uid={r.against} role={role} onDone={() => setPenalty(false)} />}
      <FormError>{error}</FormError>
      <TextField label="Decision note" maxLength={500} value={decision} onChange={(e) => setDecision(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {!r.assignedTo && <Button loading={pending} onClick={() => void run(async () => { await assignReport(me, r, me); onDone(); })}>Take it</Button>}
        {!penalty && <Button variant="danger" onClick={() => setPenalty(true)}>Suspend or ban</Button>}
        <Button variant="primary" loading={pending} disabled={decision.trim().length < 3} onClick={() => void run(async () => { await resolveReport(me, r, decision.trim()); onDone(); })}>Resolve</Button>
      </div>
    </article>
  );
}

function ReportedPost({ report: r, me }: { report: ReportRow; me: string }) {
  const [post, setPost] = useState<Post | null | undefined>();
  const { pending, error, run } = useAction();
  const { callId, against, post: place } = r;
  useEffect(() => {
    void findPost({ id: callId, author: against, audience: place === 'feed' ? 'everyone' : 'friends' })
      .then(setPost)
      .catch(() => setPost(null));
  }, [callId, against, place]);
  if (post === undefined) return <Skeleton className="h-24 rounded-3xl!" />;
  if (post === null) return <p className="text-ink-2">The post is gone.</p>;
  return (
    <div className="space-y-3 rounded-3xl border border-line p-4">
      <p className="text-note text-ink-2">{post.audience === 'everyone' ? 'Public post' : 'Friends-only post'} · {post.flags} {post.flags === 1 ? 'report' : 'reports'}</p>
      {post.text && <p className="break-words whitespace-pre-wrap">{post.text}</p>}
      {post.media.length > 0 && (
        <details>
          <summary className="cursor-pointer font-medium">Show photos and videos ({post.media.length})</summary>
          <Gallery post={post} className="mt-3 max-w-xs" />
        </details>
      )}
      <FormError>{error}</FormError>
      <Button variant="danger" loading={pending} onClick={() => void run(async () => { await removeAsStaff(me, post, categoryName(r.category)); setPost(null); })}>Remove post</Button>
    </div>
  );
}

function ReportedComment({ report: r, me }: { report: ReportRow; me: string }) {
  const [gone, setGone] = useState(false);
  const { pending, error, run } = useAction();
  const text = r.messages[0] ?? '';
  const remove = async () => {
    const post = await findPost({ id: r.callId, author: r.owner ?? '', audience: r.post === 'feed' ? 'everyone' : 'friends' });
    if (post) await deleteComment(me, post, { id: r.comment ?? '', author: r.against, text, at: 0 }, true);
    setGone(true);
  };
  return (
    <div className="space-y-3 rounded-3xl border border-line p-4">
      <p className="break-words whitespace-pre-wrap">{text}</p>
      <FormError>{error}</FormError>
      {gone ? <p className="text-ink-2">The comment is gone.</p> : <Button variant="danger" loading={pending} onClick={() => void run(remove)}>Remove comment</Button>}
    </div>
  );
}

function Appeals({ me }: { me: string }) {
  const { data, error, reload } = useLoad(openAppeals);
  return (
    <div className="space-y-5">
      <FormError>{error}</FormError>
      {data?.length === 0 && <p className="text-ink-2">No open appeals.</p>}
      {data?.map((a) => <AppealCard key={a.uid} appeal={a} me={me} onDone={() => void reload()} />)}
    </div>
  );
}

function AppealCard({ appeal: a, me, onDone }: { appeal: AppealRow; me: string; onDone: () => void }) {
  const [answer, setAnswer] = useState('');
  const { pending, error, run } = useAction();
  const decide = (accepted: boolean) => void run(async () => { await answerAppeal(me, a.uid, accepted, answer.trim()); onDone(); });
  return (
    <article className="glass space-y-4 rounded-3xl p-5">
      <h2 className="text-headline"><Name uid={a.uid} /></h2>
      <p className="break-words whitespace-pre-wrap">{a.text}</p>
      <TextField label="Answer, shown to the person" maxLength={1000} value={answer} onChange={(e) => setAnswer(e.target.value)} />
      <FormError>{error}</FormError>
      <div className="flex gap-2">
        <Button loading={pending} disabled={answer.trim().length < 3} onClick={() => decide(false)}>Keep the penalty</Button>
        <Button variant="primary" loading={pending} disabled={answer.trim().length < 3} onClick={() => decide(true)}>Restore account</Button>
      </div>
    </article>
  );
}

function LogList({ rows }: { rows: AuditRow[] }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((r) => (
        <li key={r.id} className="py-3">
          <p><Name uid={r.by} /> · <strong>{r.action}</strong> · <Name uid={r.target} /></p>
          <p className="text-note break-words text-ink-2">{when(r.at)}{r.note && ` · ${r.note}`}</p>
        </li>
      ))}
    </ul>
  );
}

function Log() {
  const { data, error } = useLoad(recentAudit);
  return <><FormError>{error}</FormError>{data && (data.length > 0 ? <LogList rows={data} /> : <p className="text-ink-2">Nothing yet.</p>)}</>;
}

function People({ me, role }: { me: string; role: Role }) {
  const [name, setName] = useState('');
  const [person, setPerson] = useState<Person | null>(null);
  const { pending, error, run } = useAction();
  const find = () => run(async () => setPerson(await lookUp(name)));
  const after = (action: () => Promise<unknown>) => void run(async () => { await action(); setPerson(await lookUp(name)); });
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="space-y-5">
        <Form onSubmit={() => void find()}>
          <TextField label="Username" autoCapitalize="none" value={name} onChange={(e) => setName(e.target.value)} />
          <FormError>{error}</FormError>
          <Button type="submit" variant="primary" loading={pending} disabled={!name.trim()}>Find</Button>
        </Form>
        {person && <ProfileCard profile={person.profile} />}
      </div>
      {person && (
        <div className="space-y-7">
          {person.ban ? (
            <section className="space-y-3">
              <h2 className="text-headline">{person.ban.permanent ? 'Banned' : `Suspended until ${when(person.ban.until)}`}</h2>
              <p className="text-ink-2">{person.ban.reason}</p>
              {person.uid !== me && <Button loading={pending} onClick={() => after(() => restore(me, person.uid, 'Restored by a moderator'))}>Restore account</Button>}
            </section>
          ) : (
            person.uid !== me && <PenaltyForm key={person.uid} me={me} uid={person.uid} role={role} onDone={() => void find()} />
          )}
          {role === 'administrator' && person.uid !== me && (
            <section className="space-y-3">
              <h2 className="text-headline">Role: {person.role ?? 'user'}</h2>
              <div className="flex flex-wrap gap-2">
                {person.role !== 'moderator' && <Button onClick={() => after(() => setRole(me, person.uid, 'moderator'))}>Make moderator</Button>}
                {person.role !== 'administrator' && <Button onClick={() => after(() => setRole(me, person.uid, 'administrator'))}>Make administrator</Button>}
                {person.role && <Button variant="danger" onClick={() => after(() => removeRole(me, person.uid))}>Remove role</Button>}
              </div>
            </section>
          )}
          <section>
            <h2 className="text-headline">Reports ({person.reports.length})</h2>
            <ul className="mt-2 space-y-1 text-ink-2">{person.reports.map((r) => <li key={r.id}>{when(r.at)} · {categoryName(r.category)} · {r.state}{r.decision && ` · ${r.decision}`}</li>)}</ul>
          </section>
          <section><h2 className="text-headline">History</h2>{person.history.length > 0 ? <LogList rows={person.history} /> : <p className="mt-2 text-ink-2">Nothing yet.</p>}</section>
        </div>
      )}
    </div>
  );
}
