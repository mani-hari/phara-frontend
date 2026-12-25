import type { MetadataRoute } from "next"
import { listProducts } from "@lib/data/products"
import { getBlogTags, getPublishedBlogPosts } from "@lib/data/blog"
import { getAllBlogAuthors } from "@lib/data/blog-authors"
import { FAQ_CATEGORIES } from "@lib/data/faq-data"
import { publishedLetters } from "@lib/data/friday-lamp"

// Regenerated at most hourly so drip-published blog posts appear on their day.
export const revalidate = 3600

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.pariharaonline.com").replace(/\/$/, "")

// Canonical URLs use the clean (India-default) paths — no country prefix — which
// is what the middleware serves for the default region.
const STATIC_PATHS: { path: string; priority: number }[] = [
  { path: "", priority: 1 },
  { path: "/store", priority: 0.9 },
  { path: "/astrology", priority: 0.8 },
  { path: "/ask-parihara", priority: 0.7 },
  { path: "/how-it-works", priority: 0.6 },
  { path: "/faq", priority: 0.6 },
  { path: "/blog", priority: 0.6 },
  { path: "/calendar", priority: 0.7 },
  { path: "/about", priority: 0.5 },
  { path: "/contact", priority: 0.5 },
  { path: "/pages/poojas-for-pregnancy-and-safe-childbirth", priority: 0.7 },
  { path: "/pages/rahu-ketu-pooja-kala-sarpa-dosha-remedy", priority: 0.7 },
  // FAQ topic pages: the answers search engines and AI assistants quote
  ...FAQ_CATEGORIES.map((c) => ({ path: `/faq/${c.slug}`, priority: 0.6 })),
  // Digital Aarti (live since 18 Oct 2026)
  { path: "/aarti", priority: 0.7 },
  { path: "/aarti/durga", priority: 0.6 },
  { path: "/aarti/shirdi-sai-baba", priority: 0.6 },
  { path: "/aarti/mahalakshmi", priority: 0.6 },
  // The Friday Lamp weekly letter archive (individual letters are added below)
  { path: "/friday-lamp", priority: 0.6 },
  { path: "/terms", priority: 0.3 },
  { path: "/privacy", priority: 0.3 },
  { path: "/refund", priority: 0.3 },
]

// Placeholder products that are published in Medusa but must not be indexed
const EXCLUDED_PRODUCTS = new Set(["test-product", "sample-bundle-product"])

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map(({ path, priority }) => ({
    url: `${SITE}${path || "/"}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority,
  }))

  // Friday Lamp letters already sent (future letters stay out until their Friday)
  for (const letter of publishedLetters()) {
    entries.push({
      url: `${SITE}/friday-lamp/${letter.date}`,
      lastModified: new Date(`${letter.date}T00:00:00Z`),
      changeFrequency: "yearly",
      priority: 0.5,
    })
  }

  // Blog: every published post (lastmod = updatedAt), author and tag pages.
  try {
    const [posts, tags] = await Promise.all([getPublishedBlogPosts(), getBlogTags()])
    for (const post of posts) {
      entries.push({
        url: `${SITE}/blog/${post.slug}`,
        lastModified: new Date(`${post.updatedAt}T00:00:00Z`),
        changeFrequency: "monthly",
        priority: 0.6,
      })
    }
    for (const author of getAllBlogAuthors()) {
      const theirs = posts.filter((p) => p.authorSlug === author.slug)
      if (!theirs.length) continue
      entries.push({
        url: `${SITE}/blog/author/${author.slug}`,
        lastModified: new Date(`${theirs[0].updatedAt}T00:00:00Z`),
        changeFrequency: "weekly",
        priority: 0.4,
      })
    }
    for (const tag of tags) {
      entries.push({
        url: `${SITE}/blog/tag/${tag.slug}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.4,
      })
    }
  } catch {
    // ignore — static entries still ship
  }

  // Best-effort: include all product pages. If the store API is unavailable at
  // build time, the static entries above are still emitted.
  try {
    const { response } = await listProducts({
      countryCode: "in",
      queryParams: { limit: 500, fields: "handle,updated_at" } as any,
    })
    for (const product of response.products || []) {
      if (!product.handle || EXCLUDED_PRODUCTS.has(product.handle)) continue
      entries.push({
        url: `${SITE}/products/${product.handle}`,
        lastModified: (product as any).updated_at ? new Date((product as any).updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.8,
      })
    }
  } catch {
    // ignore — static entries still ship
  }

  return entries
}
