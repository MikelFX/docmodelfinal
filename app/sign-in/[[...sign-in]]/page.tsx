import { SignIn } from '@clerk/nextjs'

export default function SignInPage() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--dt-s1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <SignIn />
    </div>
  )
}
