import { useState } from 'react'
import type { DragEvent } from 'react'
import { Upload } from 'lucide-react'
import { ACCEPTED_AUDIO, ACCEPTED_AUDIO_LABEL } from '@/constants/config'
import { cn } from '@/utils/cn'
import { formatBytes } from '@/utils/format'

interface FileDropzoneProps {
  file: File | null
  onFileChange: (file: File | null) => void
}

export function FileDropzone({ file, onFileChange }: FileDropzoneProps) {
  const [dragging, setDragging] = useState(false)

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault() // required, otherwise the browser opens the file
    setDragging(true)
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setDragging(false)
    const dropped = event.dataTransfer.files[0]
    if (dropped) onFileChange(dropped)
  }

  return (
    <label
      onDragOver={handleDragOver}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        'flex h-full min-h-52 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors',
        dragging ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 hover:border-indigo-400 hover:bg-slate-50',
      )}
    >
      <input
        type="file"
        accept={ACCEPTED_AUDIO}
        className="sr-only"
        onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
      />
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
        <Upload className="h-6 w-6" />
      </div>

      {file ? (
        <>
          <p className="font-medium text-slate-900">{file.name}</p>
          <p className="text-sm text-slate-500">{formatBytes(file.size)} · click to choose another file</p>
        </>
      ) : (
        <>
          <p className="font-medium text-slate-900">Drop an audio file here, or click to browse</p>
          <p className="text-sm text-slate-500">{ACCEPTED_AUDIO_LABEL}</p>
        </>
      )}
    </label>
  )
}
