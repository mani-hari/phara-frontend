import { HttpTypes } from "@medusajs/types"
import React from "react"
import { getPricesForVariant } from "@lib/util/get-product-price"

type OptionSelectProps = {
  option: HttpTypes.StoreProductOption
  current: string | undefined
  updateOption: (title: string, value: string) => void
  title: string
  disabled: boolean
  /** When given and the product has a single option, each choice shows its own price. */
  product?: HttpTypes.StoreProduct
  "data-testid"?: string
}

// Option titles in Medusa read like "Select One (mandatory)"; show a plain heading instead.
function headingFor(title: string): string {
  const t = title.replace(/\bselect\b/gi, "").replace(/\(mandatory\)/gi, "").replace(/\s+/g, " ").trim()
  return !t || /^one$/i.test(t) ? "Choose your package" : `Choose ${t.toLowerCase()}`
}

// Stacked, full-width choices: long package names wrap instead of overflowing fixed-height buttons.
const OptionSelect: React.FC<OptionSelectProps> = ({ option, current, updateOption, title, product, "data-testid": dataTestId, disabled }) => {
  const values = (option.values ?? []).map((v) => v.value)
  const singleOption = (product?.options?.length ?? 0) === 1
  const priceFor = (value: string): string | null => {
    if (!product || !singleOption) return null
    const variant = product.variants?.find((v) => v.options?.some((o) => o.option_id === option.id && o.value === value))
    try {
      return variant ? getPricesForVariant(variant)?.calculated_price ?? null : null
    } catch {
      return null
    }
  }

  return (
    <fieldset style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
      <legend className="ph-label" style={{ marginBottom: 10, color: "var(--ink-2)" }}>
        {headingFor(title)}
      </legend>
      <div role="radiogroup" data-testid={dataTestId} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {values.map((v) => {
          const selected = v === current
          const price = priceFor(v)
          return (
            <button
              type="button"
              role="radio"
              aria-checked={selected}
              key={v}
              onClick={() => updateOption(option.id, v)}
              disabled={disabled}
              data-testid="option-button"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                width: "100%",
                textAlign: "left",
                padding: "12px 14px",
                borderRadius: 10,
                border: `1.5px solid ${selected ? "var(--sindoor)" : "var(--ink-line)"}`,
                background: selected ? "var(--sindoor-soft, #f4e3dc)" : "var(--paper)",
                cursor: disabled ? "default" : "pointer",
                transition: "border-color 120ms, background 120ms",
              }}
            >
              <span
                aria-hidden
                style={{
                  width: 18,
                  height: 18,
                  flexShrink: 0,
                  borderRadius: 999,
                  border: `2px solid ${selected ? "var(--sindoor)" : "var(--ink-line-2, #c9bca6)"}`,
                  boxShadow: selected ? "inset 0 0 0 3px var(--paper)" : "none",
                  background: selected ? "var(--sindoor)" : "transparent",
                }}
              />
              <span style={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: 1.4, color: "var(--ink)", fontWeight: selected ? 600 : 500 }}>{v}</span>
              {price && <span style={{ flexShrink: 0, fontSize: 15, fontWeight: 600, color: "var(--ink-2)" }}>{price}</span>}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export default OptionSelect
