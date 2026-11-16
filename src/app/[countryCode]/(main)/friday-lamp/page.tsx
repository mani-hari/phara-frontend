import { Metadata } from "next"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Subscribe from "@modules/blog/components/subscribe"
import { publishedLetters, longDate } from "@lib/data/friday-lamp"

export const metadata: Metadata = {
  title: "The Friday Lamp: a short weekly letter",
  description: "One old idea, looked at with today's eyes, and one small thing to try. A short letter from PariharaOnline every Friday morning.",
  alternates: { canonical: "/friday-lamp" },
}
export const revalidate = 3600

export default function FridayLampPage() {
  const letters = publishedLetters()
  return (
    <div style={{ background: "var(--paper)" }}>
      <section className="content-container" style={{ paddingTop: 36, paddingBottom: 8, maxWidth: 720 }}>
        <p className="ph-eyebrow ph-eyebrow-gold" style={{ margin: "0 0 8px" }}>A weekly letter</p>
        <h1 className="ph-h1" style={{ margin: 0 }}>The Friday Lamp</h1>
        <p className="ph-body" style={{ margin: "14px 0 0", color: "var(--ink-2)", fontSize: 18, lineHeight: 1.65 }}>
          In many South Indian homes, Friday begins with a lamp. This is our version: a short letter every Friday
          morning. One old idea, looked at with today&apos;s eyes, and one small thing to try. Two minutes to read.
        </p>
      </section>

      <section className="content-container" style={{ paddingTop: 20, maxWidth: 720 }}>
        <Subscribe variant="inline" refSlug="friday-lamp" heading="Get it every Friday" line="Free. One short email a week, and you can stop any time." />
      </section>

      <section className="content-container" style={{ paddingTop: 28, paddingBottom: 48, maxWidth: 720 }}>
        {letters.length === 0 ? (
          <p className="ph-body" style={{ color: "var(--ink-3)" }}>The first letter goes out this Friday.</p>
        ) : (
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            {letters.map((l) => (
              <li key={l.date}>
                <LocalizedClientLink href={`/friday-lamp/${l.date}`} className="ph-card ph-lift" style={{ display: "block", padding: "20px 22px" }}>
                  <p className="ph-eyebrow ph-eyebrow-gold" style={{ margin: "0 0 6px" }}>{longDate(l.date)}</p>
                  <h2 className="ph-h3" style={{ margin: 0 }}>{l.title}</h2>
                  <p className="ph-body" style={{ margin: "8px 0 0", color: "var(--ink-3)" }}>{l.preheader}</p>
                </LocalizedClientLink>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
