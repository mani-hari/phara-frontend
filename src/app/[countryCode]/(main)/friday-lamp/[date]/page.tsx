import { Metadata } from "next"
import { notFound } from "next/navigation"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Subscribe from "@modules/blog/components/subscribe"
import { letterByDate, longDate } from "@lib/data/friday-lamp"
import Rich from "../rich"

export const revalidate = 3600

export async function generateMetadata(props: { params: Promise<{ date: string }> }): Promise<Metadata> {
  const { date } = await props.params
  const l = letterByDate(date)
  if (!l) return {}
  return {
    title: `${l.title.replace(/\.$/, "")} | The Friday Lamp`,
    description: l.preheader,
    alternates: { canonical: `/friday-lamp/${l.date}` },
  }
}

const panel = { background: "var(--paper-2)", borderLeft: "3px solid var(--gold)", borderRadius: 10, padding: "18px 20px", marginTop: 28 } as const

export default async function FridayLetterPage(props: { params: Promise<{ date: string }> }) {
  const { date } = await props.params
  const l = letterByDate(date)
  if (!l) notFound()
  return (
    <div style={{ background: "var(--paper)" }}>
      <article className="content-container" style={{ paddingTop: 36, paddingBottom: 24, maxWidth: 680 }}>
        <p className="ph-eyebrow ph-eyebrow-gold" style={{ margin: "0 0 8px" }}>
          <LocalizedClientLink href="/friday-lamp">The Friday Lamp</LocalizedClientLink> · {longDate(l.date)}
        </p>
        <h1 className="ph-h1" style={{ margin: "0 0 22px" }}>{l.title}</h1>
        <Rich text={l.letter} />

        <div style={panel}>
          <p className="ph-eyebrow ph-eyebrow-gold" style={{ margin: "0 0 6px" }}>Try this week</p>
          <Rich text={l.practice} size={17} />
        </div>
        {l.calendar && (
          <div style={panel}>
            <p className="ph-eyebrow ph-eyebrow-gold" style={{ margin: "0 0 6px" }}>On the calendar</p>
            <Rich text={l.calendar} size={17} />
          </div>
        )}

        {l.product && (
          <LocalizedClientLink href={`/products/${l.product.handle}`} className="ph-card ph-lift" style={{ display: "block", padding: "18px 20px", marginTop: 28 }}>
            <h2 className="ph-h4" style={{ margin: 0 }}>{l.product.title}</h2>
            <p className="ph-body" style={{ margin: "6px 0 0", color: "var(--ink-3)" }}>{l.product.blurb}</p>
            <span style={{ display: "inline-block", marginTop: 10, color: "var(--sindoor)", fontWeight: 600 }}>See the details →</span>
          </LocalizedClientLink>
        )}
        {l.read && (
          <LocalizedClientLink href={`/blog/${l.read.slug}`} className="ph-card ph-lift" style={{ display: "block", padding: "18px 20px", marginTop: 28 }}>
            <p className="ph-eyebrow" style={{ margin: "0 0 4px", color: "var(--ink-4)" }}>Read next</p>
            <h2 className="ph-h4" style={{ margin: 0 }}>{l.read.title}</h2>
            <p className="ph-body" style={{ margin: "6px 0 0", color: "var(--ink-3)" }}>{l.read.blurb}</p>
          </LocalizedClientLink>
        )}
      </article>

      <section className="content-container" style={{ paddingBottom: 48, maxWidth: 680 }}>
        <Subscribe variant="inline" refSlug={`friday-lamp-${l.date}`} heading="Get The Friday Lamp every Friday" line="Free. One short email a week, and you can stop any time." />
      </section>
    </div>
  )
}
