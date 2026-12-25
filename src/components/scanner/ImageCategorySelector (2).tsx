import { CATEGORIES, type Category } from './categories'

export function ImageCategorySelector({ value = 'normal', onChange, label = 'Category' }: {
  value?: Category; onChange: (c: Category) => void; label?: string
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Category)}
      className="min-h-9 w-full min-w-0 rounded-lg border border-line border-l-4 bg-surface px-1 text-xs font-medium text-ink"
      style={{ borderLeftColor: CATEGORIES[value].color }}>
      {Object.entries(CATEGORIES).map(([id, c]) => <option key={id} value={id}>{c.label}</option>)}
    </select>
  )
}
