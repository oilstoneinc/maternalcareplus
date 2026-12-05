import { redirect } from 'next/navigation'

export default function PartnerSignUpRedirect() {
  redirect('/sign-in')
}
