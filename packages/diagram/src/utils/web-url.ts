/**
 * Whether the whole text is a web address, to show it as a link
 */
export function isWebUrl(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value) && URL.canParse(value)
}
