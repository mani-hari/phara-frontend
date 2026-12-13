"use client"

import { addToCart } from "@lib/data/cart"
import { trackEcommerce } from "@lib/analytics"
import AddedToast from "./added-toast"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@medusajs/ui"
import Divider from "@modules/common/components/divider"
import QuantitySelector from "@modules/common/components/quantity-selector"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import PujaDetailsForm, {
  PujaDetails,
  emptyDevotee,
} from "@modules/puja/components/puja-details-form"
import { isEqual } from "lodash"
import { useParams, usePathname, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import ProductPrice from "../product-price"
import MobileActions from "./mobile-actions"
import { useRouter } from "next/navigation"

type ProductActionsProps = {
  stickyWhen?: "after" | "away"
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
  showPujaDetails?: boolean
  showPrice?: boolean
  buttonClassName?: string
  buttonText?: string
}

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce(
    (acc: Record<string, string>, varopt: any) => {
      acc[varopt.option_id] = varopt.value
      return acc
    },
    {}
  )
}

const initialPujaDetails: PujaDetails = {
  devotees: [{ ...emptyDevotee }],
  date_preference: "",
  sankalpam_notes: "",
}

export default function ProductActions({
  product,
  disabled,
  showPujaDetails = true,
  showPrice = true,
  buttonClassName,
  buttonText,
  stickyWhen = "after",
}: ProductActionsProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [options, setOptions] = useState<Record<string, string | undefined>>(() => {
    if (product.variants?.length === 1) {
      return optionsAsKeymap(product.variants[0].options) ?? {}
    }
    // A shared link with ?v_id keeps its choice; otherwise single-option products start on the first
    // package shown, so the price and the Book button are live straight away (owner, Dec 2026).
    const fromUrl = product.variants?.find((v) => v.id === searchParams.get("v_id"))
    if (fromUrl) return optionsAsKeymap(fromUrl.options) ?? {}
    const only = product.options?.length === 1 ? product.options[0] : undefined
    const first = only?.values?.[0]?.value
    return only && first ? { [only.id]: first } : {}
  })
  const [quantity, setQuantity] = useState(1)
  const [isAdding, setIsAdding] = useState(false)
  const [pujaDetails, setPujaDetails] =
    useState<PujaDetails>(initialPujaDetails)
  const [showPujaForm, setShowPujaForm] = useState(false)
  const countryCode = useParams().countryCode as string

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return
    }

    return product.variants.find((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  const setOptionValue = (optionId: string, value: string) => {
    setOptions((prev) => ({
      ...prev,
      [optionId]: value,
    }))
  }

  const isValidVariant = useMemo(() => {
    return product.variants?.some((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  useEffect(() => {
    // Single-variant products have nothing to pick, so keep their URL clean —
    // never append ?v_id. The param only earns its place on multi-variant
    // products, where it drives variant-specific images (server-rendered) and
    // makes the selected variant shareable / refresh-safe.
    if ((product.variants?.length ?? 0) <= 1) {
      return
    }

    const params = new URLSearchParams(searchParams.toString())
    const value = isValidVariant ? selectedVariant?.id : null

    if (params.get("v_id") === value) {
      return
    }

    if (value) {
      params.set("v_id", value)
    } else {
      params.delete("v_id")
    }

    router.replace(pathname + "?" + params.toString())
  }, [selectedVariant, isValidVariant])

  const inStock = useMemo(() => {
    if (selectedVariant && !selectedVariant.manage_inventory) {
      return true
    }
    if (selectedVariant?.allow_backorder) {
      return true
    }
    if (
      selectedVariant?.manage_inventory &&
      (selectedVariant?.inventory_quantity || 0) > 0
    ) {
      return true
    }
    return false
  }, [selectedVariant])

  // Cap by real stock when Medusa is tracking inventory for this variant and
  // backorders aren't allowed; otherwise there's no ceiling to enforce.
  const maxQuantity = useMemo(() => {
    if (
      selectedVariant?.manage_inventory &&
      !selectedVariant?.allow_backorder
    ) {
      return Math.max(selectedVariant.inventory_quantity || 0, 1)
    }
    return undefined
  }, [selectedVariant])

  // Quantity is scoped to whichever variant is currently selected — reset to
  // 1 whenever the variant changes so a qty picked for one variant's stock
  // never silently carries over/overflows another variant's stock.
  useEffect(() => {
    setQuantity(1)
  }, [selectedVariant?.id])

  const actionsRef = useRef<HTMLDivElement>(null)
  // Sticky mobile bar: only once the visitor has scrolled past the booking controls (never alongside them).
  const [scrolledPast, setScrolledPast] = useState(false)
  useEffect(() => {
    const el = actionsRef.current
    if (!el) return
    // "after": once scrolled past the card. "away": whenever the card is off screen (landing pages, where the
    // card sits lower down the page).
    // The bottom margin keeps the bar from covering the card's own button as it scrolls into view.
    const io = new IntersectionObserver(
      ([e]) => setScrolledPast(!e.isIntersecting && (stickyWhen === "away" || e.boundingClientRect.top < 0)),
      { rootMargin: "0px 0px -90px 0px" }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [stickyWhen])
  const [justAdded, setJustAdded] = useState(false)

  // Check if puja details are valid (at least first devotee name required)
  const isPujaDetailsValid =
    !showPujaDetails ||
    !showPujaForm ||
    (pujaDetails.devotees.length > 0 &&
      pujaDetails.devotees[0].name.trim() !== "")

  const resolvedButtonText =
    buttonText ||
    (!selectedVariant && !options
      ? "Select variant"
      : !inStock || !isValidVariant
        ? "Out of stock"
        : showPujaDetails && !showPujaForm
          ? "Add Puja Details & Book"
          : "Add to Cart")

  const handleAddToCart = async () => {
    if (!selectedVariant?.id) return null

    // If puja form is shown but not yet visible, show it
    if (showPujaDetails && !showPujaForm) {
      setShowPujaForm(true)
      return
    }

    // Validate puja details if form is shown
    if (
      showPujaDetails &&
      showPujaForm &&
      pujaDetails.devotees[0]?.name.trim() === ""
    ) {
      return
    }

    setIsAdding(true)

    // Prepare metadata for puja details (serialized for Medusa)
    const metadata:
      | Record<string, unknown>
      | undefined =
      showPujaDetails && showPujaForm
        ? {
            devotees: JSON.stringify(
              pujaDetails.devotees.filter((d) => d.name.trim() !== "")
            ),
            devotee_name: pujaDetails.devotees
              .filter((d) => d.name.trim() !== "")
              .map((d) => d.name)
              .join(", "),
            date_preference: pujaDetails.date_preference || undefined,
            sankalpam_notes: pujaDetails.sankalpam_notes || undefined,
          }
        : undefined

    await addToCart({
      variantId: selectedVariant.id,
      quantity,
      countryCode,
      metadata: metadata as any,
    })

    // Tell the nav cart dropdown to pop open so the user sees the item landed.
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("cart:updated"))
    }
    trackEcommerce("add_to_cart", {
      currency: selectedVariant.calculated_price?.currency_code || "usd",
      value: (selectedVariant.calculated_price?.calculated_amount || 0) * quantity,
      items: [{ item_id: product.id, item_name: product.title, item_variant: selectedVariant.title || undefined, quantity, price: selectedVariant.calculated_price?.calculated_amount || 0 }],
    })
    setJustAdded(true)
    setTimeout(() => setJustAdded(false), 5000)

    // Reset form after adding to cart
    setPujaDetails({ ...initialPujaDetails, devotees: [{ ...emptyDevotee }] })
    setShowPujaForm(false)
    setQuantity(1)
    setIsAdding(false)
  }

  return (
    <>
      <div className="flex flex-col gap-y-2" ref={actionsRef}>
        <div>
          {(product.variants?.length ?? 0) > 1 && (
            <div className="flex flex-col gap-y-4">
              {(product.options || []).map((option) => {
                return (
                  <div key={option.id}>
                    <OptionSelect
                      option={option}
                      current={options[option.id]}
                      updateOption={setOptionValue}
                      title={option.title ?? ""}
                      product={product}
                      data-testid="product-options"
                      disabled={!!disabled || isAdding}
                    />
                  </div>
                )
              })}
              <Divider />
            </div>
          )}
        </div>

        {showPrice && <ProductPrice product={product} variant={selectedVariant} />}

        {inStock && (
          <div className="flex items-center gap-x-3">
            <span className="ph-label">Quantity</span>
            <QuantitySelector
              quantity={quantity}
              onChange={setQuantity}
              max={maxQuantity}
              disabled={!!disabled || isAdding}
              data-testid="product-quantity-selector"
            />
          </div>
        )}

        {/* Puja Details Form */}
        {showPujaDetails && showPujaForm && (
          <div className="my-4">
            <PujaDetailsForm
              value={pujaDetails}
              onChange={setPujaDetails}
              disabled={isAdding}
            />
          </div>
        )}

        <Button
          onClick={handleAddToCart}
          disabled={
            !inStock ||
            !selectedVariant ||
            !!disabled ||
            isAdding ||
            !isValidVariant ||
            (showPujaForm && !isPujaDetailsValid)
          }
          variant="primary"
          className={
            buttonClassName ||
            "h-12 w-full rounded-xl bg-brand-600 text-base font-semibold hover:bg-brand-700"
          }
          isLoading={isAdding}
          data-testid="add-product-button"
        >
          {resolvedButtonText}
        </Button>

        {showPujaDetails && showPujaForm && (
          <Button
            variant="secondary"
            className="w-full h-10"
            onClick={() => setShowPujaForm(false)}
            disabled={isAdding}
          >
            Skip Puja Details
          </Button>
        )}

        <MobileActions
          product={product}
          variant={selectedVariant}
          options={options}
          updateOptions={setOptionValue}
          inStock={inStock}
          handleAddToCart={handleAddToCart}
          isAdding={isAdding}
          show // always on screen on phones, like an app's bottom bar
          optionsDisabled={!!disabled || isAdding}
          buttonText={buttonText}
          quantity={quantity}
          updateQuantity={setQuantity}
          maxQuantity={maxQuantity}
        />
      </div>
      <AddedToast show={justAdded} />
    </>
  )
}
