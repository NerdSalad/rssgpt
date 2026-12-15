// States and union territories by the English name the news pipeline and the
// sign-up form both use ("Madhya Pradesh"), with the Hindi name to show.
export const REGION_HI = {
  'Andhra Pradesh': 'आंध्र प्रदेश',
  'Arunachal Pradesh': 'अरुणाचल प्रदेश',
  Assam: 'असम',
  Bihar: 'बिहार',
  Chhattisgarh: 'छत्तीसगढ़',
  Goa: 'गोवा',
  Gujarat: 'गुजरात',
  Haryana: 'हरियाणा',
  'Himachal Pradesh': 'हिमाचल प्रदेश',
  Jharkhand: 'झारखंड',
  Karnataka: 'कर्नाटक',
  Kerala: 'केरल',
  'Madhya Pradesh': 'मध्य प्रदेश',
  Maharashtra: 'महाराष्ट्र',
  Manipur: 'मणिपुर',
  Meghalaya: 'मेघालय',
  Mizoram: 'मिज़ोरम',
  Nagaland: 'नागालैंड',
  Odisha: 'ओडिशा',
  Punjab: 'पंजाब',
  Rajasthan: 'राजस्थान',
  Sikkim: 'सिक्किम',
  'Tamil Nadu': 'तमिलनाडु',
  Telangana: 'तेलंगाना',
  Tripura: 'त्रिपुरा',
  'Uttar Pradesh': 'उत्तर प्रदेश',
  Uttarakhand: 'उत्तराखंड',
  'West Bengal': 'पश्चिम बंगाल',
  Delhi: 'दिल्ली',
  'Jammu and Kashmir': 'जम्मू और कश्मीर',
  Ladakh: 'लद्दाख',
  Chandigarh: 'चंडीगढ़',
  Puducherry: 'पुडुचेरी',
}

/** A state's name in the interface language. */
export function regionName(region, lang) {
  if (!region) return ''
  return lang === 'en' ? region : REGION_HI[region] || region
}

// Short names for tight spaces (a topic's "from where" legend), as Indian news
// sites write them: the state code in English, the spoken short form in Hindi.
const REGION_SHORT = {
  'Andhra Pradesh': ['AP', 'आंध्र'], 'Arunachal Pradesh': ['AR', 'अरुणाचल'], Assam: ['AS', 'असम'], Bihar: ['BR', 'बिहार'],
  Chhattisgarh: ['CG', 'छग'], Goa: ['GA', 'गोवा'], Gujarat: ['GJ', 'गुजरात'], Haryana: ['HR', 'हरियाणा'],
  'Himachal Pradesh': ['HP', 'हिमाचल'], Jharkhand: ['JH', 'झारखंड'], Karnataka: ['KA', 'कर्नाटक'], Kerala: ['KL', 'केरल'],
  'Madhya Pradesh': ['MP', 'एमपी'], Maharashtra: ['MH', 'महाराष्ट्र'], Manipur: ['MN', 'मणिपुर'], Meghalaya: ['ML', 'मेघालय'],
  Mizoram: ['MZ', 'मिज़ोरम'], Nagaland: ['NL', 'नागालैंड'], Odisha: ['OD', 'ओडिशा'], Punjab: ['PB', 'पंजाब'],
  Rajasthan: ['RJ', 'राजस्थान'], Sikkim: ['SK', 'सिक्किम'], 'Tamil Nadu': ['TN', 'तमिलनाडु'], Telangana: ['TS', 'तेलंगाना'],
  Tripura: ['TR', 'त्रिपुरा'], 'Uttar Pradesh': ['UP', 'यूपी'], Uttarakhand: ['UK', 'उत्तराखंड'], 'West Bengal': ['WB', 'बंगाल'],
  Delhi: ['DL', 'दिल्ली'], 'Jammu and Kashmir': ['J&K', 'जम्मू-कश्मीर'], Ladakh: ['LA', 'लद्दाख'], Chandigarh: ['CH', 'चंडीगढ़'],
  Puducherry: ['PY', 'पुडुचेरी'],
}

/** A state's short name in the interface language (falls back to the full name). */
export function regionShort(region, lang) {
  const short = REGION_SHORT[region]
  return short ? short[lang === 'en' ? 0 : 1] : regionName(region, lang)
}
