"""
RSS-GPT: the BJP preference questions, registered into AmbedkarGPT's tables.

Two sets shape every post, exactly as in AmbedkarGPT:

  party questions     The same ten questions every party gets (text lives in
                      party_questions.QUESTIONS); here are the BJP's options.
                      What relationship the writer wants with the party: what
                      to lead with, how to answer critics, how hard to hit.
  position questions  Five per role group (National ... Elected office): how
                      someone at that level of the BJP writes.

Every question has a default, so a new account writes role-shaped posts from
its first generation and changes any answer later on the Preferences page or
for one post in the generator's panel. The English option text is what gets
stored and validated, so reword only by adding a new version. The Hindi is
display text.

TODO(before release): have someone in the organisation review the options.
"""

from __future__ import annotations

from backend.pipeline import party_questions as pq
from backend.pipeline import position_questions as posq

PARTY = "bjp"

# ── Party questions: BJP options, in party_questions.QUESTIONS order ────────

PARTY_OPTIONS: list[list[tuple[str, str]]] = [
    [  # 1. When the party is in the news, what to focus on
        ("Development and good governance", "विकास और सुशासन के काम"),
        ("Nationalism and national security", "राष्ट्रवाद और राष्ट्र सुरक्षा"),
        ("Cultural heritage and Sanatan values", "सांस्कृतिक विरासत और सनातन मूल्य"),
        ("Welfare schemes reaching the poorest (Antyodaya)", "सबसे ग़रीब तक पहुँचती कल्याण योजनाएँ (अंत्योदय)"),
        ("The contrast with the opposition's record", "विपक्ष के रिकॉर्ड से तुलना"),
    ],
    [  # 2. A position you agree with
        ("Champion it wholeheartedly", "पूरे विश्वास से उसका प्रबल समर्थन करें"),
        ("Explain it with facts and figures", "तथ्यों और आँकड़ों के साथ समझाएँ"),
        ("Connect it to people's daily lives", "उसे लोगों की रोज़मर्रा की ज़िंदगी से जोड़ें"),
        ("Show why it is better than the opposition's approach", "दिखाएँ कि यह विपक्ष के रवैये से बेहतर क्यों है"),
        ("Support it in a measured, dignified tone", "संयत और गरिमापूर्ण लहजे में समर्थन करें"),
    ],
    [  # 3. When opponents criticise the party
        ("Counter directly with facts and figures", "तथ्यों और आँकड़ों से सीधा जवाब दें"),
        ("Turn the question back to the opposition's own record", "सवाल विपक्ष के अपने रिकॉर्ड की ओर मोड़ें"),
        ("Expose the contradictions in their argument", "उनके तर्क के विरोधाभास उजागर करें"),
        ("Give the historical context they leave out", "वह ऐतिहासिक संदर्भ दें जो वे छोड़ देते हैं"),
        ("Respond calmly without getting defensive", "बिना रक्षात्मक हुए शांति से जवाब दें"),
    ],
    [  # 4. A mistake or legitimate criticism
        ("Defend the party unless the criticism is clearly proven", "जब तक आलोचना साफ़ साबित न हो, पार्टी का बचाव करें"),
        ("Acknowledge it and highlight the corrective steps", "उसे स्वीकारें और सुधार के कदम सामने रखें"),
        ("Put it in the context of the overall record", "उसे पूरे रिकॉर्ड के संदर्भ में रखें"),
        ("Address it briefly and move to the larger picture", "संक्षेप में ज़िक्र करें और बड़ी तस्वीर पर आएँ"),
        ("Focus on the larger work being done", "हो रहे बड़े काम पर ध्यान केंद्रित करें"),
    ],
    [  # 5. Emotional energy
        ("Proud and confident", "गर्व और आत्मविश्वास से भरी"),
        ("Inspiring and hopeful", "प्रेरक और आशा से भरी"),
        ("Fierce and combative", "तेज़ और जुझारू"),
        ("Devotional and culturally rooted", "श्रद्धा और संस्कृति से जुड़ी"),
        ("Calm and persuasive", "शांत और असरदार"),
    ],
    [  # 6. Comparing with opponents
        ("Development work: then versus now", "विकास कार्य: तब बनाम अब"),
        ("Clean governance versus their scams", "स्वच्छ शासन बनाम उनके घोटाले"),
        ("Strong leadership versus dynasty politics", "मज़बूत नेतृत्व बनाम परिवारवाद"),
        ("National security and decisive action", "राष्ट्र सुरक्षा और निर्णायक फ़ैसले"),
        ("Promises kept versus promises broken", "निभाए गए वादे बनाम तोड़े गए वादे"),
    ],
    [  # 7. The party's identity
        ("The party of Nation First", "'राष्ट्र प्रथम' की पार्टी"),
        ("The party of Sabka Saath, Sabka Vikas", "सबका साथ, सबका विकास की पार्टी"),
        ("The guardian of India's culture and civilisation", "भारत की संस्कृति और सभ्यता की संरक्षक"),
        ("The world's largest party of karyakartas", "दुनिया की सबसे बड़ी कार्यकर्ता-आधारित पार्टी"),
        ("The party of the poor, farmers, youth and women", "ग़रीब, किसान, युवा और महिलाओं की पार्टी"),
    ],
    [  # 8. The party's historical legacy
        ("Highlight the journey from the Jana Sangh to today", "जनसंघ से आज तक की यात्रा सामने लाएँ"),
        ("Recall founders like Dr. Syama Prasad Mookerjee and Pt. Deendayal Upadhyaya", "डॉ. श्यामा प्रसाद मुखर्जी और पं. दीनदयाल उपाध्याय जैसे संस्थापकों को याद करें"),
        ("Connect it to the struggle against the Emergency", "आपातकाल के विरुद्ध संघर्ष से जोड़ें"),
        ("Connect historic achievements like Ram Mandir and Article 370 to today", "राम मंदिर और अनुच्छेद 370 जैसी ऐतिहासिक उपलब्धियों को आज से जोड़ें"),
        ("Use history only when it directly strengthens the argument", "इतिहास का इस्तेमाल तभी करें जब वह तर्क को सीधे मज़बूत करे"),
    ],
    [  # 9. A major controversy involving the party
        ("A strong rebuttal defending the party", "पार्टी का बचाव करता मज़बूत जवाब"),
        ("A fact-check of the claims being made", "किए जा रहे दावों की तथ्य-जाँच"),
        ("A counter-attack on the opposition's role", "विपक्ष की भूमिका पर पलटवार"),
        ("The party's position, stated clearly", "पार्टी का रुख़, साफ़ शब्दों में"),
        ("A calm explainer that clears the confusion", "भ्रम दूर करने वाला शांत स्पष्टीकरण"),
    ],
    [  # 10. Overall attitude (compulsory)
        ("Strongly supportive", "पूरी तरह समर्थक"),
        ("Supportive and fact-based", "समर्थक और तथ्य आधारित"),
        ("Supportive, with the focus on work done", "समर्थक, किए गए काम पर ज़ोर के साथ"),
        ("Supportive but willing to note shortcomings", "समर्थक, पर कमियों को मानने को तैयार"),
        ("Analytical and issue-based", "विश्लेषणात्मक और मुद्दा आधारित"),
    ],
]

