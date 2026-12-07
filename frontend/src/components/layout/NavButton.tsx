import type { NavItem } from '@/constants/navigation'
import { cn } from '@/utils/cn'

interface NavButtonProps {
  item: NavItem
  active: boolean
  onClick: () => void
}

export function NavButton({ item, active, onClick }: NavButtonProps) {
  const Icon = item.icon

  return (
    <button
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
        active ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800/60 hover:text-white',
      )}
    >
      <Icon className="h-5 w-5" />
      {item.label}
    </button>
  )
}
