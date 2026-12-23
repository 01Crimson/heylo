import { useState } from 'react';
import { Checkbox, Form, FormError, SelectField } from '@/components/forms';
import { Button, Sheet } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { report } from '@/services/safety';
import { block } from '@/services/social';
import { useSession } from '@/stores/session';
import { REPORT_CATEGORIES } from '@/types/social';

interface ReportSheetProps {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
  uid: string;
  name: string;
  callId: string;
  messages: string[];
}

export function ReportSheet({ open, onClose, ...rest }: ReportSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={`Report ${rest.name}`}>
      <ReportForm {...rest} />
    </Sheet>
  );
}

function ReportForm({ uid, name, callId, messages, onDone }: Omit<ReportSheetProps, 'open' | 'onClose'>) {
  const me = useSession((s) => s.uid);
  const [category, setCategory] = useState('');
  const [details, setDetails] = useState('');
  const [share, setShare] = useState(true);
  const [alsoBlock, setAlsoBlock] = useState(true);
  const { pending, error, run } = useAction();

  return (
    <Form
      onSubmit={() =>
        void run(async () => {
          await report({ me, against: uid, category, details, callId, messages: share ? messages : [] });
          if (alsoBlock) await block(me, uid, name);
          onDone();
        })
      }
    >
      <SelectField
        label="What happened?"
        placeholder="Choose"
        options={REPORT_CATEGORIES}
        value={category}
        onChange={setCategory}
      />
      <div>
        <label htmlFor="report-details" className="mb-1.5 block text-[0.875rem] font-medium text-ink-2">
          Details (optional)
        </label>
        <textarea
          id="report-details"
          rows={3}
          maxLength={1000}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          className="w-full resize-none rounded-2xl border border-line bg-fill px-4 py-3 text-base"
        />
      </div>
      {messages.length > 0 && (
        <Checkbox checked={share} onChange={(event) => setShare(event.target.checked)}>
          Send the last {Math.min(20, messages.length)} chat messages to our moderators
        </Checkbox>
      )}
      <Checkbox checked={alsoBlock} onChange={(event) => setAlsoBlock(event.target.checked)}>
        Block {name} too
      </Checkbox>
      <p className="text-note text-ink-3">
        Video and audio are never recorded, so they can’t be included. {name} isn’t told who
        reported them. Reports are deleted 180 days after they are resolved.
      </p>
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" block variant="danger" loading={pending} disabled={!category}>
        Send report
      </Button>
    </Form>
  );
}
