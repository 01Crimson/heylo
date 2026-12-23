import { ChevronRight, type LucideIcon } from 'lucide-react';
import { Children, useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Switch } from './Switch';

/** iOS-style grouped list. */
export function ListGroup({ title, note, children }: { title?: string; note?: string; children: ReactNode }) {
  return (
    <section>
      {title && <h2 className="mb-2 px-4 text-[0.9375rem] font-semibold text-ink-2">{title}</h2>}
      <ul className="glass overflow-hidden rounded-3xl">
        {Children.toArray(children).map((child, index) => (
          <li key={index} className="[&+li]:border-t [&+li]:border-line">
            {child}
          </li>
        ))}
      </ul>
      {note && <p className="text-note mt-2 px-4 text-ink-3">{note}</p>}
    </section>
  );
}

interface RowProps {
  icon?: LucideIcon;
  label: string;
  detail?: string;
}

const rowClass = 'flex min-h-14 w-full items-center gap-3.5 px-4 py-2.5 text-left';

function RowText({ icon: Icon, label, detail, id }: RowProps & { id?: string }) {
  return (
    <>
      {Icon && <Icon size={20} className="shrink-0 text-ink-2" aria-hidden="true" />}
      <span className="min-w-0 flex-1">
        <span id={id} className="block font-medium">
          {label}
        </span>
        {detail && (
          <span id={id && `${id}-detail`} className="text-note block text-ink-3">
            {detail}
          </span>
        )}
      </span>
    </>
  );
}

export function LinkRow({ to, ...text }: RowProps & { to: string }) {
  return (
    <Link to={to} className={`${rowClass} -outline-offset-2 active:bg-fill`}>
      <RowText {...text} />
      <ChevronRight size={18} className="text-ink-3" aria-hidden="true" />
    </Link>
  );
}

export function ActionRow({ onPress, ...text }: RowProps & { onPress: () => void }) {
  return (
    <button type="button" onClick={onPress} className={`${rowClass} -outline-offset-2 active:bg-fill`}>
      <RowText {...text} />
      <ChevronRight size={18} className="text-ink-3" aria-hidden="true" />
    </button>
  );
}

export function SwitchRow({
  checked,
  onChange,
  ...text
}: RowProps & { checked: boolean; onChange: (checked: boolean) => void }) {
  const id = useId();
  return (
    <div className={rowClass}>
      <RowText {...text} id={id} />
      <Switch
        checked={checked}
        onChange={onChange}
        labelledBy={id}
        describedBy={text.detail && `${id}-detail`}
      />
    </div>
  );
}

export function ValueRow({ value, ...text }: RowProps & { value: ReactNode }) {
  return (
    <div className={rowClass}>
      <RowText {...text} />
      <span className="shrink-0 text-[0.9375rem] text-ink-2">{value}</span>
    </div>
  );
}