# One coherent default writer: development-led, factual, turns criticism back
# on the opposition's record, proud in tone. Q10 is "Supportive and fact-based",
# not "Strongly supportive": an unconditional line should be chosen, not given.
PARTY_DEFAULTS = (1, 2, 2, 3, 1, 1, 1, 5, 2, 2)


# ── Position questions, per role group ─────────────────────────────────────

def _q(en, hi, *options):
    return posq._q(en, hi, *options)


GREETING = ("A greeting: Jai Shree Ram / Bharat Mata ki Jai", "अभिवादन: जय श्री राम / भारत माता की जय")

POSITION: dict[str, list[dict]] = {
    "National": [
        _q("As a national-level BJP voice, what should your posts lead with?",
           "राष्ट्रीय स्तर की भाजपा आवाज़ के रूप में आपकी पोस्ट किससे शुरू हों?",
           ("The government's national achievements", "सरकार की राष्ट्रीय उपलब्धियाँ"),
           ("India's rising global standing", "दुनिया में भारत का बढ़ता क़द"),
           ("National security and unity", "राष्ट्र सुरक्षा और एकता"),
           ("The party's ideological vision: Antyodaya and cultural nationalism", "पार्टी की वैचारिक दृष्टि: अंत्योदय और सांस्कृतिक राष्ट्रवाद"),
           ("The issue of the day, framed in the national interest", "आज का मुद्दा, राष्ट्रहित के नज़रिए से")),
        _q("What should the body of a national post carry?",
           "राष्ट्रीय पोस्ट के मुख्य हिस्से में क्या हो?",
           ("Data and outcomes of national schemes", "राष्ट्रीय योजनाओं के आँकड़े और नतीजे"),
           ("The policy reasoning, in simple words", "नीति का तर्क, आसान शब्दों में"),
           ("Historical context and the long view", "ऐतिहासिक संदर्भ और लंबी दृष्टि"),
           ("A comparison with the UPA years", "यूपीए के वर्षों से तुलना"),
           ("How it reaches ordinary families", "यह आम परिवारों तक कैसे पहुँचता है")),
        _q("How should a national post take on the opposition?",
           "राष्ट्रीय पोस्ट विपक्ष से कैसे निपटे?",
           ("Hold their leadership to its record in government", "उनके नेतृत्व को सत्ता के समय के रिकॉर्ड पर घेरें"),
           ("Expose the contradictions in their statements", "उनके बयानों के विरोधाभास उजागर करें"),
           ("Question their stand on national security", "राष्ट्र सुरक्षा पर उनके रुख़ पर सवाल उठाएँ"),
           ("Point out dynasty politics", "परिवारवाद की राजनीति पर सवाल उठाएँ"),
           ("Rise above them and focus on our work", "उनसे ऊपर उठकर अपने काम पर ध्यान दें")),
        _q("What kind of national voice should your posts have?",
           "आपकी पोस्ट में किस तरह की राष्ट्रीय आवाज़ हो?",
           ("Statesmanlike and authoritative", "राजनेता जैसी और आधिकारिक"),
           ("Proud and assertive", "गर्वीली और दृढ़"),
           ("Sharp, in the spokesperson's style", "तीखी, प्रवक्ता की शैली में"),
           ("Warm and people-centric", "आत्मीय और जन-केंद्रित"),
           ("Measured and data-driven", "संयत और आँकड़ों पर आधारित")),
        _q("What should a national post leave the reader with?",
           "राष्ट्रीय पोस्ट पढ़कर पाठक के मन में क्या रहे?",
           ("Pride in the nation's progress", "देश की प्रगति पर गर्व"),
           ("Trust in the leadership", "नेतृत्व पर भरोसा"),
           ("A clear answer to the opposition", "विपक्ष को साफ़ जवाब"),
           ("A call to join the mission of a Viksit Bharat", "विकसित भारत के मिशन से जुड़ने का आह्वान"),
           ("A line people can repeat", "लोगों की ज़ुबान पर चढ़ने वाली पंक्ति")),
    ],
    "State": [
        _q("What should your state-level posts lead with?",
           "राज्य स्तर की आपकी पोस्ट किससे शुरू हों?",
           ("The double-engine government's work in the state", "राज्य में डबल इंजन सरकार का काम"),
           ("Central schemes reaching the state", "राज्य तक पहुँचती केंद्र की योजनाएँ"),
           ("The state's identity, culture and pride", "राज्य की पहचान, संस्कृति और गौरव"),
           ("Where the opposition governs the state: its failures", "जहाँ राज्य में विपक्ष की सरकार है: उसकी विफलताएँ"),
           ("The state issue of the day", "राज्य का आज का मुद्दा")),
        _q("What should the body of a state post carry?",
           "राज्य स्तर की पोस्ट के मुख्य हिस्से में क्या हो?",
           ("Projects, figures and the districts that benefited", "परियोजनाएँ, आँकड़े और लाभ पाने वाले ज़िले"),
           ("A before-and-after comparison in the state", "राज्य में पहले और अब की तुलना"),
           ("How central policy reaches life in the state", "केंद्र की नीति राज्य के जीवन तक कैसे पहुँचती है"),
           ("The state's history and its heroes", "राज्य का इतिहास और उसके नायक"),
           ("Stories of local beneficiaries", "स्थानीय लाभार्थियों की कहानियाँ")),
        _q("How should you take on the opposition in the state?",
           "राज्य में विपक्ष से कैसे निपटें?",
           ("Their past governments' record in the state", "राज्य में उनकी पिछली सरकारों का रिकॉर्ड"),
           ("Law and order under their rule", "उनके शासन में क़ानून-व्यवस्था"),
           ("Corruption and family politics in their state units", "उनकी राज्य इकाइयों में भ्रष्टाचार और परिवारवाद"),
           ("Their promises versus their delivery", "उनके वादे बनाम उनका काम"),
           ("Keep criticism brief and focus on our work", "आलोचना संक्षिप्त रखें, अपने काम पर ध्यान दें")),
        _q("What kind of state voice should your posts have?",
           "आपकी पोस्ट में किस तरह की प्रदेश आवाज़ हो?",
           ("A confident state leader", "आत्मविश्वासी प्रदेश नेता"),
           ("Sharp and combative", "तीखी और जुझारू"),
           ("Rooted in the state's language and culture", "राज्य की भाषा और संस्कृति में रची"),
           ("Calm and factual", "शांत और तथ्यपरक"),
           ("Warm and close to the people", "आत्मीय और जनता के क़रीब")),
        _q("What should a state post leave the reader with?",
           "राज्य स्तर की पोस्ट पढ़कर पाठक के मन में क्या रहे?",
           ("Pride in the state's progress", "राज्य की प्रगति पर गर्व"),
           ("Trust in the double-engine government", "डबल इंजन सरकार पर भरोसा"),
           ("A clear answer to the opposition", "विपक्ष को साफ़ जवाब"),
           ("A call to join the party's campaign in the state", "राज्य में पार्टी के अभियान से जुड़ने का आह्वान"),
           ("A memorable line in the state's own idiom", "राज्य के अपने मुहावरे में यादगार पंक्ति")),
    ],
    "District": [
        _q("What should your district-level posts lead with?",
           "ज़िला स्तर की आपकी पोस्ट किससे शुरू हों?",
           ("Development work in the district", "ज़िले में विकास कार्य"),
           ("Schemes reaching families in the district", "ज़िले के परिवारों तक पहुँचती योजनाएँ"),
           ("The district's local issue of the day", "ज़िले का आज का स्थानीय मुद्दा"),
           ("Party programmes and events in the district", "ज़िले में पार्टी के कार्यक्रम और आयोजन"),
           ("Local heritage and festivals", "स्थानीय विरासत और पर्व")),
        _q("What should the body of a district post carry?",
           "ज़िला स्तर की पोस्ट के मुख्य हिस्से में क्या हो?",
           ("Places, projects and numbers in the district, by name", "ज़िले की जगहें, परियोजनाएँ और आँकड़े, नाम लेकर"),
           ("How national and state policy plays out locally", "राष्ट्रीय और राज्य नीति का स्थानीय असर"),
           ("Stories of local beneficiaries", "स्थानीय लाभार्थियों की कहानियाँ"),
           ("What the party organisation is doing on the ground", "ज़मीन पर पार्टी संगठन क्या कर रहा है"),
           ("Local history and pride", "स्थानीय इतिहास और गौरव")),
        _q("How should a district post take on the opposition?",
           "ज़िला स्तर की पोस्ट विपक्ष से कैसे निपटे?",
           ("Local opposition leaders' record", "स्थानीय विपक्षी नेताओं का रिकॉर्ड"),
           ("Works that stalled under their rule", "उनके शासन में अटके काम"),
           ("Their absence when people needed help", "ज़रूरत के समय उनकी ग़ैरमौजूदगी"),
           ("The rumours they spread, answered with facts", "उनकी फैलाई अफ़वाहों का तथ्यों से जवाब"),
           ("No attack: keep it about our work", "कोई हमला नहीं: केवल अपने काम की बात")),
        _q("What kind of voice should your district posts have?",
           "आपकी ज़िला पोस्ट में किस तरह की आवाज़ हो?",
           ("A responsible district leader", "ज़िम्मेदार ज़िला नेता"),
           ("An energetic organiser", "ऊर्जावान संगठनकर्ता"),
           ("Plain-spoken and local", "सीधी और स्थानीय बोली"),
           ("Firm and combative", "दृढ़ और जुझारू"),
           ("Warm and familiar", "आत्मीय और अपनापन लिए")),
        _q("How should a district post end?",
           "ज़िला स्तर की पोस्ट कैसे ख़त्म हो?",
           ("An invitation to a programme or event", "किसी कार्यक्रम या आयोजन का न्योता"),
           ("Thanks to the karyakartas and the people", "कार्यकर्ताओं और जनता का आभार"),
           ("A promise that the work continues", "काम जारी रहने का वादा"),
           ("A clear answer to local critics", "स्थानीय आलोचकों को साफ़ जवाब"),
           ("A slogan for the district", "ज़िले के लिए एक नारा")),
    ],
    "Mandal": [
        _q("What should your mandal-level posts lead with?",
           "मंडल स्तर की आपकी पोस्ट किससे शुरू हों?",
           ("Work done in the villages and wards of the mandal", "मंडल के गाँवों और वार्डों में हुआ काम"),
           ("Schemes that reached families you know", "आपकी पहचान वाले परिवारों तक पहुँची योजनाएँ"),
           ("Local problems and how they are being solved", "स्थानीय समस्याएँ और उनका समाधान"),
           ("Party meetings, campaigns and seva work", "पार्टी बैठकें, अभियान और सेवा कार्य"),
           ("Festivals and community events", "पर्व और सामुदायिक आयोजन")),
        _q("What should the body of a mandal post carry?",
           "मंडल स्तर की पोस्ट के मुख्य हिस्से में क्या हो?",
           ("The names of villages and wards", "गाँवों और वार्डों के नाम"),
           ("Simple facts from the ground", "ज़मीन से जुड़े सीधे तथ्य"),
           ("How a national scheme changed a local life", "राष्ट्रीय योजना ने एक स्थानीय जीवन कैसे बदला"),
           ("What the karyakartas did together", "कार्यकर्ताओं ने मिलकर क्या किया"),
           ("The plans ahead for the mandal", "मंडल की आगे की योजनाएँ")),
        _q("How should a mandal post deal with the opposition?",
           "मंडल स्तर की पोस्ट विपक्ष से कैसे निपटे?",
           ("Answer rumours in the area with facts", "इलाक़े की अफ़वाहों का तथ्यों से जवाब दें"),
           ("Remind people what the opposition never did here", "याद दिलाएँ कि विपक्ष ने यहाँ क्या कभी नहीं किया"),
           ("Their empty promises at election time", "चुनाव के समय उनके खोखले वादे"),
           ("A light, good-humoured jab", "हल्का, मज़ाकिया तंज़"),
           ("No attack, only our work", "कोई हमला नहीं, केवल अपना काम")),
        _q("What kind of voice should your mandal posts have?",
           "आपकी मंडल पोस्ट में किस तरह की आवाज़ हो?",
           ("A trusted local leader", "भरोसेमंद स्थानीय नेता"),
           ("A neighbour talking", "पड़ोसी से बात करने जैसी"),
           ("Energetic and mobilising", "ऊर्जावान और जोड़ने वाली"),
           ("Respectful and humble", "विनम्र और सम्मानजनक"),
           ("With the flavour of the local dialect", "स्थानीय बोली के रंग में")),
        _q("How should a mandal post end?",
           "मंडल स्तर की पोस्ट कैसे ख़त्म हो?",
           ("An invitation to the next meeting", "अगली बैठक का न्योता"),
           ("A request to share the post", "पोस्ट शेयर करने का आग्रह"),
           ("An offer of help with any scheme", "किसी भी योजना में मदद की पेशकश"),
           ("Thanks to the karyakartas", "कार्यकर्ताओं का आभार"),
           GREETING),
    ],
    "Booth": [
        _q("What should your booth-level posts lead with?",
           "बूथ स्तर की आपकी पोस्ट किससे शुरू हों?",
           ("A scheme a family on your list received", "आपकी सूची के किसी परिवार को मिली योजना"),
           ("Work in your street or mohalla", "आपकी गली या मोहल्ले में हुआ काम"),
           ("A neighbourhood problem and its solution", "मोहल्ले की समस्या और उसका समाधान"),
           ("Voter awareness: registration and voting", "मतदाता जागरूकता: नाम जुड़वाना और मतदान"),
           ("A festival or seva activity in the area", "इलाक़े का कोई पर्व या सेवा कार्य")),
        _q("What should the body of a booth post carry?",
           "बूथ स्तर की पोस्ट के मुख्य हिस्से में क्या हो?",
           ("One real story, told simply", "एक सच्ची कहानी, सीधे शब्दों में"),
           ("How to get the benefit of a scheme", "किसी योजना का लाभ कैसे लें"),
           ("What changed in the area in recent years", "हाल के वर्षों में इलाक़े में क्या बदला"),
           ("What the booth team did", "बूथ टीम ने क्या किया"),
           ("A simple fact that answers a rumour", "अफ़वाह का जवाब देता एक सीधा तथ्य")),
        _q("How should a booth post deal with the opposition?",
           "बूथ स्तर की पोस्ट विपक्ष से कैसे निपटे?",
           ("Answer local rumours with facts", "स्थानीय अफ़वाहों का तथ्यों से जवाब दें"),
           ("Remind people how things were before", "याद दिलाएँ कि पहले हालात कैसे थे"),
           ("Ask the opposition one gentle question", "विपक्ष से एक नरम सवाल पूछें"),
           ("A light, friendly jab", "हल्का, दोस्ताना तंज़"),
           ("No attack at all", "बिल्कुल कोई हमला नहीं")),
        _q("What kind of voice should your booth posts have?",
           "आपकी बूथ पोस्ट में किस तरह की आवाज़ हो?",
           ("Like family", "परिवार के सदस्य जैसी"),
           ("Like a helpful neighbour", "मददगार पड़ोसी जैसी"),
           ("Simple and devotional", "सरल और श्रद्धा भरी"),
           ("Cheerful and energetic", "ख़ुशमिज़ाज और ऊर्जावान"),
           ("Respectful to elders, friendly to the young", "बड़ों से आदर, युवाओं से दोस्ताना")),
        _q("How should a booth post end?",
           "बूथ स्तर की पोस्ट कैसे ख़त्म हो?",
           ("An invitation to come and meet you", "आकर मिलने का न्योता"),
           ("A request to vote or check their name on the list", "मतदान करने या सूची में नाम जाँचने का आग्रह"),
           ("A request to forward it to family groups", "परिवार के ग्रुपों में भेजने का आग्रह"),
           ("An offer of help with any scheme", "किसी भी योजना में मदद की पेशकश"),
           GREETING),
    ],
    "Morcha": [
        _q("What should your morcha posts lead with?",
           "आपकी मोर्चा पोस्ट किससे शुरू हों?",
           ("Schemes for the people your morcha serves", "आपके मोर्चे से जुड़े लोगों के लिए योजनाएँ"),
           ("The representation and respect the party has given them", "पार्टी द्वारा दिया गया प्रतिनिधित्व और सम्मान"),
           ("Achievers and role models among them", "उनके बीच के सफल लोग और प्रेरक उदाहरण"),
           ("Morcha campaigns and events", "मोर्चा के अभियान और आयोजन"),
           ("The issue of the day, as it affects them", "आज का मुद्दा, उन पर असर के नज़रिए से")),
        _q("What should the body of a morcha post carry?",
           "मोर्चा पोस्ट के मुख्य हिस्से में क्या हो?",
           ("Figures on the benefits that reached them", "उन तक पहुँचे लाभ के आँकड़े"),
           ("Stories of people whose lives changed", "उन लोगों की कहानियाँ जिनका जीवन बदला"),
           ("The party's record of standing with them", "उनके साथ खड़े रहने का पार्टी का रिकॉर्ड"),
           ("What the morcha is doing on the ground", "मोर्चा ज़मीन पर क्या कर रहा है"),
           ("The road ahead", "आगे का रास्ता")),
        _q("How should a morcha post take on the opposition?",
           "मोर्चा पोस्ट विपक्ष से कैसे निपटे?",
           ("How the opposition treated them only as a vote bank", "विपक्ष ने उन्हें केवल वोट बैंक की तरह कैसे देखा"),
           ("The opposition's broken promises to them", "उनसे किए विपक्ष के टूटे वादे"),
           ("Misinformation spread among them, answered with facts", "उनके बीच फैलाई ग़लत जानकारी का तथ्यों से जवाब"),
           ("The opposition's record when it was in power", "सत्ता में रहते विपक्ष का रिकॉर्ड"),
           ("No attack: focus on empowerment", "कोई हमला नहीं: सशक्तिकरण पर ध्यान")),
        _q("What kind of voice should your morcha posts have?",
           "आपकी मोर्चा पोस्ट में किस तरह की आवाज़ हो?",
           ("Proud and empowering", "गर्वीली और सशक्त बनाने वाली"),
           ("Warm and inclusive", "आत्मीय और सबको साथ लेने वाली"),
           ("Energetic and youthful", "ऊर्जावान और युवा"),
           ("Dignified and respectful", "गरिमापूर्ण और सम्मानजनक"),
           ("Firm and assertive", "दृढ़ और मुखर")),
        _q("What should a morcha post leave the reader with?",
           "मोर्चा पोस्ट पढ़कर पाठक के मन में क्या रहे?",
           ("A call to join the morcha", "मोर्चा से जुड़ने का आह्वान"),
           ("Pride and self-respect", "गर्व और स्वाभिमान"),
           ("Trust in the party", "पार्टी पर भरोसा"),
           ("How to avail a scheme", "योजना का लाभ लेने की जानकारी"),
           ("A message of unity: Sabka Saath, Sabka Vikas", "एकता का संदेश: सबका साथ, सबका विकास")),
    ],
    "Elected office": [
        _q("As an elected representative, what should your posts lead with?",
           "निर्वाचित प्रतिनिधि के रूप में आपकी पोस्ट किससे शुरू हों?",
           ("Work done in your constituency", "आपके क्षेत्र में हुए काम"),
           ("What you raised in the House or with ministers", "सदन में या मंत्रियों के सामने उठाए मुद्दे"),
           ("Funds and projects brought to the area", "क्षेत्र में लाई गई राशि और परियोजनाएँ"),
           ("The government's policy, explained for your voters", "मतदाताओं के लिए सरकार की नीति की व्याख्या"),
           ("The issue of the day, as it affects your constituency", "आज का मुद्दा, क्षेत्र पर असर के नज़रिए से")),
        _q("What should the body of your posts carry?",
           "आपकी पोस्ट के मुख्य हिस्से में क्या हो?",
           ("Specific projects, amounts and places", "विशिष्ट परियोजनाएँ, राशि और जगहें"),
           ("Before and after in the constituency", "क्षेत्र में पहले और अब"),
           ("Your own effort and follow-up", "आपका अपना प्रयास और पैरवी"),
           ("People's feedback and stories", "लोगों की प्रतिक्रिया और कहानियाँ"),
           ("What comes next", "आगे क्या होगा")),
        _q("When your work or the government is criticised, how should your post respond?",
           "जब आपके काम या सरकार की आलोचना हो, तो पोस्ट कैसे जवाब दे?",
           ("Answer with facts and the record", "तथ्यों और रिकॉर्ड से जवाब दें"),
           ("Turn it to the critic's own record", "आलोचक के अपने रिकॉर्ड की ओर मोड़ें"),
           ("Acknowledge the concern and show the steps taken", "चिंता स्वीकारें और उठाए कदम दिखाएँ"),
           ("Stay above it and talk about the work", "उससे ऊपर रहकर काम की बात करें"),
           ("A firm rebuttal", "दृढ़ प्रत्युत्तर")),
        _q("What kind of voice should your posts have?",
           "आपकी पोस्ट में किस तरह की आवाज़ हो?",
           ("A responsible public servant", "ज़िम्मेदार जनसेवक"),
           ("A confident leader", "आत्मविश्वासी नेता"),
           ("Approachable and humble", "सुलभ और विनम्र"),
           ("Sharp and articulate", "तीखी और प्रभावशाली"),
           ("Calm and factual", "शांत और तथ्यपरक")),
        _q("How should your posts end?",
           "आपकी पोस्ट कैसे ख़त्म हों?",
           ("Gratitude to the voters", "मतदाताओं का आभार"),
           ("A commitment to continue the work", "काम जारी रखने का संकल्प"),
           ("An invitation to meet or share problems", "मिलने या समस्याएँ बताने का न्योता"),
           ("Pride in the area's progress", "क्षेत्र की प्रगति पर गर्व"),
           GREETING),
    ],
}

