// Single source for the leader voices: the landing carousels, the signup
// ?voice= link and the app's voice picker all read this list.
// TODO(before release): confirm current roles and years, and photo rights.

export const SKINS = {
  cream: { bg: '#FBF8F2', fg: '#15120E', edge: '#D8CFBF', phBg: '#EAE3D6', initials: '#B8470C', sub: '#3B352D', accent: '#B8470C' },
  ink: { bg: '#15120E', fg: '#F3EEE4', edge: '#3B352D', phBg: '#2A251F', initials: '#E2611C', sub: '#B5AC9E', accent: '#E2611C' },
  saffron: { bg: '#E2611C', fg: '#15120E', edge: '#B8470C', phBg: '#F7D9C4', initials: '#B8470C', sub: '#15120E', accent: '#15120E' },
}

// `role` and `years` are English; `roleHi` / `yearsHi` are shown in Hindi mode.
// `late`: no longer with us; the card says "Late" / "स्व." before the name.
export const LEADER_GROUPS = [
  {
    id: 'sarsanghchalak',
    title: { en: 'Sarsanghchalak', hi: 'सरसंघचालक' },
    duration: 64,
    reverse: false,
    leaders: [
      { slug: 'hedgewar', late: true, name: 'Dr. K. B. Hedgewar', hi: 'डॉ. केशव बलिराम हेडगेवार', role: 'Founder · 1st', roleHi: 'संस्थापक · प्रथम', years: '1925–1940', initials: 'KBH', skin: 'cream' },
      { slug: 'golwalkar', late: true, name: 'M. S. Golwalkar', hi: 'माधव सदाशिव गोलवलकर', role: '2nd Sarsanghchalak', roleHi: 'द्वितीय सरसंघचालक', years: '1940–1973', initials: 'MSG', skin: 'ink' },
      { slug: 'deoras', late: true, name: 'M. D. Deoras', hi: 'मधुकर दत्तात्रेय देवरस', role: '3rd Sarsanghchalak', roleHi: 'तृतीय सरसंघचालक', years: '1973–1994', initials: 'MDD', skin: 'saffron' },
      { slug: 'rajendra-singh', late: true, name: 'Rajendra Singh', hi: 'राजेन्द्र सिंह', role: '4th Sarsanghchalak', roleHi: 'चतुर्थ सरसंघचालक', years: '1994–2000', initials: 'RS', skin: 'cream' },
      { slug: 'sudarshan', late: true, name: 'K. S. Sudarshan', hi: 'के. एस. सुदर्शन', role: '5th Sarsanghchalak', roleHi: 'पंचम सरसंघचालक', years: '2000–2009', initials: 'KSS', skin: 'ink' },
      { slug: 'bhagwat', name: 'Dr. Mohan Bhagwat', hi: 'डॉ. मोहन भागवत', role: '6th Sarsanghchalak', roleHi: 'षष्ठ सरसंघचालक', years: '2009–', initials: 'MB', skin: 'saffron' },
    ],
  },
  {
    id: 'ministerial',
    title: { en: 'Ministerial · Parliamentary · Legislative', hi: 'मंत्री · सांसद · विधायक' },
    duration: 80,
    reverse: true,
    leaders: [
      { slug: 'modi', name: 'Narendra Modi', hi: 'नरेन्द्र मोदी', role: 'Prime Minister', roleHi: 'प्रधानमंत्री', years: '2014–', initials: 'NM', skin: 'cream' },
      { slug: 'shah', name: 'Amit Shah', hi: 'अमित शाह', role: 'Home Minister', roleHi: 'गृह मंत्री', years: '2019–', initials: 'AS', skin: 'saffron' },
      { slug: 'rajnath', name: 'Rajnath Singh', hi: 'राजनाथ सिंह', role: 'Defence Minister', roleHi: 'रक्षा मंत्री', years: '2019–', initials: 'RS', skin: 'cream' },
      { slug: 'gadkari', name: 'Nitin Gadkari', hi: 'नितिन गडकरी', role: 'Road Transport & Highways Minister', roleHi: 'सड़क परिवहन एवं राजमार्ग मंत्री', years: '2014–', initials: 'NG', skin: 'ink' },
      { slug: 'yogi', name: 'Yogi Adityanath', hi: 'योगी आदित्यनाथ', role: 'Chief Minister, UP', roleHi: 'मुख्यमंत्री, उत्तर प्रदेश', years: '2017–', initials: 'YA', skin: 'saffron' },
      { slug: 'sushma', late: true, name: 'Sushma Swaraj', hi: 'सुषमा स्वराज', role: 'External Affairs Minister', roleHi: 'विदेश मंत्री', years: '2014–2019', initials: 'SS', skin: 'cream' },
      { slug: 'trivedi', name: 'Dr. Sudhanshu Trivedi', hi: 'डॉ. सुधांशु त्रिवेदी', role: 'MP, Rajya Sabha', roleHi: 'सांसद, राज्यसभा', years: 'Spokesperson', yearsHi: 'प्रवक्ता', initials: 'ST', skin: 'ink' },
      { slug: 'patra', name: 'Dr. Sambit Patra', hi: 'डॉ. संबित पात्रा', role: 'MP, Lok Sabha', roleHi: 'सांसद, लोकसभा', years: 'Spokesperson', yearsHi: 'प्रवक्ता', initials: 'SP', skin: 'saffron' },
    ],
  },
]

for (const g of LEADER_GROUPS) {
  for (const l of g.leaders) {
    l.img = `/leaders/${l.slug}.webp`
    l.group = g.id
  }
}

export const LEADERS = LEADER_GROUPS.flatMap((g) => g.leaders)

/** The name as a card shows it, with "Late" / "स्व." for those no longer with us. */
export function leaderName(leader, lang) {
  if (lang === 'hi') return leader.late ? `स्व. ${leader.hi}` : leader.hi
  return leader.late ? `Late ${leader.name}` : leader.name
}

export function leaderBySlug(slug) {
  return LEADERS.find((l) => l.slug === slug) || null
}
