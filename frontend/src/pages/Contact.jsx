import { useSearchParams } from 'react-router'
import SimplePage from '../components/app/SimplePage.jsx'

/** Contact us. `?kind=role_change` (from Settings) asks for a role change instead. */
export default function Contact() {
  const [params] = useSearchParams()
  const roleChange = params.get('kind') === 'role_change'
  return <SimplePage area={roleChange ? 'roleChange' : 'contact'} form={roleChange ? 'role_change' : 'contact'} />
}