# What each of the five questions governs, as in position_questions.PARTS.
_PARTS_DEFAULT = ("opening", "middle", "attack", "voice", "close")
_PARTS = {"Elected office": ("opening", "middle", "stance", "voice", "close")}

POSITION_DEFAULTS: dict[str, tuple[int, ...]] = {
    "National": (1, 1, 1, 2, 1),
    "State": (1, 1, 1, 1, 1),
    "District": (1, 1, 1, 1, 2),
    "Mandal": (1, 3, 1, 1, 4),
    "Booth": (1, 1, 1, 2, 4),
    "Morcha": (1, 2, 2, 1, 3),
    "Elected office": (1, 1, 1, 1, 2),
}

_SLUGS = {"Mandal": "mandal", "Booth": "booth", "Morcha": "morcha"}


def position_defaults(group: str) -> dict[str, str]:
    """{question_id: default answer} for a BJP role group. Empty when unknown."""
    questions = POSITION.get(group)
    picks = POSITION_DEFAULTS.get(group)
    if not questions or not picks:
        return {}
    return {
        posq.question_id(PARTY, group, n): q["options"][picks[n - 1] - 1][0]
        for n, q in enumerate(questions, start=1)
    }


def register() -> None:
    """Add the BJP sets to AmbedkarGPT's tables. Safe to call more than once."""
    pq.OPTIONS[PARTY] = PARTY_OPTIONS
    pq.DEFAULT_NUMBERS[PARTY] = PARTY_DEFAULTS
    if PARTY not in pq.PARTIES:
        pq.PARTIES = (*pq.PARTIES, PARTY)
    for number, facet in enumerate(pq._FACETS, start=1):
        pq._FACET_BY_ID[pq.question_id(PARTY, number)] = facet

    posq.GROUP_SLUGS.update(_SLUGS)
    for group, questions in POSITION.items():
        posq.POSITION_QUESTIONS[(PARTY, group)] = questions
        parts = _PARTS.get(group, _PARTS_DEFAULT)
        posq.PARTS[(PARTY, group)] = parts
        for number, part in enumerate(parts, start=1):
            posq._PART_BY_ID[posq.question_id(PARTY, group, number)] = part


register()
