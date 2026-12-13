// Festival calendar shown at /calendar. Dates verified on drikpanchang.com (Chennai) —
// see content/blog-plan/festival-calendar-2026-27.md for sources. Lunar dates move every year:
// add next year's dates here (with a source in that file) before these run out.
export type Festival = {
  name: string
  start: string // YYYY-MM-DD (IST)
  end?: string // inclusive, for multi-day festivals
  about: string
  bestFor?: string
  products?: string[] // product handles to suggest
  /** Home-page seasonal card: shown from `from` until the festival's last day. Only for days
   *  where a product truly fits (see phara-backend-medusa/src/lib/newsletter/festival-plan-2026-27.ts). */
  feature?: { handle: string; from: string; until?: string; label?: string; title?: string; note: string }
}

const LISTED: Festival[] = [
  {
    name: "Navratri",
    start: "2026-10-11",
    end: "2026-10-20",
    about: "Nine nights of the Goddess as Durga, Lakshmi and Saraswati. Saraswati Puja 17 Oct, Durga Ashtami and Maha Navami 19 Oct.",
    bestFor: "Strength, prosperity and learning for the family",
    products: ["navratri-poojas-online", "mantra-chanting-of-700-verses-of-durga-saptashati"],
  },
  {
    name: "Vijayadashami and Ayudha Pooja",
    start: "2026-10-20",
    about: "The victorious tenth day: the most auspicious day of the year to begin something new: learning, a business, a home.",
    bestFor: "New beginnings, children's first lessons",
    products: ["saraswati-homam", "navagraha-homam"],
  },
  {
    name: "Dhanteras (Dhanvantari Trayodashi)",
    start: "2026-11-06",
    about: "The day of Lord Dhanvantari, the divine healer, and of welcoming prosperity into the home before Deepavali.",
    bestFor: "Health and prosperity",
    products: ["dhanwantari-homam", "diwali-puja"],
  },
  {
    name: "Deepavali and Lakshmi Puja",
    start: "2026-11-08",
    about: "The festival of lights. Lamps are lit and Goddess Lakshmi is worshipped for abundance and harmony at home.",
    bestFor: "Wealth, harmony, a fresh start",
    products: ["diwali-puja"],
  },
  {
    name: "Kanda Sashti",
    start: "2026-11-10",
    end: "2026-11-15",
    about: "Six days of devotion to Lord Murugan, ending with Soorasamharam on 15 Nov, the victory of good over evil.",
    bestFor: "Courage, removing obstacles",
    products: ["palani", "palani-panchamritham"],
  },
  {
    name: "Karthigai Deepam",
    start: "2026-11-24",
    about: "Rows of lamps are lit at dusk in honour of Lord Shiva as an infinite column of light.",
    bestFor: "Light, clarity, family wellbeing",
  },
  {
    name: "Vaikunta Ekadashi",
    start: "2026-12-20",
    about: "The day the gates of Vaikuntham are said to open. Devotees fast and pray to Lord Vishnu.",
    bestFor: "Spiritual merit, protection",
    products: ["sudarsana-homam"],
  },
  {
    name: "Thai Pongal",
    start: "2027-01-15",
    about: "The harvest festival of thanksgiving to the Sun God, celebrated with the first rice of the season.",
    bestFor: "Gratitude, abundance",
  },
  {
    name: "Thaipusam",
    start: "2027-01-22",
    about: "A day of devotion to Lord Murugan, marking the Goddess giving him the Vel (spear).",
    bestFor: "Strength, removing obstacles",
    products: ["palani", "palani-panchamritham"],
    feature: { handle: "palani", from: "2027-01-08", label: "Thaipusam", note: "Thaipusam is Friday 22 January. A pooja at Palani in your family's name." },
  },
]

