// BJP organisational roles for signup step 3 and the role picker in Settings.
// Ids are stable and sent to the backend; labels are here (not in i18n)
// because each role carries three fixed forms:
//   tr — the transliterated BJP term (large in English mode, small in Hindi mode)
//   en — the plain-English meaning (small in English mode)
//   hi — the Hindi term (large in Hindi mode)
// TODO(before release): confirm this list with someone in the organisation.

export const PARTY = {
  id: 'bjp', // TODO(backend): confirm the party value the backend expects.
  en: 'Bharatiya Janata Party',
  hi: 'भारतीय जनता पार्टी',
  symbol: '/party-symbols/bjp.png',
}

const officeSet = (prefix, trPrefix, hiPrefix) => [
  { id: `${prefix}_adhyaksh`, tr: `${trPrefix} Adhyaksh`, en: 'President', hi: `${hiPrefix} अध्यक्ष` },
  { id: `${prefix}_upadhyaksh`, tr: `${trPrefix} Upadhyaksh`, en: 'Vice President', hi: `${hiPrefix} उपाध्यक्ष` },
  { id: `${prefix}_mahamantri`, tr: `${trPrefix} Mahamantri`, en: 'General Secretary', hi: `${hiPrefix} महामंत्री` },
  { id: `${prefix}_mantri`, tr: `${trPrefix} Mantri`, en: 'Secretary', hi: `${hiPrefix} मंत्री` },
]

