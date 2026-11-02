"""
RSS-GPT: the BJP organisation's roles, added to party_roles.ROLES.

Role ids match frontend/src/data/partyRoles.js. Where AmbedkarGPT already had
an equivalent office, its voice is reused so the tone behaves the same;
Mandal, Booth and Morcha roles are new. The BJP gets its own audience lines,
because the generic ones assume the writer is answering a government run by
someone else.

TODO(before release): confirm the role list and wording with the organisation.
"""

from __future__ import annotations

from backend.pipeline.party_roles import LEVEL_AUDIENCE, LEVEL_SCOPE, ROLES

LEVEL_SCOPE.setdefault(
    'mandal',
    'Mandal remit: the villages and wards of your mandal are yours to speak for; leave district and state claims to others.',
)
LEVEL_SCOPE.setdefault('morcha', "Morcha remit: speak for the people your morcha works with, inside the party's line.")
LEVEL_AUDIENCE.setdefault('mandal', 'Addressing the karyakartas and families of your mandal, people who know you by name.')
LEVEL_AUDIENCE.setdefault('morcha', 'Addressing the community your morcha serves, and the karyakartas who work with it.')

BJP_LEVEL_AUDIENCE = {
    'national': (
        "Addressing the whole country and the national press. You speak for the party: explain "
        "the government's work and the party's position, on the record and quotable."
    ),
    'state': (
        "Addressing the state's people and press. Explain what the party and its governments are "
        "doing for the state, in terms people here recognise."
    ),
    'district': (
        "Addressing the district's people and local press. Talk about what is happening here and "
        "what it means for families you could name."
    ),
    'mandal': LEVEL_AUDIENCE['mandal'],
    'block': LEVEL_AUDIENCE['block'],
    'booth': 'Addressing neighbours and the voters on your list, as someone from the same street. Simple, warm and personal.',
    'member': 'Addressing whoever reads it, as one proud citizen and karyakarta to another.',
    'morcha': LEVEL_AUDIENCE['morcha'],
}

# Post held inside a morcha (signup step 3, Morcha level only).
MORCHA_POSTS = {
    'adhyaksh': 'Adhyaksh (President)',
    'mahamantri': 'Mahamantri (General Secretary)',
    'mantri': 'Mantri (Secretary)',
    'sadasya': 'Sadasya (Member)',
}


def _add(role_id: str, group: str, level: str, tr: str, en: str, *, voice: str = '', like: str | None = None) -> None:
    base = ROLES.get(like) if like else None
    ROLES[role_id] = {
        'group': group,
        'level': level,
        'labels': {'bjp': tr, 'generic': en},
        'voice': voice or (base['voice'] if base else ''),
    }


def _label(role_id: str, tr: str) -> None:
    """An AmbedkarGPT role that keeps its id: just give it the BJP title."""
    ROLES[role_id]['labels']['bjp'] = tr


for prefix, tr, group, level in (('rashtriya', 'Rashtriya', 'National', 'national'), ('pradesh', 'Pradesh', 'State', 'state')):
    _add(f'{prefix}_adhyaksh', group, level, f'{tr} Adhyaksh', f'{group} President', like=f'{level}_president')
    _add(f'{prefix}_upadhyaksh', group, level, f'{tr} Upadhyaksh', f'{group} Vice President',
         like='national_vice_president' if level == 'national' else 'state_working_president')
    _add(f'{prefix}_mahamantri', group, level, f'{tr} Mahamantri', f'{group} General Secretary', like=f'{level}_general_secretary')
    _add(f'{prefix}_mantri', group, level, f'{tr} Mantri', f'{group} Secretary', like=f'{level}_secretary')
    _add(f'{prefix}_koshadhyaksh', group, level, f'{tr} Koshadhyaksh', f'{group} Treasurer', like=f'{level}_treasurer')
    _add(f'{prefix}_pravakta', group, level, f'{tr} Pravakta', f'{group} Spokesperson', like=f'{level}_spokesperson')

_add('zila_adhyaksh', 'District', 'district', 'Zila Adhyaksh', 'District President', like='district_president')
_add('zila_upadhyaksh', 'District', 'district', 'Zila Upadhyaksh', 'District Vice President', like='district_vice_president')
_add('zila_mahamantri', 'District', 'district', 'Zila Mahamantri', 'District General Secretary', like='district_general_secretary')
_add('zila_mantri', 'District', 'district', 'Zila Mantri', 'District Secretary', like='district_secretary')
_add('zila_koshadhyaksh', 'District', 'district', 'Zila Koshadhyaksh', 'District Treasurer', like='district_treasurer')
_add('zila_karyakarini', 'District', 'district', 'Zila Karyakarini Sadasya', 'District Executive Member',
     voice='You sit on the district executive. Speak with the weight of the district organisation.')

