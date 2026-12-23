interface AgeRangeProps {
  min: number;
  max: number;
  onChange: (min: number, max: number) => void;
}
const LOW = 18;
const HIGH = 99;

/** Two native sliders on one track, so keyboards and screen readers work as usual. */
export function AgeRange({ min, max, onChange }: AgeRangeProps) {
  const at = (value: number) => ((value - LOW) / (HIGH - LOW)) * 100;
  return (
    <fieldset>
      <legend className="text-headline mb-1">Age</legend>
      <output className="mb-3 block text-ink-2">{max >= HIGH ? `${min} and older` : `${min} to ${max}`}</output>
      <div className="range relative h-11">
        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-fill" />
        <span
          aria-hidden="true"
          className="cta absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full shadow-none!"
          style={{ left: `${at(min)}%`, right: `${100 - at(max)}%` }}
        />
        <input type="range" aria-label="Youngest" min={LOW} max={HIGH} value={min} onChange={(e) => onChange(Math.min(Number(e.target.value), max), max)} />
        <input type="range" aria-label="Oldest" min={LOW} max={HIGH} value={max} onChange={(e) => onChange(min, Math.max(Number(e.target.value), min))} />
      </div>
    </fieldset>
  );
}
