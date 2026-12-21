import { useState, type FormEvent } from 'react'
import { Button, ErrorText, Field, Input } from '../components/ui'
import { setLang, t, useLang } from '../lib/i18n'
import { supabase } from '../lib/supabase'

export function Auth() {
  const lang = useLang()
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNote('')
    if (mode === 'reset') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + import.meta.env.BASE_URL })
      if (error) setError(error.message)
      else {
        setNote(t('auth.resetSent'))
        setMode('in')
      }
    } else if (mode === 'in') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.status === 400 ? t('err.login') : t('err.generic'))
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + import.meta.env.BASE_URL } })
      if (error) setError(error.status === 422 || error.status === 400 ? error.message : t('err.generic'))
      else if (!data.session) {
        setNote(t('auth.confirm'))
        setMode('in')
      }
    }
    setBusy(false)
  }

  return (
    <form onSubmit={submit} className="mx-auto flex h-full max-w-md flex-col justify-center gap-4 p-6">
      <div className="mb-4">
        <h1 className="text-[2rem] leading-10 font-semibold tracking-tight">Lootka</h1>
        <p className="text-muted-foreground">{t('app.tagline')}</p>
      </div>
      <Field label={t('auth.email')}>
        <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      {mode !== 'reset' && (
        <Field label={t('auth.password')} hint={mode === 'up' ? t('auth.passwordHint') : undefined}>
          <Input type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
      )}
      <ErrorText>{error}</ErrorText>
      {note && <p className="text-sm">{note}</p>}
      <Button type="submit" full disabled={busy}>
        {t(mode === 'in' ? 'auth.signIn' : mode === 'up' ? 'auth.signUp' : 'auth.resetSend')}
      </Button>
      {mode === 'in' && (
        <Button variant="ghost" full onClick={() => setMode('reset')}>
          {t('auth.forgot')}
        </Button>
      )}
      <Button variant="ghost" full onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
        {t(mode === 'in' ? 'auth.toSignUp' : mode === 'up' ? 'auth.toSignIn' : 'common.back')}
      </Button>
      <Button variant="ghost" className="self-center text-muted-foreground" onClick={() => setLang(lang === 'en' ? 'ru' : 'en')}>
        {lang === 'en' ? 'Русский' : 'English'}
      </Button>
    </form>
  )
}

export function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setError(error.message)
    else onDone()
  }

  return (
    <form onSubmit={submit} className="mx-auto flex h-full max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="mb-4 text-[2rem] leading-10 font-semibold tracking-tight">{t('auth.newPassword')}</h1>
      <Field label={t('auth.password')} hint={t('auth.passwordHint')}>
        <Input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" full disabled={busy}>
        {t('common.save')}
      </Button>
    </form>
  )
}
