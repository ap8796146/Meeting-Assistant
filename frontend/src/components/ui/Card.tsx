import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

interface CardProps {
  title?: string
  description?: string
  className?: string
  children: ReactNode
}

export function Card({ title, description, className, children }: CardProps) {
  return (
    <section className={cn('mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm', className)}>
      {(title || description) && (
        <div className="mb-5">
          {title && <h2 className="text-lg font-semibold text-slate-900">{title}</h2>}
          {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        </div>
      )}
      {children}
    </section>
  )
}