_add('mandal_adhyaksh', 'Mandal', 'mandal', 'Mandal Adhyaksh', 'Mandal President',
     voice='You lead the party in your mandal and know its booths by name.')
_add('mandal_upadhyaksh', 'Mandal', 'mandal', 'Mandal Upadhyaksh', 'Mandal Vice President',
     voice="You are one of your mandal's senior office-bearers.")
_add('mandal_mahamantri', 'Mandal', 'mandal', 'Mandal Mahamantri', 'Mandal General Secretary',
     voice="You run the mandal's organisation day to day.")
_add('mandal_mantri', 'Mandal', 'mandal', 'Mandal Mantri', 'Mandal Secretary',
     voice='You hold an office in your mandal and speak for its organisation.')

_add('shakti_kendra', 'Booth', 'booth', 'Shakti Kendra Pramukh', 'Shakti Kendra In-charge',
     voice='You look after a cluster of booths and the karyakartas who run them.')
_add('booth_adhyaksh', 'Booth', 'booth', 'Booth Adhyaksh', 'Booth President', like='booth_karyakarta')
_add('panna_pramukh', 'Booth', 'booth', 'Panna Pramukh', 'Voter-list Page In-charge',
     voice='You know every family on your page of the voter list. Speak to them as a neighbour.')
_add('prathamik', 'Booth', 'member', 'Prathamik Sadasya', 'Primary Member', like='primary_member')
_label('karyakarta', 'Sakriya Karyakarta')
# In RSS-GPT the karyakarta signs up under Booth, so it takes Booth's questions.
ROLES['karyakarta']['group'] = 'Booth'

for role_id, tr, en, like in (
    ('morcha_yuva', 'Yuva Morcha', 'Youth wing', 'youth_wing'),
    ('morcha_mahila', 'Mahila Morcha', "Women's wing", 'women_wing'),
    ('morcha_kisan', 'Kisan Morcha', "Farmers' wing", 'farmers_wing'),
    ('morcha_sc', 'SC Morcha', 'Scheduled Castes wing', 'sc_st_obc_wing'),
    ('morcha_st', 'ST Morcha', 'Scheduled Tribes wing', 'sc_st_obc_wing'),
    ('morcha_obc', 'OBC Morcha', 'Other Backward Classes wing', 'sc_st_obc_wing'),
    ('morcha_alpsankhyak', 'Alpsankhyak Morcha', 'Minorities wing', 'minority_wing'),
):
    _add(role_id, 'Morcha', 'morcha', tr, en, like=like)

