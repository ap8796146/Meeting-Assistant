import type { ComponentProps } from 'react'
import { cn } from '@/utils/cn'

export function Checkbox({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      {...props}
      type="checkbox"
      className={cn('h-5 w-5 shrink-0 cursor-pointer rounded border-slate-300 accent-indigo-600', className)}
    />
  )
}
