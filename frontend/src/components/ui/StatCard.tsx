import type { LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'

type Tone = 'indigo' | 'amber' | 'emerald' | 'red'

const TONE_CLASSES: Record<Tone, string> = {
  indigo: 'bg-indigo-50 text-indigo-600',
  amber: 'bg-amber-50 text-amber-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  red: 'bg-red-50 text-red-600',
}

interface StatCardProps {
  label: string
  value: number | string
  icon: LucideIcon
  tone?: Tone
}

export function StatCard({ label, value, icon: Icon, tone = 'indigo' }: StatCardProps) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className={cn('flex h-12 w-12 items-center justify-center rounded-xl', TONE_CLASSES[tone])}>
        <Icon className="h-6 w-6" />
      </div>
      <div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-2xl font-semibold text-slate-900">{value}</p>
      </div>
    </div>
  )
}