export const LEVELS = [
  {
    id: 'national',
    // Position-question group on the backend (GET /questions/position?group=).
    group: 'National',
    en: 'National',
    hi: 'राष्ट्रीय',
    roles: [
      ...officeSet('rashtriya', 'Rashtriya', 'राष्ट्रीय'),
      { id: 'rashtriya_koshadhyaksh', tr: 'Rashtriya Koshadhyaksh', en: 'Treasurer', hi: 'राष्ट्रीय कोषाध्यक्ष' },
      { id: 'rashtriya_pravakta', tr: 'Rashtriya Pravakta', en: 'Spokesperson', hi: 'राष्ट्रीय प्रवक्ता' },
      { id: 'rashtriya_sangathan_mahamantri', tr: 'Rashtriya Sangathan Mahamantri', en: 'National General Secretary (Organisation)', hi: 'राष्ट्रीय संगठन महामंत्री' },
      { id: 'rashtriya_media_prabhari', tr: 'Rashtriya Media Prabhari', en: 'National Media In-charge', hi: 'राष्ट्रीय मीडिया प्रभारी' },
      { id: 'rashtriya_sah_media_prabhari', tr: 'Rashtriya Sah-Media Prabhari', en: 'National Joint Media In-charge', hi: 'राष्ट्रीय सह-मीडिया प्रभारी' },
      { id: 'rashtriya_media_sanyojak', tr: 'Rashtriya Media Sanyojak', en: 'National Media Convenor', hi: 'राष्ट्रीय मीडिया संयोजक' },
      { id: 'rashtriya_it_sanyojak', tr: 'Rashtriya IT / Social Media Sanyojak', en: 'National IT and Social Media Convenor', hi: 'राष्ट्रीय आईटी / सोशल मीडिया संयोजक' },
      { id: 'rashtriya_karyakarini', tr: 'Rashtriya Karyakarini Sadasya', en: 'National Executive Member', hi: 'राष्ट्रीय कार्यकारिणी सदस्य' },
      { id: 'pradesh_prabhari', tr: 'Pradesh Prabhari', en: 'State In-charge (from the national team)', hi: 'प्रदेश प्रभारी' },
    ],
  },
  {
    id: 'state',
    group: 'State',
    en: 'State',
    hi: 'प्रदेश',
    roles: [
      ...officeSet('pradesh', 'Pradesh', 'प्रदेश'),
      { id: 'pradesh_koshadhyaksh', tr: 'Pradesh Koshadhyaksh', en: 'Treasurer', hi: 'प्रदेश कोषाध्यक्ष' },
      { id: 'pradesh_pravakta', tr: 'Pradesh Pravakta', en: 'Spokesperson', hi: 'प्रदेश प्रवक्ता' },
      { id: 'pradesh_sangathan_mahamantri', tr: 'Pradesh Sangathan Mahamantri', en: 'State General Secretary (Organisation)', hi: 'प्रदेश संगठन महामंत्री' },
      { id: 'pradesh_media_prabhari', tr: 'Pradesh Media Prabhari', en: 'State Media In-charge', hi: 'प्रदेश मीडिया प्रभारी' },
      { id: 'pradesh_sah_media_prabhari', tr: 'Pradesh Sah-Media Prabhari', en: 'State Joint Media In-charge', hi: 'प्रदेश सह-मीडिया प्रभारी' },
      { id: 'pradesh_it_sanyojak', tr: 'Pradesh IT / Social Media Sanyojak', en: 'State IT and Social Media Convenor', hi: 'प्रदेश आईटी / सोशल मीडिया संयोजक' },
      { id: 'pradesh_whatsapp_pramukh', tr: 'Pradesh WhatsApp Pramukh', en: 'State WhatsApp In-charge', hi: 'प्रदेश व्हाट्सऐप प्रमुख' },
      { id: 'pradesh_karyakarini', tr: 'Pradesh Karyakarini Sadasya', en: 'State Executive Member', hi: 'प्रदेश कार्यकारिणी सदस्य' },
    ],
  },
  {
    id: 'district',
    group: 'District',
    en: 'District',
    hi: 'ज़िला',
    roles: [
      ...officeSet('zila', 'Zila', 'ज़िला'),
      { id: 'zila_koshadhyaksh', tr: 'Zila Koshadhyaksh', en: 'Treasurer', hi: 'ज़िला कोषाध्यक्ष' },
      { id: 'zila_karyakarini', tr: 'Karyakarini Sadasya', en: 'District Executive Member', hi: 'ज़िला कार्यकारिणी सदस्य' },
      { id: 'zila_pravakta', tr: 'Zila Pravakta', en: 'District Spokesperson', hi: 'ज़िला प्रवक्ता' },
      { id: 'zila_media_prabhari', tr: 'Zila Media Prabhari', en: 'District Media In-charge', hi: 'ज़िला मीडिया प्रभारी' },
      { id: 'zila_it_sanyojak', tr: 'Zila IT / Social Media Sanyojak', en: 'District IT and Social Media Convenor', hi: 'ज़िला आईटी / सोशल मीडिया संयोजक' },
      { id: 'zila_prabhari', tr: 'Zila Prabhari', en: 'District In-charge', hi: 'ज़िला प्रभारी' },
    ],
  },
  {
    id: 'mandal',
    group: 'Mandal',
    en: 'Mandal',
    hi: 'मंडल',
    roles: [
      ...officeSet('mandal', 'Mandal', 'मंडल'),
      { id: 'mandal_koshadhyaksh', tr: 'Mandal Koshadhyaksh', en: 'Mandal Treasurer', hi: 'मंडल कोषाध्यक्ष' },
      { id: 'mandal_media_prabhari', tr: 'Mandal Media / Social Media Prabhari', en: 'Mandal Media In-charge', hi: 'मंडल मीडिया / सोशल मीडिया प्रभारी' },
      { id: 'mandal_karyakarini', tr: 'Mandal Karyakarini Sadasya', en: 'Mandal Committee Member', hi: 'मंडल कार्यकारिणी सदस्य' },
    ],
  },
  {
    id: 'booth',
    group: 'Booth',
    en: 'Booth',
    hi: 'बूथ',
    roles: [
      { id: 'shakti_kendra', tr: 'Shakti Kendra Pramukh', en: 'Shakti Kendra In-charge', hi: 'शक्ति केंद्र प्रमुख' },
      { id: 'booth_adhyaksh', tr: 'Booth Adhyaksh', en: 'Booth President', hi: 'बूथ अध्यक्ष' },
      { id: 'panna_pramukh', tr: 'Panna Pramukh', en: 'Voter-list Page In-charge', hi: 'पन्ना प्रमुख' },
      { id: 'karyakarta', tr: 'Karyakarta', en: 'Active Worker', hi: 'सक्रिय कार्यकर्ता' },
      { id: 'prathamik', tr: 'Prathamik Sadasya', en: 'Primary Member', hi: 'प्राथमिक सदस्य' },
      { id: 'booth_level_agent', tr: 'Booth Level Agent (BLA)', en: 'Booth Level Agent', hi: 'बूथ लेवल एजेंट (BLA)' },
      { id: 'booth_whatsapp_pramukh', tr: 'Booth WhatsApp / Social Media Pramukh', en: 'Booth WhatsApp In-charge', hi: 'बूथ व्हाट्सऐप / सोशल मीडिया प्रमुख' },
      { id: 'labharthi_pramukh', tr: 'Labharthi Sampark Pramukh', en: 'Beneficiary Outreach In-charge', hi: 'लाभार्थी संपर्क प्रमुख' },
      { id: 'mann_ki_baat_pramukh', tr: 'Mann Ki Baat Pramukh', en: 'Mann Ki Baat In-charge', hi: 'मन की बात प्रमुख' },
    ],
  },
  {
    id: 'morcha',
    group: 'Morcha',
    en: 'Morcha',
    hi: 'मोर्चा',
    roles: [
      { id: 'morcha_yuva', tr: 'Yuva Morcha', en: 'Youth wing', hi: 'युवा मोर्चा' },
      { id: 'morcha_mahila', tr: 'Mahila Morcha', en: "Women's wing", hi: 'महिला मोर्चा' },
      { id: 'morcha_kisan', tr: 'Kisan Morcha', en: "Farmers' wing", hi: 'किसान मोर्चा' },
      { id: 'morcha_sc', tr: 'SC Morcha', en: 'Scheduled Castes wing', hi: 'अनुसूचित जाति मोर्चा' },
      { id: 'morcha_st', tr: 'ST Morcha', en: 'Scheduled Tribes wing', hi: 'अनुसूचित जनजाति मोर्चा' },
      { id: 'morcha_obc', tr: 'OBC Morcha', en: 'Other Backward Classes wing', hi: 'ओबीसी मोर्चा' },
      { id: 'morcha_alpsankhyak', tr: 'Alpsankhyak Morcha', en: 'Minorities wing', hi: 'अल्पसंख्यक मोर्चा' },
    ],
  },
  {
    id: 'elected',
    group: 'Elected office',
    en: 'Elected office',
    hi: 'निर्वाचित पद',
    roles: [
      { id: 'union_minister', tr: 'Kendriya Mantri', en: 'Union Minister', hi: 'केंद्रीय मंत्री' },
      { id: 'mp_ls', tr: 'Sansad (Lok Sabha)', en: 'Member of Parliament, Lok Sabha', hi: 'सांसद (लोकसभा)' },
      { id: 'mp_rs', tr: 'Sansad (Rajya Sabha)', en: 'Member of Parliament, Rajya Sabha', hi: 'सांसद (राज्यसभा)' },
      { id: 'cm', tr: 'Mukhyamantri', en: 'Chief Minister', hi: 'मुख्यमंत्री' },
      { id: 'state_minister', tr: 'Rajya Mantri', en: 'State Minister', hi: 'राज्य मंत्री' },
      { id: 'mla', tr: 'Vidhayak', en: 'Member of Legislative Assembly', hi: 'विधायक' },
      { id: 'mayor', tr: 'Mahapaur', en: 'Mayor', hi: 'महापौर' },
      { id: 'parshad', tr: 'Parshad', en: 'Councillor', hi: 'पार्षद' },
      { id: 'up_mukhyamantri', tr: 'Up-Mukhyamantri', en: 'Deputy Chief Minister', hi: 'उप-मुख्यमंत्री' },
      { id: 'mlc_bjp', tr: 'Vidhan Parishad Sadasya (MLC)', en: 'Member of Legislative Council', hi: 'विधान परिषद सदस्य (MLC)' },
      { id: 'zila_panchayat_adhyaksh', tr: 'Zila Panchayat Adhyaksh', en: 'District Panchayat Chairperson', hi: 'ज़िला पंचायत अध्यक्ष' },
      { id: 'block_pramukh', tr: 'Block Pramukh', en: 'Block Chief (Kshetra Panchayat)', hi: 'ब्लॉक प्रमुख' },
      { id: 'gram_pradhan', tr: 'Gram Pradhan / Sarpanch', en: 'Village Head', hi: 'ग्राम प्रधान / सरपंच' },
    ],
  },
]

