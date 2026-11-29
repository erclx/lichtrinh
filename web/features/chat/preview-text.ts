/**
 * A reply's start as plain words for the chat list, which shows one line.
 * The API has already joined the reply's lines, so a list marker can sit
 * mid-line, where a star and a space open no prose and drop, while a dash
 * drops only where it plainly opens an item, since it also stands between
 * two times.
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