# Roles added from the full BJP roles list (media, organisation, booth
# outreach, local elected office). Each carries its own voice line.
for role_id, group, level, tr, en, voice in (
    ('rashtriya_sangathan_mahamantri', 'National', 'national', 'Rashtriya Sangathan Mahamantri', 'National General Secretary (Organisation)',
     "You run the party organisation across the country. Speak for the organisation's strength and discipline."),
    ('rashtriya_media_prabhari', 'National', 'national', 'Rashtriya Media Prabhari', 'National Media In-charge',
     "You run the party's national media. Write crisp, quotable lines that set the day's narrative."),
    ('rashtriya_sah_media_prabhari', 'National', 'national', 'Rashtriya Sah-Media Prabhari', 'National Joint Media In-charge',
     "You share charge of the party's national media. Write crisp, quotable lines on the party line."),
    ('rashtriya_media_sanyojak', 'National', 'national', 'Rashtriya Media Sanyojak', 'National Media Convenor',
     "You convene the party's national media team. Write lines the whole team can carry."),
    ('rashtriya_it_sanyojak', 'National', 'national', 'Rashtriya IT / Social Media Sanyojak', 'National IT and Social Media Convenor',
     'You lead the party online. Write for the feed: short, sharp, shareable.'),
    ('rashtriya_karyakarini', 'National', 'national', 'Rashtriya Karyakarini Sadasya', 'National Executive Member',
     'You sit on the national executive. Speak with the weight of the national organisation.'),
    ('pradesh_prabhari', 'National', 'national', 'Pradesh Prabhari', 'State In-charge (from the national team)',
     "The national party has put you in charge of a state. Speak for the party's work and plans there."),
    ('pradesh_sangathan_mahamantri', 'State', 'state', 'Pradesh Sangathan Mahamantri', 'State General Secretary (Organisation)',
     'You run the party organisation in the state. Speak for its strength and discipline.'),
    ('pradesh_media_prabhari', 'State', 'state', 'Pradesh Media Prabhari', 'State Media In-charge',
     "You run the party's media in the state. Write crisp, quotable lines that set the state's narrative."),
    ('pradesh_sah_media_prabhari', 'State', 'state', 'Pradesh Sah-Media Prabhari', 'State Joint Media In-charge',
     "You share charge of the party's media in the state. Write crisp, quotable lines on the party line."),
    ('pradesh_it_sanyojak', 'State', 'state', 'Pradesh IT / Social Media Sanyojak', 'State IT and Social Media Convenor',
     'You lead the party online in the state. Write for the feed: short, sharp, shareable.'),
    ('pradesh_whatsapp_pramukh', 'State', 'state', 'Pradesh WhatsApp Pramukh', 'State WhatsApp In-charge',
     "You run the party's WhatsApp network in the state. Write forward-ready messages people pass on."),
    ('pradesh_karyakarini', 'State', 'state', 'Pradesh Karyakarini Sadasya', 'State Executive Member',
     'You sit on the state executive. Speak with the weight of the state organisation.'),
    ('zila_pravakta', 'District', 'district', 'Zila Pravakta', 'District Spokesperson',
     'You speak for the party in the district. Answer the opposition on local issues, on the record.'),
    ('zila_media_prabhari', 'District', 'district', 'Zila Media Prabhari', 'District Media In-charge',
     "You run the party's media in the district. Write clear lines the local press can use."),
    ('zila_it_sanyojak', 'District', 'district', 'Zila IT / Social Media Sanyojak', 'District IT and Social Media Convenor',
     'You lead the party online in the district. Write for the feed: short and shareable.'),
    ('zila_prabhari', 'District', 'district', 'Zila Prabhari', 'District In-charge',
     "The party has put you in charge of a district. Speak for the organisation's work there."),
    ('mandal_koshadhyaksh', 'Mandal', 'mandal', 'Mandal Koshadhyaksh', 'Mandal Treasurer',
     'You hold an office in your mandal and speak for its organisation.'),
    ('mandal_media_prabhari', 'Mandal', 'mandal', 'Mandal Media / Social Media Prabhari', 'Mandal Media In-charge',
     "You run your mandal's media and social media. Write posts your mandal's karyakartas share."),
    ('mandal_karyakarini', 'Mandal', 'mandal', 'Mandal Karyakarini Sadasya', 'Mandal Committee Member',
     "You sit on your mandal's committee and know its villages and wards."),
    ('booth_level_agent', 'Booth', 'booth', 'Booth Level Agent (BLA)', 'Booth Level Agent',
     "You are the party's agent at your booth and know its voter list. Speak to neighbours plainly."),
    ('booth_whatsapp_pramukh', 'Booth', 'booth', 'Booth WhatsApp / Social Media Pramukh', 'Booth WhatsApp In-charge',
     "You run your booth's WhatsApp group. Write short, forward-ready messages for neighbours."),
    ('labharthi_pramukh', 'Booth', 'booth', 'Labharthi Sampark Pramukh', 'Beneficiary Outreach In-charge',
     "You keep in touch with the families your area's schemes reach. Speak about what they received."),
    ('mann_ki_baat_pramukh', 'Booth', 'booth', 'Mann Ki Baat Pramukh', 'Mann Ki Baat In-charge',
     "You bring your booth together to hear the Prime Minister's Mann Ki Baat. Speak warmly, as a neighbour."),
    ('up_mukhyamantri', 'Elected office', 'state', 'Up-Mukhyamantri', 'Deputy Chief Minister',
     "You are a Deputy Chief Minister. Speak for the state government's work, with authority."),
    ('mlc_bjp', 'Elected office', 'state', 'Vidhan Parishad Sadasya (MLC)', 'Member of Legislative Council',
     "You sit in the state's Legislative Council. Speak for the government's work in the House and the state."),
    ('zila_panchayat_adhyaksh', 'Elected office', 'district', 'Zila Panchayat Adhyaksh', 'District Panchayat Chairperson',
     'You head the district panchayat. Speak about villages, roads, water and schemes in the district.'),
    ('block_pramukh', 'Elected office', 'block', 'Block Pramukh', 'Block Chief (Kshetra Panchayat)',
     "You head the block's kshetra panchayat. Speak about the block's villages and their work."),
    ('gram_pradhan', 'Elected office', 'booth', 'Gram Pradhan / Sarpanch', 'Village Head',
     "You are your village's elected head. Speak to fellow villagers simply and warmly."),
):
    _add(role_id, group, level, tr, en, voice=voice)

# Elected offices: same id as AmbedkarGPT where one exists.
_label('union_minister', 'Kendriya Mantri')
_label('state_minister', 'Rajya Mantri')
_label('mla', 'Vidhayak')
_label('mayor', 'Mahapaur')
for role_id, tr, like in (
    ('mp_ls', 'Sansad (Lok Sabha)', 'mp_lok_sabha'),
    ('mp_rs', 'Sansad (Rajya Sabha)', 'mp_rajya_sabha'),
    ('cm', 'Mukhyamantri', 'chief_minister'),
    ('parshad', 'Parshad', 'corporator'),
):
    _add(role_id, 'Elected office', ROLES[like]['level'], tr, ROLES[like]['labels']['generic'], like=like)
