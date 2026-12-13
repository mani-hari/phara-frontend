// "Special landing pages": top-selling products whose page is laid out as a single-column conversion page
// (no breadcrumb; temple story → delivery promise → what's in the parcel → how to use → book → proof).
// Photos are picked by file name so reordering the gallery in Medusa doesn't break the layout.
export type LandingConfig = {
  kind: "prasadam" | "pooja"
  place: string // the temple
  receive: string[] // short lines: what's in the parcel (prasadam) or what happens (pooja)
  receiveHeading?: string
  chips?: (string | { text: string; until: string })[] // small trust chips under the title; `until` (YYYY-MM-DD, IST) hides a dated chip afterwards
  storyHeading?: string // heading over the first paragraph (default "The temple and its blessing")
  quantityTip?: string
  /** Pooja pages: also show the prasadam delivery line in the booking card (auto pages, Dec 2026). */
  deliveryNote?: boolean
  /** Fill "What is included" from the product description's "What you get / receive" list. */
  receiveFromDescription?: boolean
}

const GARBHA_CHIPS = ["Serving devotees since 2009", "Ships worldwide", "Usage guide with every order"]

export const LANDING_PRODUCTS: Record<string, LandingConfig> = {
  "garbharakshambika-ghee": {
    kind: "prasadam",
    chips: GARBHA_CHIPS,
    place: "Sri Garbarakshambigai Temple, Thirukkarugavur",
    receive: [
      "Sealed bottle of the temple's ghee prasadam",
      "Temple prasadam packets",
      "A detailed usage guide with mantras, sent with your order",
    ],
    quantityTip: "Most couples order 2 bottles, enough for the full 48 days.",
  },
  "garbharakshambika-oil": {
    kind: "prasadam",
    chips: GARBHA_CHIPS,
    place: "Sri Garbarakshambigai Temple, Thirukkarugavur",
    receive: [
      "Sealed bottle of the temple's castor oil prasadam",
      "Temple prasadam packets",
      "A detailed usage guide with mantras, sent with your order",
    ],
    quantityTip: "Most mothers order 2 bottles to last until delivery.",
  },
  "rahu-ketu-dosha-parihara-pooja-sarpa-dosha-parihara-pooja-at-sri-kalahasti-temple": {
    kind: "pooja",
    chips: ["Serving devotees since 2009", "Performed at Sri Kalahasti", "Book from anywhere"],
    place: "Sri Kalahasti Temple",
    receiveHeading: "What happens when you book",
    receive: [
      "Our representative performs the pooja for you at Sri Kalahasti Temple",
      "A silver snake (sarpam) is worshipped, prayers are offered to Lord Shiva, and the sarpam is offered to the temple hundi",
      "Best on Sundays or Tuesdays during Rahu Kalam; it can be done any day, 6:30 AM to 9 PM",
    ],
    quantityTip: "This pooja is for one person. Booking for more people? Increase the quantity.",
  },
  // Multi-option pooja packages (16 Dec 2026): same single-column layout as the ghee page.
  "ganesha-hanuman-shakti-kavach-the-shield-of-protection-and-victory": {
    kind: "pooja",
    chips: [{ text: "New Year special · book by 31 Dec", until: "2026-12-31" }, "Serving devotees since 2009", "Book from anywhere"],
    place: "Ganesha and Hanuman temples",
    storyHeading: "What this pooja is for",
    receiveHeading: "What is included",
    receive: [
      "A Ganapathy Homam to Lord Ganesha, the remover of obstacles",
      "The temple coconut-breaking ritual: ten coconuts broken for a fresh start",
      "A Tulsi pooja to Lord Hanuman, for strength and protection",
      "Prasadam sent to your home: vibhuti, kumkum and a red thread kept at Hanuman's feet",
    ],
    quantityTip: "The full package includes all three rituals. You can also choose the coconut breaking alone, or with the Ganapathy Homam.",
  },
  "shakti-samriddhi-pooja-for-feminine-prosperity-family-well-being": {
    kind: "pooja",
    chips: ["Serving devotees since 2009", "Madurai Meenakshi Amman Temple", "Book from anywhere"],
    place: "Madurai Meenakshi Amman Temple",
    storyHeading: "What this pooja is for",
    receiveHeading: "What is included",
    receive: [
      "Eight ghee lamps lit at a Ganesha temple, with the prayer or wish you share with us",
      "A pooja at Madurai Meenakshi Amman Temple (in the second and full packages)",
      "A Ganapathy Homam (in the full package)",
      "Prasadam sent to your home: vibhuti, kumkum and a blessed black thread",
    ],
    quantityTip: "Choose lamps only, lamps with the Meenakshi pooja, or the full package with a Ganapathy Homam.",
  },
  "shirdi-sai-baba-udi-prasadham": {
    kind: "prasadam",
    chips: ["Serving devotees since 2009", "Sourced from Shirdi", "Ships worldwide"],
    place: "Shirdi Sai Baba Temple",
    receive: ["Udi (sacred ash) from the Shirdi Sai Baba temple", "Carefully packed so it reaches you in pristine condition"],
  },
}

export const pickImage = (urls: string[], pattern: RegExp) => urls.find((u) => pattern.test(u)) || null

// Products moved to the same layout on 16 Dec 2026 with a generic config (no hand-written copy):
// poojas, homams and prasadam whose page is a single ritual or a simple set of packages.
// Left out on purpose, pending the owner: astrology reports, Annadhanam, the Navratri bundle page,
// the pregnancy pooja (no photos), and the ghee/oil/Kalahasti/Udi pages (hand-tuned above).
export const AUTO_LANDING = new Set([
  "maha-ganapathy-homam",
  "navagraha-homam",
  "sudarsana-homam",
  "mrityunjaya-homam",
  "dhanwantari-homam",
  "ayushya-homam",
  "hayagreeva-homam",
  "saraswati-homam",
  "swayamvara-parvathi-homam",
  "mantra-chanting-of-700-verses-of-durga-saptashati",
  "kanchi-kamakshi",
  "palani",
  "brahmavidyaganapati",
  "tila-homam-at-rameswaram",
  "temple-coconut-breaking-online",
  "palani-panchamritham",
  "saturn-transit-shani-peyarchi",
  "maha-shivaratri",
  "diwali-puja",
  "guru-jupiter-transit",
])

export function landingFor(handle: string | null | undefined, title: string, isPrasad: boolean): LandingConfig | undefined {
  if (!handle) return undefined
  if (LANDING_PRODUCTS[handle]) return LANDING_PRODUCTS[handle]
  if (!AUTO_LANDING.has(handle)) return undefined
  const homam = /homam|homa\b/i.test(`${handle} ${title}`)
  return isPrasad
    ? { kind: "prasadam", place: "", chips: ["Serving devotees since 2009", "Ships worldwide"], receive: [], receiveFromDescription: true }
    : {
        kind: "pooja",
        place: "",
        chips: ["Serving devotees since 2009", "Book from anywhere", "Prasadam to your door"],
        storyHeading: homam ? "What this homam is for" : "What this pooja is for",
        receiveHeading: "What is included",
        receive: [],
        receiveFromDescription: true,
        deliveryNote: true,
      }
}