// Extra select shown only for the Morcha level.
export const MORCHA_POSTS = [
  { id: 'adhyaksh', tr: 'Adhyaksh', en: 'President', hi: 'अध्यक्ष' },
  { id: 'mahamantri', tr: 'Mahamantri', en: 'General Secretary', hi: 'महामंत्री' },
  { id: 'mantri', tr: 'Mantri', en: 'Secretary', hi: 'मंत्री' },
  { id: 'sadasya', tr: 'Sadasya', en: 'Member', hi: 'सदस्य' },
]

export function findRole(roleId) {
  for (const level of LEVELS) {
    const role = level.roles.find((r) => r.id === roleId)
    if (role) return { level, role }
  }
  return null
}

/** Display label for a role in the given UI language, e.g. for summaries. */
export function roleLabel(roleId, lang, morchaPost) {
  const found = findRole(roleId)
  if (!found) return ''
  const { role } = found
  const post = morchaPost && MORCHA_POSTS.find((p) => p.id === morchaPost)
  if (lang === 'hi') return post ? `${role.hi} ${post.hi}` : role.hi
  return post ? `${role.tr} ${post.tr}` : role.tr
}

/** The backend's position-question group for a role, e.g. 'Mandal', or '' if unknown. */
export function groupForRole(roleId) {
  return findRole(roleId)?.level.group || ''
}
