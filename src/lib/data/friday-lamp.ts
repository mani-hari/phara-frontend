// The Friday Lamp: the weekly letter, shown on the site after it has been emailed.
// The data file is written by the newsletter runner in the backend repo
// (`npm run friday -- export`); never edit friday-lamp.json by hand.
import raw from "./friday-lamp.json"
import { todayIst } from "@lib/util/blog-publish"

export type FridayLetter = {
  n: number
  date: string
  title: string
  subject: string
  preheader: string
  letter: string
  practice: string
  calendar: string | null
  read: { slug: string; title: string; blurb: string } | null
  product: { handle: string; title: string; blurb: string } | null
}

const ALL = raw as FridayLetter[]

/** Letters already sent (their Friday has arrived in India). In local development every letter shows, for review. */
export function publishedLetters(): FridayLetter[] {
  const today = todayIst()
  const all = process.env.NODE_ENV !== "production"
  return ALL.filter((l) => all || l.date <= today).sort((a, b) => b.date.localeCompare(a.date))
}
export function letterByDate(date: string): FridayLetter | undefined {
  return publishedLetters().find((l) => l.date === date)
}
export const longDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
