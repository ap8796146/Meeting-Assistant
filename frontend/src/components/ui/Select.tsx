import type { ComponentProps } from 'react'
import { cn } from '@/utils/cn'

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900',
        'focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none',
        className,
      )}
      {...props}
    />
  )
}
