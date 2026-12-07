import type { ReactNode } from 'react'
import type { NavProps } from '@/types/navigation'
import { MobileNav } from './MobileNav'
import { Sidebar } from './Sidebar'

interface AppShellProps extends NavProps {
  children: ReactNode
}

export function AppShell({ active, onChange, children }: AppShellProps) {
  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar active={active} onChange={onChange} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav active={active} onChange={onChange} />
        <main className="flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  )
}
