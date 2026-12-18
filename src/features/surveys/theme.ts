/** The survey's main colour as CSS variables for the public page (buttons, bars, rings). */
export function themeStyle(hex: string | null | undefined) {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return undefined
  return {
    '--primary': hex,
    '--primary-foreground': textOn(hex),
    '--ring': hex,
  } as React.CSSProperties
}

/** Black or white text, whichever reads better on the colour (WCAG relative luminance). */
export function textOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b
  // contrast with white vs. with black
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? '#ffffff' : '#111111'
}
