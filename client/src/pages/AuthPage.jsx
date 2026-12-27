import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Eye, EyeOff, Sprout } from 'lucide-react'
import { useDispatch } from 'react-redux'
import { api, setAccessToken } from '../services/api'
import { setSession } from '../features/auth/authSlice'

const roles = [
  { value: 'farmer', label: 'Farmer' },
  { value: 'buyer', label: 'Buyer' },
  { value: 'storage_owner', label: 'Storage owner' },
]

export function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const [searchParams] = useSearchParams()
  const [visible, setVisible] = useState(false)
  const [serverError, setServerError] = useState('')
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const initialRole = roles.some((role) => role.value === searchParams.get('role'))
    ? searchParams.get('role')
    : 'farmer'
  const schema = z.object({
    ...(isRegister ? { name: z.string().trim().min(2, 'Enter your name').max(100) } : {}),
    email: z.string().trim().email('Enter a valid email address'),
    password: z
      .string()
      .min(isRegister ? 10 : 1, isRegister ? 'Use at least 10 characters' : 'Enter your password')
      .max(128),
    ...(isRegister ? { role: z.enum(['farmer', 'buyer', 'storage_owner']) } : {}),
  })
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { role: initialRole },
  })

  async function submit(values) {
    setServerError('')
    try {
      const { data } = await api.post(isRegister ? '/auth/register' : '/auth/login', {
        ...values,
        preferredLanguage: localStorage.getItem('krishisetu-language') || 'en',
      })
      setAccessToken(data.data.accessToken)
      dispatch(setSession(data.data))
      navigate(
        data.data.user.role === 'farmer'
          ? '/farmer'
          : data.data.user.role === 'buyer'
            ? '/buyer'
            : data.data.user.role === 'storage_owner'
              ? '/storage/owner'
              : '/crops',
      )
    } catch (error) {
      setServerError(
        error.response?.data?.message || 'We could not sign you in. Check your connection and try again.',
      )
    }
  }

  return (
    <section className="page-shell grid min-h-[650px] items-center gap-10 py-12 lg:grid-cols-[1fr_.9fr]">
      <div className="hidden rounded-[32px] bg-[#e9f0df] p-10 lg:block">
        <Link className="inline-flex items-center gap-2 text-sm font-semibold text-[#52705b]" to="/">
          <ArrowLeft size={16} />
          Back to home
        </Link>
        <div className="mt-16 grid size-16 place-items-center rounded-2xl bg-[#23553a] text-white">
          <Sprout size={30} />
        </div>
        <h1 className="mt-7 max-w-md text-4xl font-semibold leading-tight tracking-tight text-[#203e2c]">
          {isRegister ? 'Make room for better choices.' : 'Welcome back to KrishiSetu.'}
        </h1>
        <p className="mt-4 max-w-md leading-7 text-[#687a6d]">
          A practical place to share harvests, discover buyers and explore local storage options.
        </p>
        <div className="mt-12 rounded-2xl bg-white/80 p-5 text-sm leading-6 text-[#66766a]">
          KrishiSetu connects participants. Prices, verification and suitability are never guaranteed by the
          platform.
        </div>
      </div>
      <div className="mx-auto w-full max-w-lg rounded-3xl border border-[#e5e9df] bg-white p-6 shadow-[0_15px_50px_-35px_rgba(31,61,43,.35)] sm:p-9">
        <Link
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-[#52705b] lg:hidden"
          to="/"
        >
          <ArrowLeft size={16} />
          Back to home
        </Link>
        <p className="eyebrow">{isRegister ? 'Join the marketplace' : 'Your account'}</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight">
          {isRegister ? 'Create your account' : 'Sign in'}
        </h2>
        <p className="mt-2 text-sm text-[#728075]">
          {isRegister
            ? 'Choose a role to get started. You can add more profile details later.'
            : 'Sign in to manage your KrishiSetu activity.'}
        </p>
        <form className="mt-7 space-y-4" onSubmit={handleSubmit(submit)}>
          {isRegister && (
            <label className="field-label">
              Full name
              <input
                className="field-input"
                autoComplete="name"
                placeholder="Your name"
                {...register('name')}
              />
              {errors.name && <span className="field-error">{errors.name.message}</span>}
            </label>
          )}
          <label className="field-label">
            Email address
            <input
              className="field-input"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              {...register('email')}
            />
            {errors.email && <span className="field-error">{errors.email.message}</span>}
          </label>
          <label className="field-label">
            Password
            <span className="relative block">
              <input
                className="field-input pr-12"
                type={visible ? 'text' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                placeholder={isRegister ? 'At least 10 characters' : 'Your password'}
                {...register('password')}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#738176]"
                onClick={() => setVisible(!visible)}
                aria-label={visible ? 'Hide password' : 'Show password'}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
            {errors.password && <span className="field-error">{errors.password.message}</span>}
          </label>
          {isRegister && (
            <label className="field-label">
              I am joining as
              <select className="field-input" {...register('role')}>
                {roles.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {serverError && (
            <p className="rounded-xl bg-[#fff0eb] px-4 py-3 text-sm text-[#a3452f]" role="alert">
              {serverError}
            </p>
          )}
          <button className="button-primary w-full justify-center !py-3.5" disabled={isSubmitting}>
            {isSubmitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-[#738176]">
          {isRegister ? 'Already have an account?' : 'New to KrishiSetu?'}{' '}
          <Link className="font-bold text-[#34784e] hover:underline" to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
        <p className="mt-6 text-center text-[11px] leading-5 text-[#8a958b]">
          By continuing, you agree to use the marketplace responsibly. Account creation does not mean the user
          has been independently verified.
        </p>
      </div>
    </section>
  )
}
