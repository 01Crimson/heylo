import { Search, Video } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  Button,
  Chip,
  ChoiceChip,
  IconButton,
  SegmentedControl,
  Sheet,
  Skeleton,
  Spinner,
  StateView,
  TextField,
} from '@/components/ui';
import { PageHeader } from '@/layouts/PageHeader';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-headline mb-3">{title}</h2>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </section>
  );
}

const interests = ['Gaming', 'Anime', 'Music', 'K-Pop'];

/** Every reusable component in one place. This route exists in development builds only. */
export default function DesignSystemPage() {
  const [picked, setPicked] = useState(['Anime']);
  const [density, setDensity] = useState<'one' | 'two'>('one');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [username, setUsername] = useState('');
  const usernameError = /^[a-z0-9_]*$/.test(username)
    ? undefined
    : 'Use lowercase letters, numbers and underscores.';

  return (
    <>
      <PageHeader title="Design system" back="/settings" />
      <div className="grid gap-10 md:grid-cols-2">
        <Section title="Buttons">
          <Button variant="primary" size="lg" icon={Video} onClick={() => setSheetOpen(true)}>
            Open a sheet
          </Button>
          <Button onClick={() => setSheetOpen(true)}>Glass</Button>
          <Button variant="danger" onClick={() => setSheetOpen(true)}>
            Danger
          </Button>
          <Button variant="plain" onClick={() => setSheetOpen(true)}>
            Plain
          </Button>
          <IconButton icon={Search} label="Search" onClick={() => setSheetOpen(true)} />
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
        </Section>
        <Section title="Chips">
          <Chip>Read only</Chip>
          {interests.map((name) => (
            <ChoiceChip
              key={name}
              selected={picked.includes(name)}
              onChange={(on) =>
                setPicked(on ? [...picked, name] : picked.filter((item) => item !== name))
              }
            >
              {name}
            </ChoiceChip>
          ))}
        </Section>
        <Section title="Fields">
          <TextField
            className="w-full"
            label="Username"
            hint="Try typing a capital letter to see the error state."
            error={usernameError}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
          <TextField className="w-full" label="Password" type="password" autoComplete="off" />
        </Section>
        <Section title="Choice and loading">
          <div className="w-full">
            <SegmentedControl
              label="Example"
              value={density}
              options={[
                { value: 'one', label: 'One' },
                { value: 'two', label: 'Two' },
              ]}
              onChange={setDensity}
            />
          </div>
          <Spinner />
          <Skeleton className="h-4 w-40" />
        </Section>
      </div>
      <StateView icon={Search} title="Empty state">
        Says what is missing and, when there is one, offers the next step.
      </StateView>
      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Floating sheet">
        <p className="text-body mb-6 text-ink-2">Drag the handle down, tap outside or press Esc.</p>
        <Button block size="lg" onClick={() => setSheetOpen(false)}>
          Close
        </Button>
      </Sheet>
    </>
  );
}
