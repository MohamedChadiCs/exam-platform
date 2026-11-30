import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LangSwitch from '../components/LangSwitch';

export default function AuthLayout({ title, subtitle, children, footer }) {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-surface flex flex-col justify-between p-4 sm:p-6 lg:p-8 selection:bg-gblue-tint selection:text-gblue">
      {/* Top Header */}
      <header className="flex items-center justify-between mx-auto w-full max-w-5xl">
        <Link to="/login" className="flex items-center gap-3 group transition-transform duration-200 hover:scale-105">
          <img src="/logo-emblem.png" alt="UniEval Logo" className="h-10 w-10 object-contain" />
          <span className="font-sans text-xl font-bold tracking-tight text-ink flex items-center gap-1">
            <span className="text-gblue">Uni</span>
            <span className="text-gred">E</span>
            <span className="text-gyellow">v</span>
            <span className="text-ggreen">al</span>
          </span>
        </Link>
        <LangSwitch />
      </header>

      {/* Main Google-Style Card */}
      <main className="my-auto py-8">
        <div className="mx-auto w-full max-w-md">
          <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-google hover:shadow-google-hover transition-all duration-300">
            {/* Google Signature 4-Color Accent Strip */}
            <div className="google-quad-bar" />

            <div className="p-8 sm:p-10">
              {/* Header inside card */}
              <div className="text-center mb-6">
                <img src="/logo.png" alt="UniEval" className="mx-auto h-24 object-contain mb-4" />
                <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
                {subtitle && <p className="mt-2 text-sm text-ink-soft leading-relaxed">{subtitle}</p>}
              </div>

              {/* Form Content */}
              <div className="space-y-4">{children}</div>
            </div>
          </div>

          {footer && (
            <div className="mt-6 text-center text-sm text-ink-soft">
              {footer}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-ink-faint py-3">
        © {new Date().getFullYear()} UniEval — {t('app.tagline')}
      </footer>
    </div>
  );
}
