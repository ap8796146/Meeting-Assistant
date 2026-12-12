import { Checkbox } from '@/components/ui/Checkbox'
import { CHANGE_OP_LABELS, CHANGE_OP_STYLES } from '@/constants/documents'
import type { DocChange } from '@/types/documents'
import { cn } from '@/utils/cn'

interface ChangeCardProps {
  change: DocChange
  selected: boolean
  disabled: boolean
  onToggle: () => void
}

export function ChangeCard({ change, selected, disabled, onToggle }: ChangeCardProps) {
  const isInsert = change.op === 'insert_after'

  return (
    <label
      className={cn(
        'flex gap-3 rounded-xl border p-3 transition-colors',
        selected ? 'border-indigo-200 bg-indigo-50/40' : 'border-slate-200 bg-white opacity-70',
        disabled ? 'cursor-default' : 'cursor-pointer',
      )}
    >
      <Checkbox className="mt-0.5" checked={selected} disabled={disabled} onChange={onToggle} />

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
              CHANGE_OP_STYLES[change.op],
            )}
          >
            {CHANGE_OP_LABELS[change.op]}
          </span>
          <span className="font-mono text-xs text-slate-400">
            {isInsert ? `after ${change.block}` : change.block}
          </span>
        </div>

        {!isInsert && (
          <p
            className={cn(
              'text-sm whitespace-pre-wrap line-through',
              change.op === 'delete' ? 'text-red-700' : 'text-slate-500',
            )}
          >
            {change.old_text}
          </p>
        )}
        {change.op !== 'delete' && <p className="text-sm whitespace-pre-wrap text-emerald-800">{change.new_text}</p>}
        {change.reason && <p className="text-xs text-slate-500">Why: {change.reason}</p>}
      </div>
    </label>
  )
}
