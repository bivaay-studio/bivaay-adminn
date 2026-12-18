import { Icon } from './Icon';
export interface OptionRow {
  name: string;
  price: string;
}

export const parseOptions = (text = ''): OptionRow[] =>
  text.split('\n').filter((l) => l.trim()).map((l) => {
    const [name, price = ''] = l.split('=');
    return { name: name.trim(), price: price.trim() };
  });

export const serializeOptions = (rows: OptionRow[], mainPrice: string) =>
  rows.map((r, i) => `${r.name.trim()} = ${i ? r.price : mainPrice}`).join('\n');

export function optionsError(rows: OptionRow[], mainPrice: string): string {
  const names = rows.map((r) => r.name.trim().toLowerCase());
  if (names.some((n) => !n || n.includes('=') || n.startsWith('__'))) return 'Every size/option needs a name (without "=").';
  if (new Set(names).size !== names.length) return 'Two sizes/options have the same name.';
  if (rows.some((r, i) => !(Number.isInteger(Number(i ? r.price : mainPrice)) && Number(i ? r.price : mainPrice) > 0))) return 'Every size/option needs a whole price of ₹1 or more.';
  return serializeOptions(rows, mainPrice).length > 600 ? 'Too many sizes/options. Please remove some or shorten the names.' : '';
}

const PRESETS = ['Small', 'Medium', 'Large', '6 inch', '8 inch', '12 inch', 'Single', 'Pack of 2', 'Gift Set'];

interface Props {
  rows: OptionRow[];
  price: string;
  onRows: (rows: OptionRow[]) => void;
  onPrice: (price: string) => void;
}

export const OptionsEditor = ({ rows, price, onRows, onPrice }: Props) => {
  const edit = (i: number, patch: Partial<OptionRow>) => onRows(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const add = (name: string) => onRows([...rows, { name, price }]);
  const box = 'min-w-0 rounded-md border border-outline px-3 py-2';

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-label text-label-lg">Sizes and options (optional)</legend>
      <div className="flex flex-wrap gap-2">
        {PRESETS.filter((p) => !rows.some((r) => r.name === p)).map((p) => (
          <button key={p} type="button" onClick={() => add(p)} className="cursor-pointer rounded-full border border-outline px-3 py-1.5 font-label text-label-sm hover:border-primary">+ {p}</button>
        ))}
      </div>
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <input aria-label={`Option ${i + 1} name`} placeholder="Name" value={r.name} onChange={(e) => edit(i, { name: e.target.value })} className={`${box} flex-1`} />
          <input aria-label={`Option ${i + 1} price`} placeholder="₹ Price" type="number" min={1} value={i ? r.price : price} onChange={(e) => (i ? edit(i, { price: e.target.value }) : onPrice(e.target.value))} className={`${box} w-28`} />
          <button type="button" aria-label={`Remove option ${i + 1}`} onClick={() => onRows(rows.filter((_, n) => n !== i))} className="shrink-0 cursor-pointer text-red-600">
            <Icon name="delete" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => add('')} className="cursor-pointer self-start font-label text-label-lg text-primary underline">+ Add your own</button>
      {rows.length > 0 && <p className="font-body text-body-sm text-on-surface-muted">The first option always uses the main price.</p>}
    </fieldset>
  );
};
