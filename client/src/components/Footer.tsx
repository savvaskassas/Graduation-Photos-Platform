import React from 'react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto border-t border-ink-200 bg-white">
      <div className="container-page py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-lg bg-gradient-to-br from-brand-600 to-brand-800 text-white flex items-center justify-center shadow-soft">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 7a2 2 0 012-2h2l1.5-2h5L16 5h2a2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V7z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold text-ink-900">Graduation Photos</p>
                <p className="text-[11px] font-medium text-ink-500 tracking-wide uppercase">
                  Professional Platform
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm text-ink-500 max-w-md">
              Επαγγελματική πλατφόρμα διανομής φωτογραφιών αποφοίτησης με
              τεχνολογία αναγνώρισης προσώπου, ασφαλή αποθήκευση και άμεση
              παράδοση πρωτοτύπων.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
              Πλατφόρμα
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/photographers" className="text-ink-700 hover:text-brand-700">
                  Αναζήτηση Φωτογράφων
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-ink-700 hover:text-brand-700">
                  Σύνδεση
                </Link>
              </li>
              <li>
                <Link to="/register" className="text-ink-700 hover:text-brand-700">
                  Εγγραφή
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
              Εταιρεία
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><span className="text-ink-700">Υποστήριξη</span></li>
              <li><span className="text-ink-700">Όροι χρήσης</span></li>
              <li><span className="text-ink-700">Απόρρητο</span></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 pt-6 border-t border-ink-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-ink-500">
            © {year} Graduation Photos. Με επιφύλαξη παντός δικαιώματος.
          </p>
          <div className="flex items-center gap-2 text-[11px] text-ink-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-success-500" />
              Όλα τα συστήματα λειτουργούν
            </span>
            <span className="text-ink-300">•</span>
            <span>SOC 2 ready · GDPR compliant</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
