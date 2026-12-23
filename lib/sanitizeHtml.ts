// Defence-in-depth for announcement HTML. The API already sanitises on write; this allowlist guards rendering
// so a bad payload can never run script. Mirrors the contract: headings, paragraphs, emphasis, lists,
// block quotes and HTTP(S) links.
const ALLOWED_TAGS = new Set([
    'h1', 'h2', 'h3', 'h4', 'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'blockquote', 'a',
])
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math'])

export function isSafeHttpUrl(value: string): boolean {
    try {
        const u = new URL(value)
        return u.protocol === 'http:' || u.protocol === 'https:'
    } catch {
        return false
    }
}

export function sanitizeHtml(html: string | null | undefined): string {
    if (!html) return ''
    if (typeof DOMParser === 'undefined') return escapeText(html)
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
    const out = document.createElement('div')
    const walk = (src: Node, dst: Node) => {
        src.childNodes.forEach((node) => {
            if (node.nodeType === Node.TEXT_NODE) {
                dst.appendChild(document.createTextNode(node.textContent ?? ''))
                return
            }
            if (node.nodeType !== Node.ELEMENT_NODE) return
            const el = node as Element
            const tag = el.tagName.toLowerCase()
            if (DROP_WITH_CONTENT.has(tag)) return
            if (!ALLOWED_TAGS.has(tag)) {
                walk(el, dst) // unwrap unknown tags, keep their text
                return
            }
            const clean = document.createElement(tag)
            if (tag === 'a') {
                const href = el.getAttribute('href') ?? ''
                if (isSafeHttpUrl(href)) {
                    clean.setAttribute('href', href)
                    clean.setAttribute('target', '_blank')
                    clean.setAttribute('rel', 'noopener noreferrer nofollow')
                }
            }
            walk(el, clean)
            dst.appendChild(clean)
        })
    }
    walk(doc.body, out)
    return out.innerHTML
}

function escapeText(s: string) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function htmlToText(html: string | null | undefined): string {
    return sanitizeHtml(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}
