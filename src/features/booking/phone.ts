/** 10-digit Thai numbers (0812345678), or international ones with + (+8613812345678). */
export const isPhone = (p: string) => /^(0\d{8,9}|\+\d{8,15})$/.test(p)
