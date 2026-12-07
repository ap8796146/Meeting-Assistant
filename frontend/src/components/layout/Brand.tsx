import { Mic } from 'lucide-react'

export function Brand() {
  return (
    <div className="flex items-center gap-3 px-6 py-6">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 text-white">
        <Mic className="h-5 w-5" />
      </div>
      <div>
        <p className="text-base font-semibold text-white">Meeting Assistant</p>
        <p className="text-xs text-slate-400">Offline · Private · Local AI</p>
      </div>
    </div>
  )
}
