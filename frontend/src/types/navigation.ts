import type { TabId } from '@/constants/navigation'

// Shared props for every navigation component (sidebar, mobile bar, shell)
export interface NavProps {
  active: TabId
  onChange: (tab: TabId) => void
}
