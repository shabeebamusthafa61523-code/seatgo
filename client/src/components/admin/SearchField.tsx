import { useState, type FormEvent } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'

interface SearchFieldProps {
  label: string
  placeholder: string
  value?: string
  onSearch: (value: string) => void
}

export function SearchField({ label, placeholder, value = '', onSearch }: SearchFieldProps) {
  const [text, setText] = useState(value)

  function submit(event: FormEvent) {
    event.preventDefault()
    onSearch(text.trim())
  }

  return (
    <form role="search" onSubmit={submit} className="flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <TextField
          label={label}
          type="search"
          value={text}
          maxLength={80}
          placeholder={placeholder}
          onChange={(event) => {
            setText(event.target.value)
            // The clear button of the field shows everything again.
            if (!event.target.value) onSearch('')
          }}
        />
      </div>
      <Button type="submit" aria-label="Search">
        <Search className="size-5" aria-hidden />
      </Button>
    </form>
  )
}
