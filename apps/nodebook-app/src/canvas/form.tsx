/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { Point } from '@nodebook/react/layout'

export interface FormField {
  name: string
  label: string
  value?: string
  placeholder?: string
  suggestions?: string[]
  /** Number of suggestions that are shown as buttons */
  chips?: number
  /** Turns the field into a choice */
  options?: { value: string; label: string }[]
  /** Shows the field only for some values of the other fields */
  when?: (values: Record<string, string>) => boolean
}

interface FormProps {
  title: string
  fields: FormField[]
  submitLabel: string
  note?: string
  danger?: boolean
  at?: Point
  onSubmit: (values: Record<string, string>) => void
  onCancel: () => void
}

export const Form: React.FC<FormProps> = ({
  title,
  fields,
  submitLabel,
  note,
  danger,
  at,
  onSubmit,
  onCancel
}) => {
  const id = useId()
  const element = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.name, f.value ?? '']))
  )
  const [position, setPosition] = useState<Point>()
  const set = (name: string, value: string) => setValues((old) => ({ ...old, [name]: value }))
  const shown = fields.filter((f) => f.when?.(values) ?? true)
  const isComplete = shown.every((f) => values[f.name].trim() !== '')

  useLayoutEffect(() => {
    const own = element.current!
    const parent = own.parentElement!
    const limit = (value: number, max: number) => Math.max(8, Math.min(value, max - 8))
    setPosition({
      x: limit(
        at ? at.x + 12 : (parent.clientWidth - own.offsetWidth) / 2,
        parent.clientWidth - own.offsetWidth
      ),
      y: limit(at ? at.y + 12 : 64, parent.clientHeight - own.offsetHeight)
    })
  }, [at])
  // Hidden fields can't be focused, so this has to wait for the position
  const isPlaced = position !== undefined
  useEffect(() => {
    if (!isPlaced) return
    const first = element.current!.querySelector<HTMLElement>(
      'input[type=text], button[type=submit]'
    )
    first?.focus()
    if (first instanceof HTMLInputElement) first.select()
  }, [isPlaced])

  return (
    <form
      ref={element}
      className='form'
      style={position ? { left: position.x, top: position.y } : { visibility: 'hidden' }}
      onSubmit={(e) => {
        e.preventDefault()
        if (isComplete) onSubmit(values)
      }}>
      <h2>{title}</h2>
      {note && <p>{note}</p>}
      {shown.map((f) =>
        f.options ? (
          <fieldset key={f.name}>
            <legend>{f.label}</legend>
            {f.options.map((o) => (
              <label key={o.value}>
                <input
                  type='radio'
                  name={f.name}
                  checked={values[f.name] === o.value}
                  onChange={() => set(f.name, o.value)}
                />{' '}
                {o.label}
              </label>
            ))}
          </fieldset>
        ) : (
          <div key={f.name} className='field'>
            <label htmlFor={id + f.name}>{f.label}</label>
            <input
              id={id + f.name}
              type='text'
              autoComplete='off'
              value={values[f.name]}
              placeholder={f.placeholder}
              list={f.suggestions && id + f.name + 'list'}
              onChange={(e) => set(f.name, e.target.value)}
            />
            {f.suggestions && (
              <datalist id={id + f.name + 'list'}>
                {f.suggestions.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            )}
            {f.chips && (
              <div className='chips'>
                {f.suggestions?.slice(0, f.chips).map((s) => (
                  <button
                    key={s}
                    type='button'
                    onClick={() => {
                      set(f.name, s)
                      // So that Enter submits the form instead of pressing this button again
                      document.getElementById(id + f.name)?.focus()
                    }}>
                    {s.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      )}
      <div className='row'>
        <button type='submit' className={danger ? 'danger' : 'primary'} disabled={!isComplete}>
          {submitLabel}
        </button>
        <button type='button' onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
