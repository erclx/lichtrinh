/**
 * A reply's start as one plain line. The API joined its lines, so a marker
 * can sit mid-line, and a dash drops only where it opens an item.
 */
export function previewText(text: string): string {
  return (
    text
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/`([^`]*)`/g, '$1')
      // A dash after a colon, or before a bold item, opens a list item.
      .replace(/([:.!?])\s+[-+]\s+/g, '$1 ')
      .replace(/\s[-+]\s+(?=\*\*|__)/g, ' ')
      .replace(/(\*\*|__)(.+?)\1/g, '$2')
      .replace(/(^|[\s(])[*_](\S(?:.*?\S)?)[*_](?=[\s.,;:!?)]|$)/g, '$1$2')
      .replace(/^\s*(?:[-*+]|\d+[.)]|#{1,6})\s+/, '')
      .replace(/(^|\s)(?:\*|#{1,6})(?=\s)/g, '$1')
      .replace(/\*+|_{2,}/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  )
}
