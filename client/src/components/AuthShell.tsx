import React from 'react';
import { Link } from 'react-router-dom';

export const AuthShell: React.FC<{
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div className="min-h-screen flex bg-ink-50">
    {/* Left: form */}
    <div className="flex-1 flex flex-col px-6 sm:px-10 lg:px-16 py-10">
      <Link to="/photographers" className="flex items-center gap-2.5 w-fit">
        <span className="h-9 w-9 rounded-lg bg-gradient-to-br from-brand-600 to-brand-800 text-white flex items-center justify-center shadow-soft">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 7a2 2 0 012-2h2l1.5-2h5L16 5h2a2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V7z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-[15px] font-semibold text-ink-900">Graduation Photos</span>
          <span className="text-[11px] font-medium text-ink-500 tracking-wide uppercase">
            Professional Platform
          </span>
        </span>
      </Link>

      <div className="flex-1 flex items-center">
        <div className="w-full max-w-md mx-auto">
          <div className="mb-8">
            <h1 className="text-2xl sm:text-3xl font-bold text-ink-900 tracking-tight">
              {title}
            </h1>
            {subtitle && <p className="mt-2 text-sm text-ink-500">{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>

      <p className="text-xs text-ink-500">
        © {new Date().getFullYear()} Graduation Photos · SOC 2 ready · GDPR compliant
      </p>
    </div>

    {/* Right: showcase */}
    <div className="hidden lg:flex flex-1 relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-ink-900 text-white p-16">
      <div className="absolute inset-0 opacity-30" style={{
        backgroundImage:
          'radial-gradient(circle at 20% 10%, rgba(255,255,255,0.15), transparent 40%), radial-gradient(circle at 80% 80%, rgba(99,127,251,0.35), transparent 45%)',
      }} />
      <div className="relative z-10 flex flex-col justify-between h-full w-full max-w-lg">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 ring-1 ring-white/20 text-xs font-medium uppercase tracking-wider">
            <span className="h-1.5 w-1.5 rounded-full bg-success-400" />
            Enterprise-grade platform
          </span>
          <h2 className="mt-8 text-3xl xl:text-4xl font-bold leading-tight tracking-tight">
            Παράδοση φωτογραφιών αποφοίτησης με τεχνολογία αναγνώρισης προσώπου.
          </h2>
          <p className="mt-4 text-brand-100/90 text-[15px] leading-relaxed">
            Ασφαλής αποθήκευση, αυτόματη αντιστοίχιση, άμεση διανομή πρωτοτύπων σε
            απόφοιτους — σε μία πλατφόρμα σχεδιασμένη για επαγγελματίες φωτογράφους.
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-6 pt-10 border-t border-white/10">
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-brand-200">Μέση ακρίβεια</dt>
            <dd className="mt-1 text-2xl font-bold">98.7%</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-brand-200">Παραδόσεις</dt>
            <dd className="mt-1 text-2xl font-bold">250k+</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-brand-200">Uptime</dt>
            <dd className="mt-1 text-2xl font-bold">99.95%</dd>
          </div>
        </dl>
      </div>
    </div>
  </div>
);
