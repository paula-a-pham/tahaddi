/** Spaces collapsed and trimmed. */
export const cleanText = (s: string) => String(s ?? '').replace(/\s+/g, ' ').trim()

/** For search: ignores Arabic diacritics and letter variants (أ/إ/آ → ا، ة → ه، ى → ي) and letter case. */
export const searchText = (s: string) =>
  cleanText(s)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
