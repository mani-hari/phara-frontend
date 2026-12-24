"use client"

import { useState, useTransition, useCallback, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import {
  saveAddressesForCheckout,
  setShippingMethod,
  completeCartAndGetOrder,
  initiatePaymentSession,
  getCartCompletionState,
  reportFailedCheckout,
} from "@lib/data/cart"
import { localizeHref } from "@lib/util/localize-href"
import {
  loadRazorpayScript,
  createRazorpayOrder,
} from "@lib/payments/razorpay"
import { convertToLocale } from "@lib/util/money"
import { CONTACT, waLink } from "@lib/contact"
import { logCheckoutError, logCheckoutEvent } from "@lib/util/checkout-log"
import { gaIds, track, trackEcommerce } from "@lib/analytics"
import { updateCart } from "@lib/data/cart"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProvinceField from "@modules/common/components/province-field"
import {
  normalizeProvince,
  provinceLabel,
  validateCity,
  validateProvince,
} from "@lib/data/regions-provinces"

// ─── types ────────────────────────────────────────────────────────────────────

type AddrForm = {
  firstName: string
  lastName: string
  email: string
  phone: string
  address1: string
  address2: string
  city: string
  postalCode: string
  province: string
  countryCode: string
  sameAsBilling: boolean
}

// Billing address (no email — that's the account/contact field on shipping).
type BillingAddr = {
  firstName: string
  lastName: string
  phone: string
  address1: string
  address2: string
  city: string
  postalCode: string
  province: string
  countryCode: string
}

type Props = {
  cart: HttpTypes.StoreCart
  customer: HttpTypes.StoreCustomer | null
  availableShippingMethods: HttpTypes.StoreCartShippingOption[]
  /** Union of every country across all regions — the delivery-country selector
   *  shows this full list so a buyer can ship outside their billing region. */
  allCountries: { iso_2: string; name: string }[]
  countryCode: string
  isIndia: boolean
  ipCountry?: string | null
}

// ─── helpers ──────────────────────────────────────────────────────────────────

function fmtPrice(amount: number | null | undefined, currency: string) {
  if (typeof amount !== "number" || amount === 0) return "FREE"
  return convertToLocale({ amount, currency_code: currency })
}

function getBaseUrl() {
  if (typeof window !== "undefined") return window.location.origin
  return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
}

// ─── mobile order summary (top accordion) ────────────────────────────────────

function MobileOrderSummary({
  cart,
  currency,
  subtotal,
  shipping,
  hasShipping,
  total,
}: {
  cart: HttpTypes.StoreCart
  currency: string
  subtotal: number
  shipping: number
  hasShipping: boolean
  total: number
}) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="co-mobile-summary">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="co-mobile-summary-toggle"
      >
        <span className="ph-body-sm" style={{ color: "var(--sindoor)", fontWeight: 600 }}>
          {expanded ? "Hide" : "Show"} order summary
          <span style={{ marginLeft: 5, fontSize: 10 }}>{expanded ? "▲" : "▼"}</span>
        </span>
        <span className="ph-body ph-num" style={{ fontWeight: 700 }}>
          {convertToLocale({ amount: total, currency_code: currency })}
        </span>
      </button>

      {!expanded && (
        <p className="ph-body-sm ph-num" style={{ margin: 0, padding: "0 16px 12px", color: "var(--ink-3)" }}>
          Items {convertToLocale({ amount: subtotal, currency_code: currency })}
          {" + delivery "}
          {!hasShipping ? "(choose below)" : shipping === 0 ? "free" : convertToLocale({ amount: shipping, currency_code: currency })}
        </p>
      )}
      {expanded && (
        <div style={{ padding: "12px 16px 14px", borderTop: "1px solid var(--ink-line)" }}>
          {(cart.items || []).map((item: any) => {
            const title = item.product_title || item.product?.title || item.title || "Service"
            const lineTotal = (item.unit_price || 0) * (item.quantity || 1)
            return (
              <div key={item.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
                <span className="ph-body-sm" style={{ color: "var(--ink-3)", flex: 1, lineHeight: 1.4 }}>
                  {item.quantity > 1 && <span className="ph-num" style={{ color: "var(--ink-4)" }}>{item.quantity}× </span>}
                  {title}
                </span>
                <span className="ph-body-sm ph-num" style={{ fontWeight: 600, flexShrink: 0 }}>
                  {convertToLocale({ amount: lineTotal, currency_code: currency })}
                </span>
              </div>
            )
          })}
          <div style={{ borderTop: "1px solid var(--ink-line)", paddingTop: 8, marginTop: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span className="ph-body-sm" style={{ color: "var(--ink-4)" }}>Subtotal</span>
              <span className="ph-body-sm ph-num" style={{ color: "var(--ink-3)" }}>{convertToLocale({ amount: subtotal, currency_code: currency })}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span className="ph-body-sm" style={{ color: "var(--ink-4)" }}>Shipping</span>
              <span className="ph-body-sm ph-num" style={{ color: shipping === 0 ? "#2d6a4f" : "var(--ink-3)" }}>
                {!hasShipping ? "—" : shipping === 0 ? "Free" : convertToLocale({ amount: shipping, currency_code: currency })}
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span className="ph-body-sm" style={{ fontWeight: 700 }}>Total</span>
              <span className="ph-body-sm ph-num" style={{ fontWeight: 700 }}>
                {convertToLocale({ amount: total, currency_code: currency })}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── country autosuggest (typeahead) ───────────────────────────────────────────
// Replaces the dropdown: users type any country name and pick a match. Works
// across all served countries so no valid country is ever unreachable.

function CountryAutosuggest({
  countries,
  value,
  onChange,
  testId,
}: {
  countries: { iso_2: string; name: string }[]
  value: string
  onChange: (v: string) => void
  testId?: string
}) {
  const find = (v: string) =>
    countries.find((c) => c.iso_2.toLowerCase() === (v || "").toLowerCase())
  const [query, setQuery] = useState(find(value)?.name || "")
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)

  // Keep the visible text in sync when the value changes externally
  // (e.g. region auto-switch resets the country).
  useEffect(() => {
    setQuery(find(value)?.name || "")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const ql = query.trim().toLowerCase()
  const sorted = [...countries].sort((a, b) => a.name.localeCompare(b.name))
  const matches = (
    ql
      ? sorted.filter(
          (c) => c.name.toLowerCase().includes(ql) || c.iso_2.toLowerCase() === ql
        )
      : sorted
  ).slice(0, 8)

  const pick = (c: { iso_2: string; name: string }) => {
    onChange(c.iso_2)
    setQuery(c.name)
    setOpen(false)
  }

  return (
    <div style={{ position: "relative" }}>
      <input
        className="ph-input co-input"
        style={{ width: "100%" }}
        value={query}
        placeholder="Start typing your country…"
        autoComplete="country-name"
        data-testid={testId}
        onFocus={() => { setOpen(true); setHi(0) }}
        onChange={(e) => {
          const text = e.target.value
          setQuery(text)
          // Browser/phone autofill puts the full country name in at once: pick it straight away.
          const exact = countries.find((c) => c.name.toLowerCase() === text.trim().toLowerCase())
          if (exact) { pick(exact); return }
          setOpen(true); setHi(0)
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!open) return
          if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, matches.length - 1)) }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)) }
          else if (e.key === "Enter" && matches[hi]) { e.preventDefault(); pick(matches[hi]) }
          else if (e.key === "Escape") setOpen(false)
        }}
      />
      {open && matches.length > 0 && (
        <ul
          style={{
            position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, zIndex: 30,
            background: "var(--paper)", border: "1px solid var(--ink-line-2)", borderRadius: 8,
            maxHeight: 240, overflowY: "auto", margin: 0, padding: 4, listStyle: "none",
            boxShadow: "0 8px 24px rgba(26,20,16,0.12)",
          }}
        >
          {matches.map((c, i) => (
            <li
              key={c.iso_2}
              onMouseDown={() => pick(c)}
              onMouseEnter={() => setHi(i)}
              style={{
                padding: "8px 10px", borderRadius: 6, cursor: "pointer", fontSize: 14,
                background: i === hi ? "rgba(139,90,43,0.10)" : "transparent",
              }}
            >
              {c.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Phone: 7–15 digits once spaces, dashes, brackets and "+" are stripped.
const phoneError = (raw: string, missing = "Phone number is required") => {
  const d = (raw || "").replace(/\D/g, "")
  if (!d) return missing
  if (d.length < 7 || d.length > 15) return "Enter a valid phone number"
  return ""
}

// Postcode is required where couriers rely on it (our main delivery and billing
// countries). Countries without a postal system (UAE, Qatar, Hong Kong…) stay optional.
const POSTCODE_REQUIRED = ["in", "us", "gb", "ca", "au", "nz", "sg", "my", "de", "fr", "nl", "it", "es", "ch", "se", "no", "dk", "jp", "za"]
const postcodeRequired = (cc: string) => POSTCODE_REQUIRED.includes((cc || "").toLowerCase())

// Postcode wording and keypad by country: digits-only keypad only where postcodes are digits.
const postcodeLabel = (cc: string) => {
  const c = (cc || "").toLowerCase()
  return c === "us" ? "ZIP code" : c === "in" ? "PIN code" : "Postcode"
}
const numericPostcode = (cc: string) => ["us", "in", "au", "de", "fr", "it", "es", "sg", "my", "ae", "ch", "at"].includes((cc || "").toLowerCase())

// ─── address form ─────────────────────────────────────────────────────────────

function AddressForm({
  form,
  onChange,
  countries,
  fieldErrors,
  onCountryChange,
}: {
  form: AddrForm
  onChange: (patch: Partial<AddrForm>) => void
  countries: { iso_2: string; name: string }[]
  fieldErrors: Record<string, string>
  onCountryChange?: (v: string) => void
}) {
  const f = (field: keyof AddrForm) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => onChange({ [field]: e.target.value })

  return (
    <div>
      {/* Name row — 2-col desktop, 1-col mobile */}
      <div className="co-2col" style={{ marginBottom: 10 }}>
        <FieldWrap label="First name" required error={fieldErrors.firstName} field="firstName">
          <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="given-name" value={form.firstName} onChange={f("firstName")} required />
        </FieldWrap>
        <FieldWrap label="Last name" required error={fieldErrors.lastName} field="lastName">
          <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="family-name" value={form.lastName} onChange={f("lastName")} required />
        </FieldWrap>
      </div>

      {/* Contact row — 2-col desktop, 1-col mobile */}
      <div className="co-2col" style={{ marginBottom: 10 }}>
        <FieldWrap label="Email" required error={fieldErrors.email} field="email">
          <input className="ph-input co-input" style={{ width: "100%" }} type="email" inputMode="email" autoComplete="email" value={form.email} onChange={f("email")} required />
        </FieldWrap>
        <FieldWrap
          label="Phone"
          required
          error={fieldErrors.phone}
          field="phone"
          hint="Critical for our courier partners to safely deliver to your address."
        >
          <input className="ph-input co-input" style={{ width: "100%" }} type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={f("phone")} required data-testid="phone-input" />
        </FieldWrap>
      </div>

      {/* Country first — the State field's options depend on it */}
      <FieldWrap label="Country" required style={{ marginBottom: 10 }}>
        <CountryAutosuggest
          countries={countries}
          value={form.countryCode}
          onChange={
            onCountryChange ||
            ((v) => onChange({ countryCode: v, province: normalizeProvince(form.province, v) }))
          }
          testId="country-select"
        />
      </FieldWrap>

      {/* Address */}
      <FieldWrap label="Address line 1" required error={fieldErrors.address1} field="address1" style={{ marginBottom: 10 }}>
        <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="address-line1" value={form.address1} onChange={f("address1")} required />
      </FieldWrap>
      <FieldWrap label="Address line 2" style={{ marginBottom: 10 }}>
        <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="address-line2" placeholder="Apartment, suite, landmark (optional)" value={form.address2} onChange={f("address2")} />
      </FieldWrap>

      {/* City + State side by side — keep 2-col even on mobile */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
        <FieldWrap label="City" required error={fieldErrors.city} field="city">
          <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="address-level2" value={form.city} onChange={f("city")} required data-testid="city-input" />
        </FieldWrap>
        <FieldWrap label={provinceLabel(form.countryCode)} required error={fieldErrors.province} field="province">
          <ProvinceField
            countryCode={form.countryCode}
            value={form.province}
            onChange={(v) => onChange({ province: v })}
            invalid={!!fieldErrors.province}
            data-testid="state-input"
          />
        </FieldWrap>
      </div>

      <FieldWrap label={postcodeLabel(form.countryCode)} required={postcodeRequired(form.countryCode)} error={fieldErrors.postalCode} field="postalCode" style={{ marginBottom: 0 }}>
        <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="postal-code" inputMode={numericPostcode(form.countryCode) ? "numeric" : "text"} value={form.postalCode} onChange={f("postalCode")} />
      </FieldWrap>
    </div>
  )
}

function FieldWrap({
  label,
  required,
  error,
  children,
  style,
  field,
  hint,
}: {
  label: string
  required?: boolean
  error?: string
  /** Small helper line under the input (hidden while an error shows). */
  hint?: string
  children: React.ReactNode
  style?: React.CSSProperties
  /** fieldErrors key — lets validate() scroll to the first invalid field. */
  field?: string
}) {
  return (
    <div style={style} data-field={field}>
      <label className="ph-label" style={{ display: "block", marginBottom: 5, color: "var(--ink-3)" }}>
        {label}{required && <span style={{ color: "var(--sindoor)", marginLeft: 2 }}>*</span>}
      </label>
      {children}
      {error && <p style={{ fontSize: 11, color: "var(--sindoor)", marginTop: 3, marginBottom: 0 }}>{error}</p>}
      {hint && !error && <p style={{ fontSize: 11, color: "var(--ink-3)", marginTop: 3, marginBottom: 0, lineHeight: 1.4 }}>{hint}</p>}
    </div>
  )
}

// ─── billing address form (shown when billing ≠ delivery) ─────────────────────

function BillingForm({
  form,
  onChange,
  countries,
  fieldErrors,
}: {
  form: BillingAddr
  onChange: (patch: Partial<BillingAddr>) => void
  countries: { iso_2: string; name: string }[]
  fieldErrors: Record<string, string>
}) {
  const f = (field: keyof BillingAddr) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => onChange({ [field]: e.target.value })

  return (
    <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px dashed var(--ink-line)" }}>
      <div className="co-2col" style={{ marginBottom: 10 }}>
        <FieldWrap label="First name" required error={fieldErrors.b_firstName} field="b_firstName">
          <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="billing given-name" value={form.firstName} onChange={f("firstName")} required />
        </FieldWrap>
        <FieldWrap label="Last name" required error={fieldErrors.b_lastName} field="b_lastName">
          <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="billing family-name" value={form.lastName} onChange={f("lastName")} required />
        </FieldWrap>
      </div>
      <FieldWrap label="Phone" required error={fieldErrors.b_phone} field="b_phone" style={{ marginBottom: 10 }}>
        <input className="ph-input co-input" style={{ width: "100%" }} type="tel" inputMode="tel" autoComplete="billing tel" value={form.phone} onChange={f("phone")} required data-testid="billing-phone-input" />
      </FieldWrap>
      <FieldWrap label="Country" required style={{ marginBottom: 10 }}>
        <CountryAutosuggest
          countries={countries}
          value={form.countryCode}
          onChange={(v) => onChange({ countryCode: v, province: normalizeProvince(form.province, v) })}
        />
      </FieldWrap>
      <FieldWrap label="Address line 1" required error={fieldErrors.b_address1} field="b_address1" style={{ marginBottom: 10 }}>
        <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="billing address-line1" value={form.address1} onChange={f("address1")} required />
      </FieldWrap>
      <FieldWrap label="Address line 2" style={{ marginBottom: 10 }}>
        <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="billing address-line2" placeholder="Apartment, suite, landmark (optional)" value={form.address2} onChange={f("address2")} />
      </FieldWrap>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
        <FieldWrap label="City" required error={fieldErrors.b_city} field="b_city">
          <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="billing address-level2" value={form.city} onChange={f("city")} required data-testid="billing-city-input" />
        </FieldWrap>
        <FieldWrap label={provinceLabel(form.countryCode)} required error={fieldErrors.b_province} field="b_province">
          <ProvinceField
            countryCode={form.countryCode}
            value={form.province}
            onChange={(v) => onChange({ province: v })}
            autoComplete="billing address-level1"
            invalid={!!fieldErrors.b_province}
            data-testid="billing-state-input"
          />
        </FieldWrap>
      </div>
      <FieldWrap label={postcodeLabel(form.countryCode)} required={postcodeRequired(form.countryCode)} error={fieldErrors.b_postalCode} field="b_postalCode" style={{ marginBottom: 0 }}>
        <input className="ph-input co-input" style={{ width: "100%" }} autoComplete="billing postal-code" inputMode={numericPostcode(form.countryCode) ? "numeric" : "text"} value={form.postalCode} onChange={f("postalCode")} />
      </FieldWrap>
    </div>
  )
}

// ─── shipping option cards ────────────────────────────────────────────────────

function ShippingCards({
  methods,
  selected,
  onSelect,
  currency,
  isIndia,
}: {
  methods: HttpTypes.StoreCartShippingOption[]
  selected: string
  onSelect: (id: string) => void
  currency: string
  isIndia: boolean
}) {
  if (!methods.length) {
    return (
      <p className="ph-body-sm" style={{ color: "var(--ink-4)" }}>
        No shipping required — digital delivery only.
      </p>
    )
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {methods.map((m) => {
        const isSelected = selected === m.id
        const price = fmtPrice(m.amount ?? null, currency)
        const isFree = price === "FREE" || m.amount === 0

        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onSelect(m.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "16px 18px",
              border: `1.5px solid ${isSelected ? "var(--sindoor)" : "var(--ink-line)"}`,
              borderRadius: 10,
              background: isSelected ? "#f7f4f1" : "var(--paper)",
              cursor: "pointer",
              textAlign: "left",
              transition: "border-color 0.15s",
            }}
          >
            <span style={{
              width: 18, height: 18, borderRadius: "50%",
              border: `2px solid ${isSelected ? "var(--sindoor)" : "var(--ink-line)"}`,
              background: isSelected ? "var(--sindoor)" : "transparent",
              flexShrink: 0,
              display: "inline-flex", alignItems: "center", justifyContent: "center",
            }}>
              {isSelected && <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#fff" }} />}
            </span>
            {/* Use spans (not divs) — buttons can only contain phrasing content */}
            <span style={{ flex: 1, display: "inline-flex", flexDirection: "column", gap: 2 }}>
              <span style={{ display: "inline-flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                <span className="ph-body" style={{ fontWeight: 600 }}>
                  {m.name}
                </span>
                <span className="ph-label ph-num" style={{
                  color: isFree ? "#2d6a4f" : "var(--ink)",
                  fontWeight: 700,
                  background: isFree ? "#e8f5ee" : "transparent",
                  padding: isFree ? "2px 8px" : "0",
                  borderRadius: isFree ? 20 : 0,
                }}>
                  {isFree ? "Free" : price}
                </span>
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ─── desktop order summary sidebar ───────────────────────────────────────────

function OrderSummary({
  cart,
  currency,
  subtotal,
  shipping,
  hasShipping,
  total,
}: {
  cart: HttpTypes.StoreCart
  currency: string
  subtotal: number
  shipping: number
  hasShipping: boolean
  total: number
}) {
  const hasShippingMethod = hasShipping

  return (
    <div style={{ border: "1px solid var(--ink-line)", borderRadius: 14, overflow: "hidden" }}>
      <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--ink-line)" }}>
        <h3 className="ph-h4" style={{ margin: 0 }}>Your order</h3>
      </div>
      <div style={{ padding: "14px 20px" }}>
        {(cart.items || []).map((item: any) => {
          const title = item.product_title || item.product?.title || item.title || "Service"
          const lineTotal = (item.unit_price || 0) * (item.quantity || 1)
          return (
            <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
              <span className="ph-body-sm" style={{ color: "var(--ink-3)", flex: 1, lineHeight: 1.4 }}>
                {item.quantity > 1 && <span className="ph-num" style={{ color: "var(--ink-4)" }}>{item.quantity}× </span>}
                {title}
              </span>
              <span className="ph-body-sm ph-num" style={{ fontWeight: 600, flexShrink: 0 }}>
                {convertToLocale({ amount: lineTotal, currency_code: currency })}
              </span>
            </div>
          )
        })}
      </div>
      <div style={{ padding: "12px 20px", borderTop: "1px solid var(--ink-line)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
          <span className="ph-body-sm" style={{ color: "var(--ink-4)" }}>Subtotal</span>
          <span className="ph-body-sm ph-num" style={{ color: "var(--ink-3)" }}>
            {convertToLocale({ amount: subtotal, currency_code: currency })}
          </span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
          <span className="ph-body-sm" style={{ color: "var(--ink-4)" }}>Shipping</span>
          <span className="ph-body-sm ph-num" style={{ color: shipping === 0 ? "#2d6a4f" : "var(--ink-3)" }}>
            {!hasShippingMethod ? "—" : shipping === 0 ? "Free" : convertToLocale({ amount: shipping, currency_code: currency })}
          </span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderTop: "1px solid var(--ink-line)", paddingTop: 10 }}>
          <span className="ph-body" style={{ fontWeight: 700 }}>Total</span>
          <span className="ph-body ph-num" style={{ fontWeight: 700, fontSize: 18 }} data-testid="summary-total">
            {convertToLocale({ amount: total, currency_code: currency })}
          </span>
        </div>
      </div>
      <div style={{ padding: "10px 20px", borderTop: "1px solid var(--ink-line)", background: "#fafaf8" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 12 }}>🔒</span>
          <span className="ph-label" style={{ color: "var(--ink-4)", fontSize: 10 }}>
            Secure checkout — your details are encrypted
          </span>
        </div>
      </div>
    </div>
  )
}

// ─── main component ───────────────────────────────────────────────────────────

export default function OnePageCheckout({
  cart,
  customer,
  availableShippingMethods,
  allCountries,
  countryCode,
  isIndia,
  ipCountry,
}: Props) {
  const currency = cart.currency_code || "inr"

  // ── Analytics ──
  // GA ids on the cart → copied onto the order → Medusa can send a server-side "purchase" even when the buyer
  // never reaches the confirmation page (closed tab, PayPal return failure, late webhook). Best-effort.
  useEffect(() => {
    gaIds().then((ids) => {
      if (ids.client_id) updateCart({ metadata: { ga_client_id: ids.client_id, ga_session_id: ids.session_id } }).catch(() => {})
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.id])
  const gaItems = (cart.items || []).map((i: any) => ({ item_id: i.product_id || i.id, item_name: i.product_title || i.title, item_variant: i.variant_title || undefined, price: i.unit_price, quantity: i.quantity }))
  const gaStep = (payment_type: string) => {
    const value = Number(cart.total ?? cart.subtotal ?? 0)
    trackEcommerce("add_shipping_info", { currency, value, items: gaItems })
    trackEcommerce("add_payment_info", { currency, value, items: gaItems, ...({ payment_type } as object) } as any)
    // festival-reminder opt-in at checkout = a newsletter lead
    if (marketingOptIn) track("generate_lead", { lead_source: "checkout_reminders" })
  }

  // Countries in the cart's OWN region (INR: India; USD: ~243 intl countries).
  // Used to decide whether a chosen delivery country is native or out-of-region.
  const regionCountries = (cart.region?.countries || []).map((c: any) => ({
    iso_2: (c.iso_2 || "").toLowerCase(),
    name: c.display_name || c.name || c.iso_2 || "",
  }))
  const countries = regionCountries.length > 0
    ? regionCountries
    : [{ iso_2: countryCode, name: countryCode.toUpperCase() }]

  // The delivery-country selector shows the FULL union of countries across all
  // regions, so a buyer can ship anywhere (e.g. an INR visitor to the US, a USD
  // visitor to India). Currency NEVER changes with the delivery address — it's
  // fixed by the browsing region at cart creation. When the chosen delivery
  // country is OUTSIDE the cart's region, Medusa can't store it as the shipping
  // address (it rejects out-of-region countries), so we keep a region-valid
  // billing address on the cart and carry the real destination in order
  // metadata + apply the right cross-region shipping option. See docs/ARCHITECTURE.md.
  const selectableCountries =
    allCountries && allCountries.length > 0 ? allCountries : countries

  const countryName = (cc?: string | null) =>
    (!cc ? "" : selectableCountries.find((c) => c.iso_2.toLowerCase() === cc.toLowerCase())?.name) ||
    (cc ? cc.toUpperCase() : "")

  const inRegion = (cc?: string | null) =>
    !!cc && countries.some((c: { iso_2: string }) => c.iso_2.toLowerCase() === cc.toLowerCase())

  // Pre-select the visitor's actual country: saved cart address → IP country →
  // URL country → region's first country (last resort). Avoids defaulting to
  // an arbitrary alphabetical first entry (e.g. Afghanistan).
  const defaultCountry =
    cart.shipping_address?.country_code ||
    (inRegion(ipCountry) ? (ipCountry as string) : undefined) ||
    (inRegion(countryCode) ? countryCode : undefined) ||
    (countries[0]?.iso_2 ?? countryCode)

  const [form, setForm] = useState<AddrForm>({
    firstName: cart.shipping_address?.first_name || customer?.first_name || "",
    lastName: cart.shipping_address?.last_name || customer?.last_name || "",
    email: cart.email || customer?.email || "",
    phone: cart.shipping_address?.phone || "",
    address1: cart.shipping_address?.address_1 || "",
    address2: cart.shipping_address?.address_2 || "",
    city: cart.shipping_address?.city || "",
    postalCode: cart.shipping_address?.postal_code || "",
    // Canonicalise any prefilled state to the full name for this country (or
    // clear it if it isn't one of the country's states) so the select and the
    // validator agree.
    province: normalizeProvince(cart.shipping_address?.province, defaultCountry),
    countryCode: defaultCountry,
    sameAsBilling: true,
  })

  // Is the chosen delivery country OUTSIDE the cart's own region? If so we use
  // the cross-region escape hatch (structured delivery address in metadata + a
  // region-valid billing address on the cart). Only ever true across the India
  // boundary: an INR cart shipping abroad, or a USD cart shipping to India.
  const deliveryInRegion = inRegion(form.countryCode)

  // The cross-region shipping option — hidden from the normal cards and applied
  // automatically when the delivery country is out-of-region:
  //   • USD (Intl) cart → "Prasadham delivery to India (free)" ($0)
  //   • INR (India) cart → "International Shipping (from India)" (₹2,800)
  const crossRegionOption = isIndia
    ? availableShippingMethods.find((m) => /from india/i.test(m.name || ""))
    : availableShippingMethods.find((m) => /prasadham delivery to india/i.test(m.name || ""))
  const visibleShippingMethods = availableShippingMethods.filter(
    (m) => m.id !== crossRegionOption?.id
  )

  // Default to the actual delivery option (Free shipping / International Speed
  // Post), not the "donate / do not send" option or the hidden cross-region one.
  const defaultShippingId =
    (visibleShippingMethods.find((m) => !/donate|do not send/i.test(m.name || "")) ||
      visibleShippingMethods[0])?.id || ""
  const [selectedShipping, setSelectedShipping] = useState<string>(defaultShippingId)

  const [isPending, startTransition] = useTransition()
  // True from "Proceed to Payment" until the Razorpay modal is dismissed unpaid
  // or the page navigates away. startTransition ends as soon as the modal
  // opens, so isPending alone can't stop a second tap (a second tap would
  // create a second Razorpay order, risking a double charge).
  const razorpayInFlight = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  // Combined terms-acceptance + marketing-consent checkbox — required to
  // place an order (there was previously NO terms/consent UI at all in this
  // live checkout). Travels to the backend as cart/order metadata (see
  // buildCheckoutPayload) rather than a function argument, since the PayPal
  // flow completes the order from a separate page after a full redirect.
  const [consentChecked, setConsentChecked] = useState(false)
  // Separate from consentChecked (Terms/Refund/Privacy, mandatory to purchase)
  // — marketing consent must be its own, non-blocking checkbox, never bundled
  // with required legal agreement. Defaults to checked (positive framing,
  // easy to uncheck) per Mani's explicit direction.
  const [marketingOptIn, setMarketingOptIn] = useState(true)

  const patch = useCallback((p: Partial<AddrForm>) => {
    setForm((prev) => ({ ...prev, ...p }))
    setFieldErrors({})
  }, [])

  const [billing, setBilling] = useState<BillingAddr>({
    firstName: cart.billing_address?.first_name || "",
    lastName: cart.billing_address?.last_name || "",
    phone: cart.billing_address?.phone || "",
    address1: cart.billing_address?.address_1 || "",
    address2: cart.billing_address?.address_2 || "",
    city: cart.billing_address?.city || "",
    postalCode: cart.billing_address?.postal_code || "",
    province: normalizeProvince(
      cart.billing_address?.province,
      cart.billing_address?.country_code || defaultCountry
    ),
    countryCode: cart.billing_address?.country_code || defaultCountry,
  })
  const patchBilling = useCallback((p: Partial<BillingAddr>) => {
    setBilling((prev) => ({ ...prev, ...p }))
    setFieldErrors({})
  }, [])

  // Unticking "Billing address same as delivery address" opens the billing
  // fields pre-filled with a copy of the delivery address, so the buyer only
  // edits what differs instead of typing it all again.
  const setSameAsBilling = (same: boolean) => {
    if (!same) {
      setBilling({
        firstName: form.firstName,
        lastName: form.lastName,
        phone: form.phone,
        address1: form.address1,
        address2: form.address2,
        city: form.city,
        postalCode: form.postalCode,
        province: form.province,
        countryCode: form.countryCode,
      })
    }
    patch({ sameAsBilling: same })
  }

  const router = useRouter()

  // Delivery country change: set the address country ONLY. We deliberately do
  // NOT switch the cart's region/currency here — currency is anchored to where
  // the visitor is browsing, never to the delivery address (see comment on
  // selectableCountries and docs/ARCHITECTURE.md). If the chosen country is
  // outside the cart's region, `outOfRegion` flips and the escape-hatch flow
  // (region-valid billing + structured delivery metadata) takes over — the
  // cart region/currency still never changes.
  const chooseCountry = (iso: string) => {
    // Keep the state only if it belongs to the new country's list (free text
    // is kept as-is for free-text countries).
    patch({ countryCode: iso, province: normalizeProvince(form.province, iso) })
  }

  // Apply the chosen shipping method to the cart and refresh, so the order
  // summary total (which includes shipping) updates immediately. This is the
  // standard one-page-checkout behavior — selection must move the total.
  const chooseShipping = useCallback(
    (id: string) => {
      setSelectedShipping(id)
      if (!id) return
      startTransition(async () => {
        try {
          await setShippingMethod({ cartId: cart.id, shippingMethodId: id })
          router.refresh()
        } catch (e) {
          logCheckoutError("set_shipping", e, { cartId: cart.id, shippingMethodId: id })
        }
      })
    },
    [cart.id, router]
  )

  const isDigitalOnly = availableShippingMethods.length === 0

  // Delivery is to a country outside the cart's own region → use the escape
  // hatch (structured delivery address → metadata; region-valid billing on the
  // cart; auto-apply the cross-region shipping option).
  const outOfRegion = !isDigitalOnly && !deliveryInRegion


  // Whenever the delivery region-membership flips, apply the correct shipping
  // option so the summary total is always right: out-of-region → the hidden
  // cross-region option (free to India / ₹2,800 abroad); in-region → the normal
  // default. Runs on mount too (initial default), and never fights a manual
  // in-region card selection (that goes through chooseShipping directly and
  // doesn't change outOfRegion).
  const prevOutRef = useRef<boolean | null>(null)
  useEffect(() => {
    if (isDigitalOnly) return
    if (prevOutRef.current === outOfRegion) return
    prevOutRef.current = outOfRegion
    const targetId = outOfRegion ? crossRegionOption?.id : defaultShippingId
    if (targetId) chooseShipping(targetId)
  }, [outOfRegion, isDigitalOnly, crossRegionOption?.id, defaultShippingId, chooseShipping])

  // Client-optimistic order totals: reflect the selected shipping amount
  // immediately. retrieveCart() is force-cached, so the summary can't wait on a
  // server refresh — and these ALSO drive the charged amount, so what the
  // customer sees is exactly what they pay.
  const itemSubtotal = (cart as any).item_subtotal ?? cart.subtotal ?? 0
  const taxTotal = (cart as any).tax_total ?? 0
  const shippingAmount =
    availableShippingMethods.find((m) => m.id === selectedShipping)?.amount ?? 0
  const hasShippingSelected = !!selectedShipping
  const displayTotal = itemSubtotal + shippingAmount + taxTotal

  // Apply the selected shipping method and return the cart's AUTHORITATIVE total
  // (server-computed, incl. that method). Used as the charged amount so the
  // charge always equals the final order total. Throws on failure — we must not
  // charge with the wrong/stale shipping method applied.
  const applyShippingAndGetTotal = async (): Promise<number | null> => {
    if (!selectedShipping) return null
    const updated: any = await setShippingMethod({
      cartId: cart.id,
      shippingMethodId: selectedShipping,
    })
    return typeof updated?.total === "number" ? updated.total : null
  }

  // City + state rules (shared with the account address forms):
  //  • City: required, trimmed, ≥ 2 letters (digits-only fails).
  //  • State: required — from the list for in/us/ca/au, else free text ≥ 2 letters.
  const checkCityState = (
    a: { city: string; province: string; countryCode: string },
    prefix: "" | "b_",
    errs: Record<string, string>
  ) => {
    const c = validateCity(a.city)
    if (c) errs[`${prefix}city`] = c
    const p = validateProvince(a.province, a.countryCode)
    if (p) errs[`${prefix}province`] = p
  }

  const checkBilling = (errs: Record<string, string>) => {
    if (!billing.firstName.trim()) errs.b_firstName = "Required"
    if (!billing.lastName.trim()) errs.b_lastName = "Required"
    if (!billing.address1.trim()) errs.b_address1 = "Required"
    const bp = phoneError(billing.phone)
    if (bp) errs.b_phone = bp
    if (postcodeRequired(billing.countryCode) && !billing.postalCode.trim()) errs.b_postalCode = "Required"
    checkCityState(billing, "b_", errs)
  }

  // Scroll to (and focus) the first invalid field in page order.
  const scrollToFirstError = (errs: Record<string, string>) => {
    if (typeof document === "undefined") return
    const first = Array.from(document.querySelectorAll<HTMLElement>("[data-field]")).find(
      (el) => !!errs[el.dataset.field || ""]
    )
    if (!first) return
    first.scrollIntoView({ behavior: "smooth", block: "center" })
    first.querySelector<HTMLElement>("input, select, textarea")?.focus({ preventScroll: true })
  }

  const validate = () => {
    const errs: Record<string, string> = {}
    const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())
    if (!form.firstName.trim()) errs.firstName = "Required"
    if (!form.lastName.trim()) errs.lastName = "Required"
    if (!form.email.trim()) errs.email = "Required"
    else if (!emailOk) errs.email = "Enter a valid email"
    if (!form.address1.trim()) errs.address1 = "Required"
    // Phone is mandatory whenever something ships: couriers (especially
    // international ones) need it to deliver. Digital-only carts don't show it.
    if (!isDigitalOnly) {
      const pe = phoneError(form.phone, "Phone number is required for delivery")
      if (pe) errs.phone = pe
      if (postcodeRequired(form.countryCode) && !form.postalCode.trim()) errs.postalCode = "Required"
    }
    if (isDigitalOnly) {
      // Delivery form isn't rendered for digital-only carts (legacy check kept).
      if (!form.city.trim()) errs.city = "Required"
    } else {
      checkCityState(form, "", errs)
    }

    if (outOfRegion) {
      // The cross-region option is auto-applied; if the backend option is
      // missing we must NOT let the order proceed with no valid shipping.
      if (!crossRegionOption?.id) {
        errs.shipping = `Shipping to ${countryName(form.countryCode)} isn't available yet — please contact support.`
      }
      // A region-valid billing address is mandatory (it becomes the cart's
      // Medusa shipping/billing address; the delivery country can't).
      checkBilling(errs)
    } else {
      // In-region: a shipping method must be chosen when physical delivery
      // applies, and billing is required only when it differs from delivery.
      if (visibleShippingMethods.length > 0 && !selectedShipping) {
        errs.shipping = "Please choose a delivery option"
      }
      if (!form.sameAsBilling) checkBilling(errs)
    }

    if (!consentChecked) {
      errs.consent = "Please accept to continue"
    }

    setFieldErrors(errs)
    const ok = Object.keys(errs).length === 0
    if (!ok) scrollToFirstError(errs)
    return ok
  }

  // Build the address + metadata payload for saveAddressesForCheckout.
  //  • In-region: the form IS the Medusa shipping address.
  //  • Out-of-region: the form is the REAL delivery address, which can't be the
  //    region-locked Medusa address — so a region-valid billing address goes on
  //    the cart (keeping currency correct) and the destination rides in
  //    structured order metadata (+ a human-readable string and the legacy
  //    ship_to_india flag for backward-compatible rendering on the backend).
  const buildCheckoutPayload = (gateway: "razorpay" | "paypal") => {
    if (outOfRegion) {
      const destIsIndia = form.countryCode.toLowerCase() === "in"
      const structured = {
        first_name: form.firstName,
        last_name: form.lastName,
        address_1: form.address1,
        address_2: form.address2,
        city: form.city.trim(),
        province: form.province.trim(),
        postal_code: form.postalCode,
        country_code: form.countryCode.toLowerCase(),
        phone: form.phone,
        email: form.email,
      }
      const text = [
        `${form.firstName} ${form.lastName}`.trim(),
        form.address1,
        form.address2,
        [form.city.trim(), form.province.trim(), form.postalCode].filter(Boolean).join(", "),
        countryName(form.countryCode),
        form.phone && `Phone: ${form.phone}`,
      ]
        .filter(Boolean)
        .join("\n")
      return {
        firstName: billing.firstName,
        lastName: billing.lastName,
        email: form.email,
        phone: billing.phone,
        address1: billing.address1,
        address2: billing.address2,
        city: billing.city.trim(),
        postalCode: billing.postalCode,
        province: billing.province.trim(),
        countryCode: billing.countryCode,
        sameAsBilling: true,
        metadata: {
          payment_gateway: gateway,
          alt_delivery: true,
          alt_delivery_country: form.countryCode.toLowerCase(),
          alt_delivery_address: JSON.stringify(structured),
          ship_to_india: destIsIndia,
          india_delivery_address: text,
          marketing_opt_in: marketingOptIn,
        },
      }
    }
    return {
      ...form,
      city: form.city.trim(),
      province: form.province.trim(),
      billing: form.sameAsBilling
        ? undefined
        : { ...billing, city: billing.city.trim(), province: billing.province.trim() },
      metadata: {
        payment_gateway: gateway,
        alt_delivery: false,
        alt_delivery_country: "",
        alt_delivery_address: "",
        ship_to_india: false,
        india_delivery_address: "",
        marketing_opt_in: marketingOptIn,
      },
    }
  }

  // ── Razorpay ────────────────────────────────────────────────────────────────

  const handleRazorpay = () => {
    if (razorpayInFlight.current) return
    if (!validate()) return
    gaStep("razorpay")
    setError(null)

    const RAZORPAY_KEY_ID = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || ""
    if (!RAZORPAY_KEY_ID) {
      setError("Payment gateway not configured. Please contact support.")
      return
    }

    razorpayInFlight.current = true
    startTransition(async () => {
      try {
        await saveAddressesForCheckout(buildCheckoutPayload("razorpay"))
        // Authoritative total = cart total AFTER the selected shipping method is
        // applied. Charging this guarantees charge === final order total.
        const cartTotal = await applyShippingAndGetTotal()
        const chargeTotal = cartTotal ?? displayTotal

        const loaded = await loadRazorpayScript()
        if (!loaded) throw new Error("Failed to load payment gateway.")

        const order = await createRazorpayOrder({
          id: cart.id,
          total: chargeTotal,
          currency_code: currency,
        } as any)
        if (!order) throw new Error("Could not create payment order.")

        const rzp = new window.Razorpay({
          key: RAZORPAY_KEY_ID,
          amount: order.amount,
          currency: order.currency,
          name: "PariharaOnline",
          description: "Temple Services & Prasad",
          order_id: order.id,
          prefill: {
            name: `${form.firstName} ${form.lastName}`,
            email: form.email,
            contact: form.phone,
          },
          theme: { color: "#b6442e" },
          handler: async (response: any) => {
            const rzpRefs = {
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
            }
            // Set once /verify confirms the signature: from then on the
            // customer HAS paid, so no failure below may show "payment failed".
            let verified = false
            try {
              const verifyRes = await fetch("/api/payments/razorpay/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  cart_id: cart.id,
                  ...rzpRefs,
                  razorpay_signature: response.razorpay_signature,
                }),
              })
              if (!verifyRes.ok) throw new Error("Payment verification failed.")
              verified = true
              // The real charge is Razorpay's (already verified). Medusa needs
              // a processable payment session (system provider) for
              // cart.complete() to create the order. But a backend webhook may
              // have ALREADY completed this cart (or given it a session) — and
              // initiating a session on a completed cart deletes the authorized
              // session, leaving the order "not paid". So only initiate when
              // the cart is neither completed nor already has a session.
              const state = await getCartCompletionState(cart.id)
              if (!state.completed && !state.hasProcessableSession) {
                await initiatePaymentSession(cart, { provider_id: "pp_system_default" })
              } else {
                logCheckoutEvent("razorpay_session_init_skipped", {
                  cartId: cart.id,
                  ...state,
                  ...rzpRefs,
                })
              }
              // Completing an already-completed cart returns the existing order.
              // Navigate explicitly (a server-action redirect from here doesn't
              // reliably drive client navigation).
              const result = await completeCartAndGetOrder(cart.id)
              if (!result.ok) throw new Error(result.reason || "order_not_created")
              logCheckoutEvent("razorpay_complete_ok", {
                cartId: cart.id,
                orderId: result.orderId,
                ...rzpRefs,
              })
              window.location.href = localizeHref(
                result.countryCode || countryCode,
                `/order/${result.orderId}/confirmed`
              )
            } catch (err: any) {
              logCheckoutError("razorpay_verify", err, {
                cartId: cart.id,
                currency,
                total: displayTotal,
                verified,
                ...rzpRefs,
              })
              // Charged (or possibly charged) but order confirmation failed —
              // capture the attempt WITH the razorpay_payment_id so staff can
              // reconcile the real charge against Razorpay. MAN-21.
              await reportFailedCheckout(
                cart.id,
                `${verified ? "razorpay_paid_complete_failed" : "razorpay_verify_or_complete"}:${err?.message || "error"}`,
                "razorpay",
                rzpRefs
              )
              // Razorpay only calls this handler after a successful payment, so
              // whatever failed above (verify request, session init, cart
              // completion), the customer HAS paid. Never tell them it failed:
              // the reconciler finalizes the order and staff are only alerted
              // if it truly can't.
              window.location.href = localizeHref(
                countryCode,
                `/checkout/payment-error?reason=paid_pending_order&pid=${encodeURIComponent(response.razorpay_payment_id || "")}`
              )
            }
          },
          // Closed without paying: allow trying again.
          modal: { ondismiss: () => { razorpayInFlight.current = false } },
        })
        rzp.open()
      } catch (err: any) {
        razorpayInFlight.current = false
        logCheckoutError("razorpay_init", err, { cartId: cart.id, currency, total: displayTotal })
        await reportFailedCheckout(cart.id, `razorpay_init:${err?.message || "error"}`, "razorpay")
        setError(err.message || "Payment failed. Please try again.")
      }
    })
  }

  // ── PayPal ──────────────────────────────────────────────────────────────────

  const handlePaypal = () => {
    if (!validate()) return
    gaStep("paypal")
    setError(null)

    startTransition(async () => {
      try {
        await saveAddressesForCheckout(buildCheckoutPayload("paypal"))
        const cartTotal = await applyShippingAndGetTotal()
        const chargeTotal = cartTotal ?? displayTotal

        const base = getBaseUrl()
        const returnUrl = `${base}/checkout/paypal-return?cartId=${cart.id}`
        const cancelUrl = `${base}/checkout/payment-error?reason=cancelled`

        const res = await fetch("/api/payments/paypal/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: chargeTotal,
            currency: "USD",
            description: "PariharaOnline - Temple Services",
            return_url: returnUrl,
            cancel_url: cancelUrl,
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(
            data?.error || "Could not create PayPal order. Please try again or use another payment method."
          )
        }

        // Orders v2 returns the buyer-approval URL as rel "payer-action"
        // (current) or "approve" (older). Redirect the buyer there to approve
        // and pay; on return, /checkout/paypal-return captures the order.
        const approveLink = (data.links || []).find(
          (l: any) => l.rel === "payer-action" || l.rel === "approve"
        )
        if (!approveLink?.href) {
          logCheckoutError("paypal_no_approve_link", "no approve/payer-action link", {
            cartId: cart.id,
            id: data.id,
          })
          throw new Error("PayPal did not return an approval link. Please try again or use another payment method.")
        }
        window.location.href = approveLink.href
      } catch (err: any) {
        logCheckoutError("paypal_init", err, { cartId: cart.id, currency, total: displayTotal })
        await reportFailedCheckout(cart.id, `paypal_init:${err?.message || "error"}`, "paypal")
        setError(err.message || "PayPal setup failed. Please try again.")
      }
    })
  }

  return (
    <div className="checkout-layout">
      {/* Mobile order summary accordion — hidden on desktop */}
      <div className="co-mobile-only">
        <MobileOrderSummary
          cart={cart}
          currency={currency}
          subtotal={itemSubtotal}
          shipping={shippingAmount}
          hasShipping={hasShippingSelected}
          total={displayTotal}
        />
      </div>

      {/* ── Left — form ──────────────────────────────────────────── */}
      <div>
        {/* Delivery address — the country selector shows ALL countries. Picking
            a country outside the cart's region flips into the cross-region flow
            (structured address → metadata; a region-valid billing address is
            collected below; currency never changes). */}
        <section className="co-section">
          <SectionLabel>Delivery address</SectionLabel>
          {isDigitalOnly ? (
            <div style={{ padding: "10px 14px", background: "#e8f5ee", borderRadius: 8 }}>
              <p className="ph-body-sm" style={{ color: "#2d6a4f", margin: 0 }}>
                Only digital products in cart — no physical address needed.
              </p>
            </div>
          ) : (
            <>
              <AddressForm form={form} onChange={patch} countries={selectableCountries} fieldErrors={fieldErrors} onCountryChange={chooseCountry} />
              {outOfRegion && (
                <div
                  style={{
                    marginTop: 16, padding: "12px 14px", borderRadius: 10,
                    border: "1.5px solid var(--sindoor)", background: "#f7f4f1",
                  }}
                >
                  <p className="ph-body-sm" style={{ color: "var(--ink-2)", margin: 0 }}>
                    Delivering to{" "}
                    <span style={{ color: "var(--sindoor)", fontWeight: 600 }}>{countryName(form.countryCode)}</span>.{" "}
                    {form.countryCode.toLowerCase() === "in"
                      ? "Prasadham ships free to India."
                      : "International shipping applies."}{" "}
                    You’ll be charged in {currency.toUpperCase()} — enter your billing address (in your own country) below.
                  </p>
                </div>
              )}
            </>
          )}
        </section>

        {/* Shipping options — shown only for in-region delivery. Out-of-region
            auto-applies the cross-region option (free to India / ₹2,800 abroad),
            so there's nothing to choose; we surface it as a note instead. */}
        {!isDigitalOnly && deliveryInRegion && (
          <section className="co-section" data-field="shipping">
            <SectionLabel>Prasad delivery</SectionLabel>
            <ShippingCards
              methods={visibleShippingMethods}
              selected={selectedShipping}
              onSelect={chooseShipping}
              currency={currency}
              isIndia={isIndia}
            />
            {fieldErrors.shipping && (
              <p style={{ fontSize: 12, color: "var(--sindoor)", marginTop: 8, marginBottom: 0 }}>
                {fieldErrors.shipping}
              </p>
            )}
          </section>
        )}
        {!isDigitalOnly && outOfRegion && crossRegionOption && (
          <section className="co-section">
            <SectionLabel>Prasad delivery</SectionLabel>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "16px 18px", border: "1.5px solid var(--ink-line)", borderRadius: 10, background: "#f7f4f1" }}>
              <span className="ph-body" style={{ fontWeight: 600 }}>{crossRegionOption.name}</span>
              <span className="ph-label ph-num" style={{ fontWeight: 700 }}>
                {fmtPrice(crossRegionOption.amount ?? null, currency)}
              </span>
            </div>
            {fieldErrors.shipping && (
              <p style={{ fontSize: 12, color: "var(--sindoor)", marginTop: 8, marginBottom: 0 }}>
                {fieldErrors.shipping}
              </p>
            )}
          </section>
        )}

        {/* Billing address.
            • In-region: optional (same-as-delivery checkbox, as before).
            • Out-of-region: REQUIRED — this region-valid address becomes the
              cart's Medusa shipping/billing address (the delivery country can't),
              keeping the cart currency correct. */}
        {!isDigitalOnly && outOfRegion ? (
          <section className="co-section">
            <SectionLabel>Billing address</SectionLabel>
            <p className="ph-body-sm" style={{ color: "var(--ink-4)", marginTop: -6, marginBottom: 12 }}>
              Your payment / card address (in {currency.toUpperCase()} region). The prasadham still ships to {countryName(form.countryCode)}.
            </p>
            <BillingForm
              form={billing}
              onChange={patchBilling}
              countries={countries}
              fieldErrors={fieldErrors}
            />
          </section>
        ) : (
          <section className="co-section">
            <SectionLabel>Billing address</SectionLabel>
            <BillingCheckbox
              checked={form.sameAsBilling}
              onChange={setSameAsBilling}
            />
            {!form.sameAsBilling && (
              <BillingForm
                form={billing}
                onChange={patchBilling}
                countries={countries}
                fieldErrors={fieldErrors}
              />
            )}
          </section>
        )}

        {/* Payment */}
        <section className="co-section co-section-last">
          <SectionLabel>Payment</SectionLabel>

          {/* Payment method logos + button */}
          <PaymentSection
            isIndia={isIndia}
            isPending={isPending}
            error={error}
            consentChecked={consentChecked}
            onConsentChange={setConsentChecked}
            consentError={fieldErrors.consent}
            marketingOptIn={marketingOptIn}
            onMarketingOptInChange={setMarketingOptIn}
            onPay={(provider) => (provider === "paypal" ? handlePaypal() : handleRazorpay())}
          />
        </section>
      </div>

      {/* ── Right — desktop summary ───────────────────────────────── */}
      <div className="checkout-summary-col">
        <div style={{ position: "sticky", top: 80 }}>
          <OrderSummary
            cart={cart}
            currency={currency}
            subtotal={itemSubtotal}
            shipping={shippingAmount}
            hasShipping={hasShippingSelected}
            total={displayTotal}
          />
        </div>
      </div>

      <style>{`
        /* ── Layout ──────────────────────────────────────────────── */
        .checkout-layout {
          display: flex;
          flex-direction: column;
          gap: 0;
        }
        .checkout-summary-col { display: none; }
        /* Base (mobile) — declared BEFORE the media query so the desktop
           overrides below win on ≥1024px. (Previously this was after the
           media query and leaked into desktop, keeping the mobile summary in
           the grid and pushing the form into the 320px column.) */
        .co-mobile-only { display: block; }
        @media (min-width: 1024px) {
          .checkout-layout {
            display: grid;
            grid-template-columns: 1fr 320px;
            gap: 48px;
            align-items: start;
          }
          .co-mobile-only { display: none; }
          .checkout-summary-col { display: block; }
        }

        /* Mobile order summary */
        .co-mobile-summary {
          border: 1px solid var(--ink-line);
          border-radius: 10px;
          overflow: hidden;
          margin-bottom: 20px;
          background: var(--paper);
        }
        .co-mobile-summary-toggle {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 16px;
          background: none;
          border: none;
          cursor: pointer;
          gap: 10;
        }

        /* Section spacing */
        .co-section { margin-bottom: 24px; }
        .co-section-last { margin-bottom: 0; }
        @media (max-width: 767px) {
          .co-section { margin-bottom: 20px; }
        }

        /* 2-col on desktop, 1-col on mobile */
        .co-2col {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }
        @media (max-width: 767px) {
          .co-2col {
            grid-template-columns: 1fr;
            gap: 10px;
          }
        }

        /* Inputs: prevent iOS zoom (must be ≥16px) */
        .co-input,
        .co-input::placeholder {
          font-size: 16px !important;
        }

        /* Sticky pay bar on mobile */
        .co-pay-bar {
          position: sticky;
          bottom: 0;
          left: 0;
          right: 0;
          background: var(--paper);
          border-top: 1px solid var(--ink-line);
          padding: 14px 0 calc(14px + env(safe-area-inset-bottom, 0px));
          margin-top: 8px;
          z-index: 30;
        }
        @media (min-width: 1024px) {
          .co-pay-bar {
            position: static;
            border-top: 1px solid var(--ink-line);
            padding: 24px 0 0;
            margin-top: 28px;
            background: transparent;
          }
        }
      `}</style>
    </div>
  )
}

// ─── section label ────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <span className="ph-label" style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", color: "var(--ink-4)", textTransform: "uppercase" }}>
        {children}
      </span>
      <div style={{ height: 1, background: "var(--ink-line)", marginTop: 6 }} />
    </div>
  )
}

// ─── billing checkbox (shared between India and Intl) ─────────────────────────

function BillingCheckbox({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", marginBottom: 16 }}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        style={{ width: 18, height: 18, accentColor: "var(--sindoor)", flexShrink: 0 }}
      />
      <span className="ph-body-sm" style={{ color: "var(--ink-3)" }}>
        Billing address same as delivery address
      </span>
    </label>
  )
}

// ─── India payment section ────────────────────────────────────────────────────

function PaymentRadio({
  selected,
  onSelect,
  title,
  subtitle,
}: {
  selected: boolean
  onSelect: () => void
  title: string
  subtitle: string
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      style={{
        display: "flex", alignItems: "flex-start", gap: 12, width: "100%",
        padding: "16px 18px", textAlign: "left",
        border: `1.5px solid ${selected ? "var(--sindoor)" : "var(--ink-line)"}`,
        borderRadius: 10, background: selected ? "#f7f4f1" : "var(--paper)",
        cursor: "pointer", marginBottom: 12, transition: "border-color 0.15s",
      }}
    >
      <span style={{
        width: 18, height: 18, borderRadius: "50%", flexShrink: 0, marginTop: 2,
        border: `2px solid ${selected ? "var(--sindoor)" : "var(--ink-line)"}`,
        background: selected ? "var(--sindoor)" : "transparent",
        display: "inline-flex", alignItems: "center", justifyContent: "center",
      }}>
        {selected && <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#fff" }} />}
      </span>
      <span style={{ display: "inline-flex", flexDirection: "column", gap: 3 }}>
        <span className="ph-body" style={{ fontWeight: 600 }}>{title}</span>
        <span className="ph-body-sm" style={{ color: "var(--ink-4)", lineHeight: 1.5 }}>{subtitle}</span>
      </span>
    </button>
  )
}

// ─── payment section: radio choice + compact "Pay online" button ──────────────

function PaymentSection({
  isIndia,
  isPending,
  error,
  consentChecked,
  onConsentChange,
  consentError,
  marketingOptIn,
  onMarketingOptInChange,
  onPay,
}: {
  isIndia: boolean
  isPending: boolean
  error: string | null
  consentChecked: boolean
  onConsentChange: (checked: boolean) => void
  consentError?: string
  marketingOptIn: boolean
  onMarketingOptInChange: (checked: boolean) => void
  onPay: (provider: "razorpay" | "paypal") => void
}) {
  // International carts default to PayPal (Razorpay's international card payments
  // have a higher failure rate); Razorpay stays selectable. India is
  // Razorpay-only.
  const [provider, setProvider] = useState<"razorpay" | "paypal">(
    isIndia ? "razorpay" : "paypal"
  )
  // India: Razorpay only — PayPal is not offered, keep the selection on Razorpay.
  useEffect(() => {
    if (isIndia && provider !== "razorpay") setProvider("razorpay")
  }, [isIndia, provider])

  return (
    <div>
      <div role="radiogroup" aria-label="Payment method">
        {/* International carts: PayPal listed first as the default option. */}
        {!isIndia && (
          <PaymentRadio
            selected={provider === "paypal"}
            onSelect={() => setProvider("paypal")}
            title="PayPal"
            subtitle="All international cards, including AMEX"
          />
        )}
        <PaymentRadio
          selected={provider === "razorpay"}
          onSelect={() => setProvider("razorpay")}
          title="Pay by Credit / Debit / UPI (powered by Razorpay)"
          subtitle="UPI payments, Wallets, VISA and Mastercard (International cards accepted except AMEX)"
        />
      </div>

      <div className="co-pay-bar">
        {error && (
          <div style={{ padding: "10px 14px", background: "#fef2f0", border: "1px solid #fbc6be", borderRadius: 8, marginBottom: 12 }}>
            <p className="ph-body-sm" style={{ color: "var(--sindoor)", margin: 0 }}>{error}</p>
          </div>
        )}
        <label
          data-field="consent"
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
            marginBottom: 14,
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => onConsentChange(e.target.checked)}
            style={{ marginTop: 3, flexShrink: 0 }}
          />
          <span className="ph-body-sm" style={{ color: "var(--ink-3)", lineHeight: 1.5 }}>
            I agree to the{" "}
            <a href="/terms" target="_blank" className="underline">Terms of Use</a>,{" "}
            <a href="/refund" target="_blank" className="underline">Refund Policy</a> and{" "}
            <a href="/privacy" target="_blank" className="underline">Privacy Policy</a>.
          </span>
        </label>
        {consentError && (
          <p className="ph-body-sm" style={{ color: "var(--sindoor)", marginTop: -8, marginBottom: 12 }}>
            {consentError}
          </p>
        )}
        <label
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
            marginBottom: 14,
            cursor: "pointer",
            background: "var(--paper-2, #faf7f2)",
            border: "1px solid var(--ink-line)",
            borderRadius: 8,
            padding: "10px 12px",
          }}
        >
          <input
            type="checkbox"
            checked={marketingOptIn}
            onChange={(e) => onMarketingOptInChange(e.target.checked)}
            style={{ marginTop: 3, flexShrink: 0, accentColor: "var(--sindoor)", width: 18, height: 18 }}
          />
          <span className="ph-body-sm" style={{ color: "var(--ink-3)", lineHeight: 1.5 }}>
            🪔 Yes, remind me about upcoming festivals — send me the Hindu calendar and festival-day pooja
            reminders so I never miss an auspicious date. Unsubscribe anytime.
          </span>
        </label>
        <button
          type="button"
          onClick={() => onPay(provider)}
          disabled={isPending || !consentChecked}
          className="ph-btn ph-btn-sindoor"
          data-testid="pay-online"
          style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            width: "auto", padding: "13px 30px", fontSize: 16, fontWeight: 700,
            opacity: isPending || !consentChecked ? 0.6 : 1,
            cursor: isPending || !consentChecked ? "not-allowed" : "pointer",
          }}
        >
          {isPending ? "Processing…" : "Proceed to Payment →"}
        </button>
        <p className="ph-body-sm" style={{ color: "var(--ink-4)", marginTop: 10, display: "flex", alignItems: "center", gap: 5 }}>
          <span>🔒</span> Encrypted and secure
        </p>
        <p className="ph-body-sm" style={{ color: "var(--ink-3)", marginTop: 6 }}>
          Stuck or have a question?{" "}
          <a
            href={waLink("Hi, I need help completing my order on PariharaOnline.")}
            target="_blank"
            rel="noreferrer"
            style={{ color: "#1a7f45", fontWeight: 700 }}
          >
            WhatsApp {CONTACT.whatsappDisplay}
          </a>
        </p>
      </div>
    </div>
  )
}
