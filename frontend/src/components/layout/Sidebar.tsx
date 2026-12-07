import { NAV_ITEMS } from '@/constants/navigation'
import type { NavProps } from '@/types/navigation'
import { Brand } from './Brand'
import { HealthStatus } from './HealthStatus'
import { NavButton } from './NavButton'

export function Sidebar({ active, onChange }: NavProps) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col bg-slate-900 md:sticky md:top-0 md:flex md:h-screen">
      <Brand />
      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map((item) => (
          <NavButton
            key={item.id}
            item={item}
            active={item.id === active}
            onClick={() => onChange(item.id)}
          />
        ))}
      </nav>
      <div className="p-3">
        <HealthStatus />
      </div>
    </aside>
  )
}
