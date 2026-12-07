import { Mic } from 'lucide-react'
import { NAV_ITEMS } from '@/constants/navigation'
import type { NavProps } from '@/types/navigation'
import { cn } from '@/utils/cn'

// Shown only on small screens (the sidebar is hidden there)
export function MobileNav({ active, onChange }: NavProps) {
  return (
    <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-3 md:hidden">
      <Mic className="h-5 w-5 text-indigo-600" />
      <span className="font-semibold text-slate-900">Meeting Assistant</span>
      <nav className="ml-auto flex gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              aria-label={item.label}
              onClick={() => onChange(item.id)}
              className={cn(
                'rounded-lg p-2',
                item.id === active ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:bg-slate-100',
              )}
            >
              <Icon className="h-5 w-5" />
            </button>
          )
        })}
      </nav>
    </div>
  )
}
