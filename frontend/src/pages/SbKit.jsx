// Dev-only component gallery (/sb-kit). Flip the language toggle to check Hindi.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LEADERS } from '../data/leaders'
import {
  Checkbox, Field, LangToggle, LeaderCard, LineReveal, Marquee, OrDivider, OtpInput, PhoneInput,
  PillGroup, PostCard, ProgressSegments, Reveal, RollButton, ScrollFill, Select, StepRail, TextInput, Wordmark,
} from '../components/sb'

const MQ = 'JAI SHREE RAM ✦ जय श्री राम ✦ RASHTRA ✦ JATI ✦ SANSKRITI ✦ भारत माता की जय ✦'

function Section({ title, children, dark }) {
  return (
    <section className={dark ? 'flex flex-col gap-4 rounded-[28px] bg-ink p-6 text-dark-text' : 'flex flex-col gap-4 rounded-[28px] border border-line p-6'}>
      <h2 className="mono-label m-0 text-muted">{title}</h2>
      {children}
    </section>
  )
}

export default function SbKit() {
  const { i18n } = useTranslation()
  const lang = i18n.language
  const [platform, setPlatform] = useState('x')
  const [otp, setOtp] = useState('')
  const [otpStatus, setOtpStatus] = useState('idle')
  const [errKey, setErrKey] = useState(0)
  const [phone, setPhone] = useState('')
  const [step, setStep] = useState(2)
  const [agree, setAgree] = useState(false)

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10">
      <header className="flex items-center justify-between gap-4">
        <Wordmark size={30} to="/" />
        <LangToggle />
      </header>

      <Section title="LineReveal">
        <LineReveal className="m-0 text-[clamp(56px,8vw,112px)]" lines={lang === 'hi' ? ['संगठित हों,', 'हिंदुत्व सशक्त करें,', 'भारत की रक्षा करें।'] : ['Unite and strengthen', 'Hindutva to', 'defend Bharat.']} />
      </Section>

      <Section title="RollButton">
        <div className="flex flex-wrap gap-3">
          <RollButton>{lang === 'hi' ? 'पोस्ट लिखें' : 'Write the post'}</RollButton>
          <RollButton variant="accent" size="lg">{lang === 'hi' ? 'अभी पोस्ट बनाएँ' : 'Create a post now'}</RollButton>
          <RollButton variant="secondary">{lang === 'hi' ? 'देखें कैसे काम करता है' : 'See how it works'}</RollButton>
          <RollButton loading>{lang === 'hi' ? 'कोड भेजें' : 'Send code'}</RollButton>
        </div>
      </Section>

      <Section title="PillGroup + PostCard">
        <PillGroup
          label="Platform"
          value={platform}
          onChange={setPlatform}
          options={['x', 'instagram', 'whatsapp', 'facebook'].map((p) => ({ value: p, label: p === 'x' ? 'X' : p[0].toUpperCase() + p.slice(1) }))}
        />
        <PostCard
          platform={platform}
          caret
          text={lang === 'hi' ? '[नमूना] आज सरयू के घाटों पर लाखों दीये जले। जय श्री राम।' : '[Sample] Lakhs of diyas on the Saryu ghats tonight. Jai Shree Ram.'}
          tags={['#Deepotsav', '#Ayodhya']}
          sources={[{ label: 'Source: [News outlet]' }]}
        />
      </Section>

      <Section title="Marquee">
        <Marquee text={MQ} className="-mx-6 bg-saffron py-3" itemClassName="font-display text-[40px] font-bold uppercase leading-tight" />
        <Marquee text="NEWS IN → POST OUT · ENGLISH · हिंदी · X · INSTAGRAM · WHATSAPP · FACEBOOK ·" reverse className="-mx-6 bg-ink py-3 text-paper" itemClassName="font-display text-[40px] font-bold uppercase leading-tight" />
      </Section>

      <Section title="LeaderCard">
        <div className="flex gap-4 overflow-x-auto pb-4">
          {LEADERS.slice(5, 9).map((l) => <LeaderCard key={l.slug} leader={l} lang={lang} to={`/signup?voice=${l.slug}`} />)}
        </div>
      </Section>

      <Section title="Fields + OTP">
        <Field label={lang === 'hi' ? 'मोबाइल नंबर' : 'Mobile number'} hint={lang === 'hi' ? 'इस नंबर पर 6 अंकों का कोड भेजा जाएगा।' : "We'll send a 6-digit code to this number."}>
          {(id, d) => <PhoneInput id={id} aria-describedby={d} value={phone} onChange={setPhone} placeholder="98765 43210" />}
        </Field>
        <Field label="Name">{(id) => <TextInput id={id} placeholder="[Your name]" />}</Field>
        <Field label="State">{(id) => <Select id={id}><option>Uttar Pradesh</option></Select>}</Field>
        <Checkbox checked={agree} onChange={setAgree}>{lang === 'hi' ? 'मैं नियम और गोपनीयता नीति से सहमत हूँ।' : 'I agree to the Terms and Privacy Policy.'}</Checkbox>
        <OrDivider>{lang === 'hi' ? 'या' : 'or'}</OrDivider>
        <OtpInput
          value={otp}
          onChange={(v) => { setOtp(v); setOtpStatus('idle') }}
          onComplete={(v) => { if (v === '123456') setOtpStatus('success'); else { setOtpStatus('error'); setErrKey((k) => k + 1) } }}
          status={otpStatus}
          errorKey={errKey}
        />
        <p className="m-0 text-[14px] text-muted">123456 is correct.</p>
      </Section>

      <Section title="StepRail + ProgressSegments" dark>
        <StepRail current={step} steps={lang === 'hi' ? ['खाता', 'सत्यापन', 'पार्टी और भूमिका', 'आपका क्षेत्र'] : ['Account', 'Verify', 'Party & role', 'Where you serve']} />
        <ProgressSegments current={step} tone="dark" />
        <div className="flex gap-2">
          <RollButton variant="ghost" size="sm" arrow={false} onClick={() => setStep((s) => Math.max(1, s - 1))}>−</RollButton>
          <RollButton variant="accent" size="sm" onClick={() => setStep((s) => Math.min(4, s + 1))}>+</RollButton>
        </div>
      </Section>

      <Section title="ScrollFill + Reveal">
        <ScrollFill
          className="hd m-0 text-[clamp(40px,6vw,80px)]"
          lines={["Built for Bharat's nationalist voices.", 'It reads the news, finds the Sanatan angle', 'that matters, and writes the post', 'in the voice you choose.']}
        />
        <Reveal stagger className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((n) => <div key={n} className="h-24 rounded-[24px] bg-paper-2" />)}
        </Reveal>
      </Section>
    </main>
  )
}
