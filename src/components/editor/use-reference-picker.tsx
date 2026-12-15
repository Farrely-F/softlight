import { useRef, useState, type ChangeEvent } from 'react'
import { toast } from 'sonner'
import { useEditorStore } from '../../store/editor-store'

/** Opens the file picker and stores the chosen photo as the look to copy. */
export function useReferencePicker() {
  const inputRef = useRef<HTMLInputElement>(null)
  const loadReference = useEditorStore((state) => state.loadReference)
  const [loading, setLoading] = useState(false)

  const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setLoading(true)
    const ok = await loadReference(file)
    setLoading(false)
    if (!ok) toast.error(useEditorStore.getState().error ?? 'That reference photo could not be opened.')
  }

  const input = <input ref={inputRef} type="file" accept="image/*,.heic,.heif" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onChange} />
  return { open: () => inputRef.current?.click(), input, loading }
}
