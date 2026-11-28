import type { ReactNode } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkBreaks from 'remark-breaks'

// A reply is model output on a shared page, so only text formatting renders.
// A link unwraps to its text, an image, having no text, is dropped, and raw
// HTML, never parsed, shows as the characters the model wrote.
const allowedElements = [
  'p',
  'br',
  'strong',
  'em',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
]

function Heading({ children }: { children?: ReactNode }) {
  return <p className="font-extrabold">{children}</p>
}

const components: Components = {
  strong: ({ children }) => (
    <strong className="font-extrabold">{children}</strong>
  ),
  ul: ({ children }) => (
    <ul className="flex list-disc flex-col gap-1 pl-5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="flex list-decimal flex-col gap-1 pl-5">{children}</ol>
  ),
  h1: Heading,
  h2: Heading,
  h3: Heading,
  h4: Heading,
  h5: Heading,
  h6: Heading,
}

/**
 * An assistant reply as formatted text, with bold, lists, and the single
 * line breaks the model writes, saved and streaming alike.
 */
export function ReplyText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2 break-words">
      <Markdown
        allowedElements={allowedElements}
        unwrapDisallowed
        remarkPlugins={[remarkBreaks]}
        components={components}
      >
        {text}
      </Markdown>
    </div>
  )
}
