import { PIPELINE_STEPS } from '@/constants/status'
import type { MeetingStatus } from '@/types/api'
import { cn } from '@/utils/cn'

// Three-segment bar: Transcribe → Extract → Index
export function PipelineProgress({ status }: { status: MeetingStatus }) {
  const current = PIPELINE_STEPS.findIndex((step) => step.status === status) // -1 = not started yet

  return (
    <div className="mt-4 flex gap-1.5">
      {PIPELINE_STEPS.map((step, index) => (
        <div key={step.status} className="flex-1">
          <div
            className={cn(
              'h-1.5 rounded-full',
              index < current && 'bg-emerald-500',
              index === current && 'animate-pulse bg-indigo-500',
              index > current && 'bg-slate-200',
            )}
          />
          <p
            className={cn(
              'mt-1.5 text-xs',
              index === current ? 'font-medium text-indigo-600' : 'text-slate-400',
            )}
          >
            {step.label}
          </p>
        </div>
      ))}
    </div>
  )
}
