export const basePrices = {
  small: 3499,
  medium: 4499,
  large: 6499,
  xl: 7999,
  // xxl: 8999,
} as const

export const framePrices = {
  small: 6500,   // +$65.00 → $99.99 total
  medium: 11500, // +$115.00 → $159.99 total
  large: 16500,  // +$165.00 → $229.99 total
  xl: 22000,    //  +$220.00 → $299.99 total
} as const

export const getFinalPrice = (
  size: keyof typeof basePrices,
  markup: number = 0,
  frameChosen: boolean = false
) => {
  let price = basePrices[size] + markup

  if (frameChosen) {
    const framePrice = framePrices[size as keyof typeof framePrices]

    if (framePrice === undefined) {
      throw new Error(`Framing is not configured for size: ${size}`)
    }

    price += framePrice
  }

  return price
}

/** The most an artist (or an admin) can add on top of a base price, in cents: $10,000. */
export const MAX_MARKUP_CENTS = 1_000_000

/** A markup is what's added on top of the base price: whole cents, never below $0. Checked wherever one is saved. */
export const markupAllowed = (cents: number) => Number.isInteger(cents) && cents >= 0 && cents <= MAX_MARKUP_CENTS

/** What to tell the artist when a price can't be saved, or null when they're all fine (upload and edit). */
export function markupProblem(markups: number[]): { error: string; code: string } | null {
  if (markups.every(markupAllowed)) return null
  return markups.some((m) => m < 0)
    ? { error: "Prices can't go below the starting price for each size.", code: "price_too_low" }
    : { error: "Prices can go up to $10,000 above the starting price for each size.", code: "price_too_high" }
}
