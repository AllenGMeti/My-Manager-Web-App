import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { remarkWikiLinks, norm } from '../lib/markdown'

const plugins = [remarkGfm, remarkWikiLinks]

// react-markdown strips unknown URL schemes; allow our wikilink:/tag: ones
const urlTransform = (url) => (/^(wikilink|tag):/.test(url) ? url : /^(https?:|mailto:|#|\/)/i.test(url) ? url : '')

export default function Preview({ content, notes, onOpenNote, onTag }) {
  const titles = new Set(notes.map((n) => norm(n.title)))

  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={plugins}
        urlTransform={urlTransform}
        components={{
          a({ href = '', children, className }) {
            if (href.startsWith('wikilink:')) {
              const title = decodeURIComponent(href.slice(9))
              const exists = titles.has(norm(title))
              return (
                <a href="#" className={`wikilink ${exists ? '' : 'missing'}`}
                  title={exists ? title : `Create “${title}”`}
                  onClick={(e) => { e.preventDefault(); onOpenNote(title) }}>{children}</a>
              )
            }
            if (href.startsWith('tag:')) {
              const tag = decodeURIComponent(href.slice(4))
              return <a href="#" className="tag" onClick={(e) => { e.preventDefault(); onTag(tag) }}>{children}</a>
            }
            return <a href={href} className={className} target="_blank" rel="noreferrer noopener">{children}</a>
          },
        }}
      >
        {content || '*Nothing here yet.*'}
      </ReactMarkdown>
    </div>
  )
}
