import { Link } from 'react-router'
import { Icons } from '../sb'

/**
 * The way between log in and sign up: the question, then a button the width
 * of the form. As a sentence ending in a small link it read as fine print.
 */
export default function AuthSwitchLink({ question, label, to, state }) {
  return (
    <div className="flex flex-col items-stretch gap-2">
      <span className="text-center text-[16px] text-ink-2">{question}</span>
      <Link
        to={to}
        state={state}
        className="group inline-flex min-h-14 items-center justify-center gap-2 rounded-full border-[1.5px] border-ink bg-card px-6 text-[17px] font-semibold text-ink no-underline transition-colors hover:bg-ink hover:text-paper"
      >
        {label}
        <Icons.ArrowRight size={18} className="transition-transform duration-200 group-hover:translate-x-1" />
      </Link>
    </div>
  )
}
