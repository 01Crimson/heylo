import { Search } from 'lucide-react';
import { useId, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { Button, ChoiceChip, TextField } from '@/components/ui';

export function Form({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) {
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {children}
    </form>
  );
}

export function FormError({ children }: { children: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-2xl border border-bad/40 bg-bad/10 px-4 py-3 text-bad">
      {children}
    </p>
  );
}

export function Checkbox({ children, ...rest }: ComponentProps<'input'>) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem] text-ink-2">
      <input type="checkbox" className="size-5 shrink-0 accent-[var(--cta-from)]" {...rest} />
      <span>{children}</span>
    </label>
  );
}

interface SelectFieldProps extends Omit<ComponentProps<'select'>, 'onChange'> {
  label: string;
  options: readonly { value: string; label: string }[];
  placeholder?: string;
  onChange: (value: string) => void;
}

export function SelectField({ label, options, placeholder, onChange, ...rest }: SelectFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[0.875rem] font-medium text-ink-2">
        {label}
      </label>
      <select
        id={id}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-13 w-full rounded-2xl border border-line bg-fill px-4 text-base text-ink [&>option]:bg-[var(--glass-solid)]"
        {...rest}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface TagPickerProps {
  label: string;
  hint?: string;
  options: readonly (string | { value: string; label: string })[];
  selected: string[];
  onChange: (selected: string[]) => void;
  max: number;
  /** Adds a search box, for long lists. */
  searchable?: boolean;
  /** Lets people add an option of their own. */
  custom?: boolean;
}

export function TagPicker(props: TagPickerProps) {
  const { label, hint, selected, onChange, max, searchable, custom } = props;
  const [query, setQuery] = useState('');
  const options = props.options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  const known = new Set(options.map((o) => o.value));
  const all = [
    ...options,
    ...selected.filter((value) => !known.has(value)).map((value) => ({ value, label: value })),
  ];
  const wanted = query.trim().toLowerCase();
  const matches = all.filter((o) => o.label.toLowerCase().includes(wanted));
  // A long list starts short: what is chosen, then the first few.
  const shown =
    searchable && !wanted && all.length > 30
      ? [
          ...all.filter((o) => selected.includes(o.value)),
          ...all.filter((o) => !selected.includes(o.value)).slice(0, 8),
        ]
      : matches.slice(0, 40);
  const full = selected.length >= max;
  const own = query.trim().replace(/\s+/g, ' ').slice(0, 24);
  const canAdd = custom && own.length >= 2 && !all.some((o) => o.label.toLowerCase() === wanted);
  const add = () => {
    if (!canAdd || full) return;
    onChange([...selected, own]);
    setQuery('');
  };

  return (
    <fieldset>
      <legend className="text-headline mb-1">{label}</legend>
      <p className="text-note mb-3 text-ink-3">
        {hint ? `${hint} ` : ''}
        {selected.length} of {max} chosen.
      </p>
      {(searchable || custom) && (
        <div className="mb-3 flex items-end gap-2">
          <TextField
            className="flex-1"
            label={custom ? 'Search or add your own' : 'Search'}
            value={query}
            maxLength={40}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              add();
            }}
          />
          {canAdd && (
            <Button className="min-h-13" disabled={full} onClick={add}>
              Add
            </Button>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {shown.map(({ value, label: text }) => {
          const on = selected.includes(value);
          return (
            <ChoiceChip
              key={value}
              selected={on}
              disabled={!on && full}
              onChange={() =>
                onChange(on ? selected.filter((item) => item !== value) : [...selected, value])
              }
            >
              {text}
            </ChoiceChip>
          );
        })}
        {shown.length === 0 && !canAdd && (
          <p className="flex items-center gap-2 text-ink-3">
            <Search size={16} aria-hidden="true" /> Nothing matches “{query}”.
          </p>
        )}
      </div>
    </fieldset>
  );
}
