// The issues users speak on: landing "Issues" cards and the app's topic filter.
// `word` is the large Devanagari word on the card (shown in both languages).
// Titles and one-line descriptions live in i18n under `issues.<slug>`.
export const ISSUES = [
  { slug: 'ram-mandir', word: 'राम मंदिर', skin: 'ink' },
  { slug: 'sanatan', word: 'सनातन', skin: 'cream' },
  { slug: 'hindu-ekta', word: 'हिंदू एकता', skin: 'cream' },
  { slug: 'ucc', word: 'एक देश, एक क़ानून', skin: 'saffron' },
  { slug: 'article-370', word: '370', skin: 'cream' },
  { slug: 'swadeshi', word: 'स्वदेशी', skin: 'cream' },
  { slug: 'national-security', word: 'राष्ट्र सुरक्षा', skin: 'ink' },
  { slug: 'seva', word: 'सेवा', skin: 'cream' },
  { slug: 'ai-threat', word: 'AI का ख़तरा', skin: 'saffron' },
  { slug: 'foreign-funding', word: 'विदेशी पैसा', skin: 'ink' },
]

export const ISSUE_SLUGS = ISSUES.map((i) => i.slug)
