import { useState } from 'react'
import type { FormEvent } from 'react'
import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Label } from '@/components/ui/Label'
import { Spinner } from '@/components/ui/Spinner'
import { api } from '@/services/api'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'
import { todayISO } from '@/utils/format'
import { FileDropzone } from './FileDropzone'

type UploadMessage = { kind: 'success' | 'error'; text: string }

interface UploadCardProps {
  onUploaded: () => void
}

export function UploadCard({ onUploaded }: UploadCardProps) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(todayISO())
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<UploadMessage | null>(null)
  const [dropzoneKey, setDropzoneKey] = useState(0) // changing the key resets the dropzone

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!title.trim() || !file) {
      setMessage({ kind: 'error', text: 'Please add a title and choose an audio file.' })
      return
    }

    const form = new FormData()
    form.append('title', title.trim())
    if (date) form.append('meeting_date', date)
    form.append('file', file)

    setBusy(true)
    setMessage(null)
    try {
      const meeting = await api.uploadMeeting(form)
      setMessage({ kind: 'success', text: `Uploaded! Meeting #${meeting.id} is processing in the background.` })
      setTitle('')
      setFile(null)
      setDropzoneKey((k) => k + 1)
      onUploaded()
    } catch (error) {
      setMessage({ kind: 'error', text: `Upload failed: ${getErrorMessage(error)}` })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card
      title="Upload a meeting"
      description="Audio is processed on this machine: transcribed, summarised and indexed for search."
    >
      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <FileDropzone key={dropzoneKey} file={file} onFileChange={setFile} />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-2">
          <div>
            <Label htmlFor="meeting-title">Title</Label>
            <Input
              id="meeting-title"
              placeholder="e.g. Sprint planning"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="meeting-date">Meeting date</Label>
            <Input id="meeting-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>

          <Button type="submit" size="lg" disabled={busy} className="mt-auto w-full">
            {busy ? <Spinner /> : <Upload className="h-4 w-4" />}
            {busy ? 'Uploading…' : 'Upload & process'}
          </Button>

          {message && (
            <p className={cn('text-sm', message.kind === 'error' ? 'text-red-600' : 'text-emerald-700')}>
              {message.text}
            </p>
          )}
        </div>
      </form>
    </Card>
  )
}
