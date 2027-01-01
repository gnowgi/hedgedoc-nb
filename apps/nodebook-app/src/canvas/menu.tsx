/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

export interface MenuItem {
  label: string
  hint?: string
  onSelect: () => void
  disabled?: boolean
  /** Makes the item a switch */
  checked?: boolean
}
export interface MenuGroup {
  title?: string
  items: MenuItem[]
}

interface MenuProps {
  label: string
  hint: string
  className?: string
  children: ReactNode
  groups: MenuGroup[]
}

export const Menu: React.FC<MenuProps> = ({ label, hint, className, children, groups }) => {
  const [isOpen, setIsOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return
    root.current?.querySelector<HTMLElement>('.menu-list button:not(:disabled)')?.focus()
    const closeOutside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside, true)
    return () => document.removeEventListener('pointerdown', closeOutside, true)
  }, [isOpen])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) return
    e.stopPropagation()
    if (e.key === 'Escape') {
      setIsOpen(false)
      opener.current?.focus()
    } else if (e.key === 'Tab') {
      setIsOpen(false)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const items = [
        ...root.current!.querySelectorAll<HTMLElement>('.menu-list button:not(:disabled)')
      ]
      const index =
        items.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)
      items[(index + items.length) % items.length]?.focus()
    }
  }

  return (
    <div className={`menu ${className ?? ''}`} ref={root} onKeyDown={onKeyDown} role='presentation'>
      <button
        ref={opener}
        aria-haspopup='menu'
        aria-expanded={isOpen}
        aria-label={label}
        title={hint}
        onClick={() => setIsOpen(!isOpen)}>
        {children}
      </button>
      {isOpen && (
        <div className='menu-list' role='menu' aria-label={label}>
          {groups.map((group, i) => (
            <div key={group.title ?? i} role='group' aria-label={group.title}>
              {group.title && <h3>{group.title}</h3>}
              {group.items.map((item) => (
                <button
                  key={item.label}
                  role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
                  aria-checked={item.checked}
                  title={item.hint}
                  disabled={item.disabled}
                  onClick={() => {
                    setIsOpen(false)
                    item.onSelect()
                  }}>
                  {item.checked !== undefined && (
                    <span aria-hidden='true'>{item.checked ? '☑' : '☐'}</span>
                  )}
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
