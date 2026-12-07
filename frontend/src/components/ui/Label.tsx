import type { ComponentProps } from 'react'
import { cn } from '@/utils/cn'

export function Label({ className, ...props }: ComponentProps<'label'>) {
  return <label className={cn('mb-1.5 block text-sm font-medium text-slate-700', className)} {...props} />
}
