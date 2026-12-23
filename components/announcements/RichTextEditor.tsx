'use client'

import React, { useEffect, useRef } from 'react'
import { Bold, Italic, List, ListOrdered, Quote, Link2, Heading2 } from 'lucide-react'
import { isSafeHttpUrl, sanitizeHtml } from '@/lib/sanitizeHtml'

type Props = { value: string; onChange: (html: string) => void; placeholder?: string }

/** Minimal rich-text editor (headings, bold/italic, lists, quote, links). Output is sanitised before it is emitted. */
export function RichTextEditor({ value, onChange, placeholder }: Props) {
    const ref = useRef<HTMLDivElement>(null)

    useEffect(() => {
        // Only push external value changes in; never clobber the caret while typing.
        if (ref.current && sanitizeHtml(ref.current.innerHTML) !== sanitizeHtml(value)) {
            ref.current.innerHTML = sanitizeHtml(value)
        }
    }, [value])

    const emit = () => ref.current && onChange(sanitizeHtml(ref.current.innerHTML))
    const exec = (cmd: string, arg?: string) => {
        ref.current?.focus()
        document.execCommand(cmd, false, arg)
        emit()
    }
    const addLink = () => {
        const url = window.prompt('Link URL (http or https)')
        if (url && isSafeHttpUrl(url)) exec('createLink', url)
    }

    const btn = 'rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900'
    return (
        <div className="rounded-md border border-input bg-white focus-within:ring-2 focus-within:ring-ring/50">
            <div className="flex gap-1 border-b border-slate-100 p-1.5" role="toolbar" aria-label="Formatting">
                <button type="button" aria-label="Heading" className={btn} onClick={() => exec('formatBlock', 'h2')}><Heading2 className="h-4 w-4" /></button>
                <button type="button" aria-label="Bold" className={btn} onClick={() => exec('bold')}><Bold className="h-4 w-4" /></button>
                <button type="button" aria-label="Italic" className={btn} onClick={() => exec('italic')}><Italic className="h-4 w-4" /></button>
                <button type="button" aria-label="Bulleted list" className={btn} onClick={() => exec('insertUnorderedList')}><List className="h-4 w-4" /></button>
                <button type="button" aria-label="Numbered list" className={btn} onClick={() => exec('insertOrderedList')}><ListOrdered className="h-4 w-4" /></button>
                <button type="button" aria-label="Block quote" className={btn} onClick={() => exec('formatBlock', 'blockquote')}><Quote className="h-4 w-4" /></button>
                <button type="button" aria-label="Link" className={btn} onClick={addLink}><Link2 className="h-4 w-4" /></button>
            </div>
            <div
                ref={ref}
                contentEditable
                suppressContentEditableWarning
                role="textbox"
                aria-multiline="true"
                aria-label="Announcement message"
                data-placeholder={placeholder}
                className="min-h-[140px] px-3 py-2 text-sm text-slate-800 outline-none empty:before:text-slate-300 empty:before:content-[attr(data-placeholder)]"
                onInput={emit}
                onBlur={emit}
            />
        </div>
    )
}
