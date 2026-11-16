import { Fragment, type ReactNode } from "react"

// The letters use a tiny markdown subset: blank line = paragraph, **bold**, [label](url).
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    if (m[1]) out.push(<strong key={m.index}>{m[1]}</strong>)
    else
      out.push(
        <a key={m.index} href={m[3].replace("https://www.pariharaonline.com", "") || "/"} style={{ color: "var(--sindoor)", textDecoration: "underline" }}>
          {m[2]}
        </a>
      )
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export default function Rich({ text, size = 18 }: { text: string; size?: number }) {
  return (
    <Fragment>
      {text.split(/\n\n+/).map((p, i) => (
        <p key={i} style={{ margin: i ? "18px 0 0" : 0, fontSize: size, lineHeight: 1.7, color: "var(--ink-2)" }}>
          {inline(p)}
        </p>
      ))}
    </Fragment>
  )
}
