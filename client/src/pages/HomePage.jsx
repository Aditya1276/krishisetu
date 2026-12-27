import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, BadgeCheck, Boxes, Sprout } from 'lucide-react'

const steps = [
  {
    number: '01',
    title: 'List your harvest',
    detail: 'Share your crop, available quantity and expected price in a few simple steps.',
    icon: Sprout,
  },
  {
    number: '02',
    title: 'Browse crop listings',
    detail: 'Explore available harvests and review the details farmers have shared.',
    icon: Boxes,
  },
  {
    number: '03',
    title: 'Manage your listings',
    detail: 'Update your crop details or archive a listing from your farmer dashboard.',
    icon: Sprout,
  },
]

export function HomePage() {
  const { t } = useTranslation()
  return (
    <>
      <section className="hero-surface overflow-hidden">
        <div className="page-shell grid min-h-[590px] items-center gap-12 py-16 lg:grid-cols-[1.05fr_.95fr] lg:py-20">
          <div className="relative z-10 max-w-2xl">
            <div className="eyebrow">
              <span className="size-2 rounded-full bg-[#d3a342]" />
              {t('hero.eyebrow')}
            </div>
            <h1 className="mt-6 max-w-2xl text-[clamp(2.8rem,6vw,5.35rem)] font-semibold leading-[1.04] tracking-[-.055em] text-[#173b2b]">
              {t('hero.title')}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-[#5c7162]">{t('hero.description')}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link className="button-primary !px-6 !py-3.5" to="/register?role=farmer">
                {t('hero.sell')}
                <ArrowRight size={17} />
              </Link>
              <Link className="button-secondary !px-6 !py-3.5" to="/crops">
                {t('hero.browseCrops')}
                <ArrowRight size={17} />
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-[#5c7162]">
              <span className="inline-flex items-center gap-2">
                <BadgeCheck size={17} className="text-[#41875a]" />
                No guaranteed-price claims
              </span>
              <span className="inline-flex items-center gap-2">
                <Boxes size={17} className="text-[#41875a]" />
                Details shared by farmers
              </span>
            </div>
          </div>
          <div className="hero-illustration relative mx-auto flex h-[390px] w-full max-w-[520px] items-center justify-center">
            <div className="absolute inset-[4%] rounded-[42%_58%_43%_57%/45%_42%_58%_55%] bg-[#dfebce]" />
            <div className="absolute right-[9%] top-[7%] size-20 rounded-full bg-[#f4d993]" />
            <div className="absolute bottom-[6%] left-[6%] h-36 w-56 rotate-[-9deg] rounded-[50%] bg-[#a8c981]" />
            <div className="absolute bottom-[6%] right-[5%] h-28 w-52 rotate-[8deg] rounded-[50%] bg-[#d6e3b6]" />
            <div className="relative z-10 grid size-[270px] place-items-center rounded-[42%_58%_43%_57%/45%_42%_58%_55%] border-[13px] border-white/75 bg-gradient-to-br from-[#79a84d] via-[#467b45] to-[#235a3b] shadow-[0_28px_80px_-26px_rgba(28,73,48,.55)]">
              <div className="absolute inset-5 rounded-[inherit] border border-white/25" />
              <Sprout className="text-[#f7f1c4]" size={116} strokeWidth={1.2} />
            </div>
            <div className="absolute left-0 top-[20%] z-20 rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-lg">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#859187]">Marketplace</p>
              <p className="mt-1 font-bold text-[#244a34]">Farmer crop listings</p>
            </div>
            <div className="absolute bottom-[14%] right-0 z-20 rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-lg">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#859187]">
                Open listings
              </p>
              <p className="mt-1 font-bold text-[#244a34]">Browse available crops</p>
            </div>
          </div>
        </div>
      </section>
      <section className="page-shell grid gap-4 py-8 sm:grid-cols-3">
        {[
          {
            title: 'Create a crop listing',
            detail: 'Farmer accounts can publish crop, quantity, quality and expected-price details.',
            icon: Sprout,
            link: '/register?role=farmer',
            label: 'Create farmer account',
          },
          {
            title: 'Browse available crops',
            detail: 'Search farmer listings by crop, location, quantity and expected price.',
            icon: Boxes,
            link: '/crops',
            label: 'Browse crop listings',
          },
          {
            title: 'Stay in control',
            detail: 'Farmers can edit or archive their listings from a protected dashboard.',
            icon: Sprout,
            link: '/login',
            label: 'Sign in to manage listings',
          },
        ].map(({ title, detail, icon: Icon, link, label }) => (
          <article key={title} className="role-card">
            <span className="icon-bubble">
              <Icon size={20} />
            </span>
            <h2 className="mt-5 text-lg font-bold text-[#274331]">{title}</h2>
            <p className="mt-2 min-h-12 text-sm leading-6 text-[#718075]">{detail}</p>
            <Link className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#34784e]" to={link}>
              {label}
              <ArrowRight size={15} />
            </Link>
          </article>
        ))}
      </section>
      <section id="how-it-works" className="page-shell py-16 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow justify-center">A clearer path from harvest to market</p>
          <h2 className="section-title mt-4">You stay in control at every step.</h2>
          <p className="mt-4 leading-7 text-[#718075]">
            Browse crop listings shared by farmers and review the details provided for each harvest.
          </p>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {steps.map(({ number, title, detail, icon: Icon }) => (
            <article key={number} className="step-card">
              <span className="text-sm font-bold tracking-widest text-[#96a390]">{number}</span>
              <span className="icon-bubble mt-5">
                <Icon size={21} />
              </span>
              <h3 className="mt-5 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#718075]">{detail}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="bg-[#eaf0e3]">
        <div className="page-shell grid items-center gap-8 py-14 md:grid-cols-[1fr_auto] md:py-20">
          <div>
            <p className="eyebrow">Farmer crop marketplace</p>
            <h2 className="section-title mt-3 max-w-xl">Explore harvests shared by farmers.</h2>
            <p className="mt-4 max-w-2xl leading-7 text-[#617366]">
              Crop details and expected prices are provided by farmers. Review the information before making a
              decision.
            </p>
          </div>
          <Link className="button-primary" to="/crops">
            Browse crop listings
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      <section className="page-shell py-14">
        <div className="rounded-3xl bg-[#173f2d] px-7 py-10 text-white sm:px-12 sm:py-12">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <p className="text-sm font-semibold text-[#c1d8bd]">Start with one simple step</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                Give your harvest more options.
              </h2>
            </div>
            <Link className="button-light" to="/register?role=farmer">
              Create a farmer account
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
