import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/services/api'
import type { ChatDocument } from '@/types/documents'
import { getErrorMessage } from '@/utils/errors'

// The document attached to the current chat (only one at a time, temporary)
export function useChatDocument() {
  const [attachedDoc, setAttachedDoc] = useState<ChatDocument | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const docRef = useRef<ChatDocument | null>(null)
  useEffect(() => {
    docRef.current = attachedDoc
  }, [attachedDoc])

  const forgetOnServer = (doc: ChatDocument | null) => {
    if (doc) void api.deleteDocument(doc.doc_id).catch(() => undefined)
  }

  const attach = useCallback(async (file: File) => {
    setUploading(true)
    setError(null)
    try {
      const uploaded = await api.uploadDocument(file)
      forgetOnServer(docRef.current)    // replacing a previous document
      setAttachedDoc(uploaded)
    } catch (e) {
      setError(`Could not attach the document: ${getErrorMessage(e)}`)
    } finally {
      setUploading(false)
    }
  }, [])

  const remove = useCallback(() => {
    forgetOnServer(docRef.current)
    setAttachedDoc(null)
    setError(null)
  }, [])

  return { attachedDoc, uploading, error, attach, remove }
}
