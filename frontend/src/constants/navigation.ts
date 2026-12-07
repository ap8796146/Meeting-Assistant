import { CalendarDays, ListChecks, MessageSquareText } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export const NAV_ITEMS = [
  { id: 'meetings', label: 'Meetings', icon: CalendarDays },
  { id: 'tasks', label: 'Tasks', icon: ListChecks },
  { id: 'ask', label: 'Ask', icon: MessageSquareText },
] as const satisfies readonly { id: string; label: string; icon: LucideIcon }[]

export type NavItem = (typeof NAV_ITEMS)[number]
export type TabId = NavItem['id']   // 'meetings' | 'tasks' | 'ask'