// Verified 16 Nov 2026 on drikpanchang.com (Chennai): content/blog-plan/festival-calendar-2026-27-part2.md
const MORE_2026_27: Festival[] = [
  {
    name: "Rahu-Ketu Peyarchi",
    start: "2026-12-05",
    about: "Rahu moves to Makaram and Ketu to Kadagam (Thirukanitha panchangam). The shadow planets change signs about once in eighteen months.",
    bestFor: "Steadiness through change",
    products: ["rahu-ketu-dosha-parihara-pooja-sarpa-dosha-parihara-pooja-at-sri-kalahasti-temple", "navagraha-homam", "ask-our-astrologer"],
    feature: { handle: "rahu-ketu-dosha-parihara-pooja-sarpa-dosha-parihara-pooja-at-sri-kalahasti-temple", from: "2026-11-17", label: "Rahu-Ketu Peyarchi", note: "Rahu and Ketu change signs on Saturday 5 December. The pooja families turn to is offered at Srikalahasti, in your name." },
  },
  {
    name: "Arudra Darshan (Thiruvathirai)",
    start: "2026-12-24",
    about: "The day of Nataraja, Shiva as the cosmic dancer, kept at Chidambaram and Shiva temples everywhere.",
    bestFor: "Devotion to Shiva",
  },
  {
    name: "New Year",
    start: "2027-01-01",
    about: "A beginning, and in our tradition every beginning opens with a prayer to Ganesha.",
    bestFor: "New beginnings",
    products: ["maha-ganapathy-homam", "brahmavidyaganapati", "temple-coconut-breaking-online"],
    // New Year special, owner 16 Dec 2026: on the home page from now until bookings close on 31 Dec.
    feature: { handle: "ganesha-hanuman-shakti-kavach-the-shield-of-protection-and-victory", from: "2026-12-13", until: "2026-12-31", label: "New Year 2027 special", title: "Ganesha-Hanuman Shakti Kavach", note: "Begin 2027 with a clear path: a Ganapathy Homam, the temple coconut-breaking ritual and a pooja to Hanuman, in your family's name. New Year bookings close Thursday 31 December." },
  },
  {
    name: "Hanumath Jayanthi",
    start: "2027-01-07",
    about: "Hanuman's birth, kept in Tamil Nadu on the new moon of Margazhi.",
    bestFor: "Strength and courage",
    products: ["ganesha-hanuman-shakti-kavach-the-shield-of-protection-and-victory"],
  },
  {
    name: "Thai Amavasai",
    start: "2027-02-06",
    about: "One of the three great new moons for remembering ancestors. Families offer water and sesame at the sea or river at dawn.",
    bestFor: "Gratitude to ancestors",
    products: ["tila-homam-at-rameswaram", "annadhanam-donate-food-to-homeless-children"],
    feature: { handle: "tila-homam-at-rameswaram", from: "2027-01-25", label: "Thai Amavasai", note: "A day for those who came before us, kept for generations at Rameswaram." },
  },
  {
    name: "Vasant Panchami",
    start: "2027-02-11",
    about: "Saraswati's day in spring, just before the exam season.",
    bestFor: "Students and learning",
    products: ["saraswati-homam", "hayagreeva-homam"],
    feature: { handle: "saraswati-homam", from: "2027-02-07", label: "Exam season", note: "For students, as exams approach: a homam to Saraswati, goddess of learning." },
  },
  {
    name: "Ratha Saptami",
    start: "2027-02-13",
    about: "The Sun God's day, marking the turn towards longer, warmer days.",
    bestFor: "Health and vitality",
    products: ["navagraha-homam"],
  },
  {
    name: "Masi Magam",
    start: "2027-02-20",
    about: "Temple deities are taken to the sea or river for a ceremonial bath; also a day to remember ancestors.",
    bestFor: "Cleansing, ancestors",
  },
  {
    name: "Maha Shivaratri",
    start: "2027-03-06",
    about: "The great night of Shiva. Devotees fast and keep awake through four night-time poojas.",
    bestFor: "Inner stillness, health",
    products: ["maha-shivaratri", "mrityunjaya-homam"],
    feature: { handle: "maha-shivaratri", from: "2027-02-21", label: "Maha Shivaratri", title: "Maha Shivaratri poojas", note: "The great night of Shiva is Saturday 6 March. Poojas offered in your family's name." },
  },
  {
    name: "Karadaiyan Nombu",
    start: "2027-03-15",
    about: "A vow kept by married women for their husbands' long life, at the moment the month of Panguni begins.",
    bestFor: "Marriage and family",
    products: ["kanchi-kamakshi"],
  },
  {
    name: "Panguni Uthiram",
    start: "2027-03-22",
    about: "The day of the divine weddings: Shiva and Parvati, Murugan and Deivanai. Holi falls on the same day this year.",
    bestFor: "Marriage blessings",
    products: ["swayamvara-parvathi-homam", "kanchi-kamakshi", "palani"],
    feature: { handle: "swayamvara-parvathi-homam", from: "2027-03-10", label: "Panguni Uthiram", note: "The day of the divine weddings is Monday 22 March." },
  },
  {
    name: "Ugadi",
    start: "2027-04-07",
    about: "New Year for Telugu and Kannada families, and Gudi Padwa in Maharashtra.",
    bestFor: "A fresh start",
    products: ["maha-ganapathy-homam", "navagraha-homam", "career-astrology"],
    feature: { handle: "maha-ganapathy-homam", from: "2027-03-28", label: "Ugadi and Tamil New Year", note: "Ugadi is Wednesday 7 April and Tamil New Year is Wednesday 14 April. Open the year with Ganesha." },
  },
  {
    name: "Tamil New Year (Puthandu)",
    start: "2027-04-14",
    about: "The first day of Chithirai. Vishu and Sri Rama Navami follow on Thursday 15 April.",
    bestFor: "A fresh start",
    products: ["maha-ganapathy-homam", "temple-coconut-breaking-online", "ask-our-astrologer"],
    feature: { handle: "maha-ganapathy-homam", from: "2027-04-08", label: "Tamil New Year", note: "Tamil New Year is Wednesday 14 April. Open the year with Ganesha." },
  },
  {
    name: "Sri Rama Navami",
    start: "2027-04-15",
    about: "The birth of Lord Rama, also one of the main festivals at Shirdi.",
    bestFor: "Righteousness, family harmony",
    products: ["shirdi-sai-baba-udi-prasadham"],
  },
  {
    name: "Chitra Pournami",
    start: "2027-04-20",
    about: "The full moon of Chithirai, a day for giving and for settling the year's accounts with oneself.",
    bestFor: "Charity",
    products: ["annadhanam-donate-food-to-homeless-children"],
  },
  {
    name: "Akshaya Tritiya",
    start: "2027-05-09",
    about: "The day whose merit is said never to diminish: for giving, new ventures and the worship of Lakshmi.",
    bestFor: "Prosperity, giving",
    products: ["shakti-samriddhi-pooja-for-feminine-prosperity-family-well-being", "annadhanam-donate-food-to-homeless-children"],
  },
  {
    name: "Vaikasi Visakam",
    start: "2027-05-20",
    about: "The birth star of Lord Murugan.",
    bestFor: "Courage, children's wellbeing",
    products: ["palani", "palani-panchamritham"],
    feature: { handle: "palani", from: "2027-05-11", label: "Vaikasi Visakam", note: "Murugan's birth star is Thursday 20 May. A pooja at Palani in your family's name." },
  },
  {
    name: "Shani Peyarchi",
    start: "2027-06-03",
    about: "Saturn moves from Meenam to Mesham (Thirukanitha panchangam).",
    bestFor: "Patience and discipline",
    products: ["saturn-transit-shani-peyarchi", "navagraha-homam"],
    feature: { handle: "saturn-transit-shani-peyarchi", from: "2027-05-22", label: "Shani Peyarchi", note: "Saturn changes signs on Thursday 3 June." },
  },
  {
    name: "Guru Peyarchi",
    start: "2027-06-26",
    about: "Jupiter moves from Kadagam to Simham (Thirukanitha panchangam).",
    bestFor: "Growth, learning, guidance",
    products: ["guru-jupiter-transit", "career-astrology"],
    feature: { handle: "guru-jupiter-transit", from: "2027-06-15", label: "Guru Peyarchi", title: "Guru Peyarchi poojas and astrology report", note: "Jupiter changes signs on Saturday 26 June." },
  },
]

export const FESTIVALS: Festival[] = [...LISTED, ...MORE_2026_27].sort((a, b) => a.start.localeCompare(b.start))

/** Home seasonal card entries, derived from the calendar so the card rotates by itself. */
export function seasonalFromCalendar(): { handle: string; label: string; title?: string; from: string; until: string; note?: string }[] {
  return FESTIVALS.filter((f) => f.feature).map((f) => ({
    handle: f.feature!.handle,
    label: f.feature!.label || f.name,
    title: f.feature!.title,
    from: f.feature!.from,
    until: f.feature!.until || f.end || f.start,
    note: f.feature!.note,
  }))
}
