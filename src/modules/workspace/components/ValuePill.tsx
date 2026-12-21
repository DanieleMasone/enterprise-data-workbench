import type { FieldOption } from '../model';

/** Renders the shared visual label for a categorical workspace field. */
export function ValuePill({ option }: { readonly option: FieldOption }) {
  return <span className={`value-pill value-pill-${option.tone}`}>{option.label}</span>;
}
