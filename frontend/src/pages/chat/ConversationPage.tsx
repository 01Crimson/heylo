import { ChevronLeft, Ellipsis, ImagePlus, MessageCircle, SendHorizontal, Video } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { FormError } from '@/components/forms';
import { Avatar } from '@/components/profile/Avatar';
import { ReportSheet } from '@/components/safety/ReportSheet';
import { Button, IconButton, Sheet, Spinner, StateView } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { useNow } from '@/hooks/useNow';
import { useProfile } from '@/hooks/useProfile';
import { block, mark, pairId, sendMessage, setMuted, watchMessages } from '@/services/social';
import { useCall } from '@/stores/call';
import { useSession } from '@/stores/session';
import { rememberRead, useSocial } from '@/stores/social';
import type { Message } from '@/types/social';
import { shortTime } from '@/utils/dates';
import { preparePostPhoto } from '@/utils/image';

export default function ConversationPage() {
  const { uid: other = '' } = useParams();
  const navigate = useNavigate();
  const me = useSession((s) => s.uid);
  const receipts = useSession((s) => s.account?.privacy.receipts ?? true);
  const callFriend = useCall((s) => s.callFriend);
  const profile = useProfile(other);
  const id = pairId(me, other);
  const conversation = useSocial((s) => s.conversations.find((c) => c.id === id));
  const friends = useSocial((s) => s.friendships.some((f) => f.other === other && f.state === 'accepted'));
  const [messages, setMessages] = useState<Message[]>([]);
  const [count, setCount] = useState(40);
  const [text, setText] = useState('');
  const [menu, setMenu] = useState<'more' | 'report' | null>(null);
  const { pending, error, setError, run } = useAction();
  const end = useRef<HTMLDivElement>(null);
  const lastTyping = useRef(0);
  const now = useNow(2000);
  const name = profile?.displayName ?? (profile === null ? 'Deleted account' : '');

  const cleared = conversation?.cleared[me] ?? 0;
  const exists = conversation !== undefined;
  useEffect(() => (exists ? watchMessages(id, cleared, count, setMessages) : undefined), [id, cleared, count, exists]);

  const newest = messages.at(-1)?.id;
  useEffect(() => void end.current?.scrollIntoView({ block: 'end' }), [newest]);

  // Opening the chat, or getting a message while it is open, counts as reading it.
  const lastAt = conversation?.lastAt ?? 0;
  const theirs = conversation?.lastFrom === other;
  useEffect(() => {
    if (!theirs || document.visibilityState !== 'visible') return;
    rememberRead(id);
    if (receipts) void mark(me, id, 'read');
  }, [id, lastAt, me, receipts, theirs]);

  const sendPhoto = (file: File) =>
    void run(async () => sendMessage(me, other, '', await preparePostPhoto(file)));
  const send = () => {
    const value = text.trim();
    if (!value) return;
    void run(async () => {
      await sendMessage(me, other, value);
      setText('');
    });
  };
  const mine = messages.findLast((m) => m.from === me);
  const state = !mine || !conversation ? '' : receipts && (conversation.read[other] ?? 0) >= mine.at ? 'Read' : (conversation.delivered[other] ?? 0) >= mine.at ? 'Delivered' : 'Sent';
  const typedAt = conversation?.typing[other] ?? 0;
  // Their message arriving means they stopped typing.
  const typing = now - typedAt < 6000 && !(theirs && lastAt >= typedAt);

  return (
    <div className="mx-auto flex h-[calc(100dvh-var(--safe-t)-var(--safe-b)-var(--nav-h)-3.25rem)] max-w-xl flex-col md:h-[calc(100dvh-4.5rem)]">
      <header className="flex items-center gap-3 pb-3">
        <IconButton icon={ChevronLeft} label="Back" onClick={() => void navigate('/messages')} />
        <Link to={`/people/${other}`} aria-label={`See ${name}’s profile`} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full">
          <Avatar photo={profile?.photo ?? ''} name={name} size={38} />
          <h1 className="min-w-0 truncate text-[1.125rem] font-bold">{name}</h1>
        </Link>
        {friends && <IconButton icon={Video} label="Video call" onClick={() => void callFriend(other)} />}
        <IconButton icon={Ellipsis} label="More" onClick={() => setMenu('more')} />
      </header>

      <div className="flex-1 space-y-1.5 overflow-y-auto overscroll-contain py-2" aria-live="polite">
        {messages.length >= count && (
          <div className="text-center">
            <Button variant="plain" onClick={() => setCount(count + 40)}>Show earlier messages</Button>
          </div>
        )}
        {messages.length === 0 && (
          <StateView icon={MessageCircle} title={`Say hi to ${name || 'your friend'}`}>Only the two of you can read this chat.</StateView>
        )}
        {messages.map((m, i) => (
          <div key={m.id} className={m.from === me ? 'text-right' : ''}>
            <MessageBubble chat={id} message={m} mine={m.from === me} canReact={friends} name={name} onError={setError} />
            {(m.id === mine?.id || i === messages.length - 1) && (
              <p className="text-note px-2 text-ink-3">
                {shortTime(m.at)}{m.id === mine?.id && ` · ${state}`}
              </p>
            )}
          </div>
        ))}
        {typing && <p className="px-2 text-ink-2">{name} is typing…</p>}
        <div ref={end} />
      </div>

      <FormError>{error}</FormError>
      {friends ? (
        <form className="flex items-end gap-2 pt-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <label title="Send a photo" className={`grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-fill text-link has-focus-visible:outline-2 has-focus-visible:outline-[var(--focus)] ${pending ? 'opacity-50' : ''}`}>
            {pending ? <Spinner /> : <ImagePlus size={20} aria-hidden="true" />}
            <input
              type="file"
              accept="image/*"
              aria-label="Send a photo"
              className="sr-only"
              disabled={pending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) sendPhoto(file);
              }}
            />
          </label>
          <textarea
            aria-label="Message"
            rows={1}
            maxLength={1000}
            placeholder="Message"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (exists && Date.now() - lastTyping.current > 5000) {
                lastTyping.current = Date.now();
                void mark(me, id, 'typing');
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            className="field-sizing-content max-h-32 min-h-12 min-w-0 flex-1 resize-none rounded-3xl border border-line bg-fill px-4 py-3 text-base"
          />
          <button type="submit" aria-label="Send" disabled={pending || !text.trim()} className="cta grid size-12 shrink-0 place-items-center rounded-full disabled:opacity-50">
            <SendHorizontal size={19} aria-hidden="true" />
          </button>
        </form>
      ) : (
        <p className="rounded-2xl bg-fill px-4 py-3 text-center text-ink-2">You can only message people who are your friends.</p>
      )}

      <Sheet open={menu === 'more'} onClose={() => setMenu(null)} title={name}>
        <div className="flex flex-col gap-3">
          {conversation && (
            <>
              <Button size="lg" onClick={() => void run(async () => { await setMuted(me, id, !conversation.muted[me]); setMenu(null); })}>
                {conversation.muted[me] ? 'Unmute' : 'Mute notifications'}
              </Button>
              <Button size="lg" variant="danger" onClick={() => void run(async () => { await mark(me, id, 'cleared'); void navigate('/messages'); })}>
                Delete chat for me
              </Button>
            </>
          )}
          {friends && <Button size="lg" variant="danger" onClick={() => setMenu('report')}>Report</Button>}
          <Button size="lg" variant="danger" onClick={() => void run(async () => { await block(me, other, name); void navigate('/messages'); })}>
            Block
          </Button>
        </div>
      </Sheet>
      <ReportSheet
        open={menu === 'report'}
        onClose={() => setMenu(null)}
        uid={other}
        name={name}
        callId=""
        messages={messages.map((m) => `${m.from === me ? 'Me' : 'Them'}: ${m.photo ? '[photo] ' : ''}${m.text}`)}
        onDone={() => setMenu(null)}
      />
    </div>
  );
}
