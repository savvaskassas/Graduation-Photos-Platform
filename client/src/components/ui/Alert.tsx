import React from 'react';

type Tone = 'info' | 'success' | 'warning' | 'danger';

interface AlertProps {
  tone?: Tone;
  title?: string;
  children: React.ReactNode;
  onClose?: () => void;
  className?: string;
}

const tones: Record<Tone, string> = {
  info: 'bg-brand-50 border-brand-200 text-brand-800',
  success: 'bg-success-50 border-success-200 text-success-700',
  warning: 'bg-warning-50 border-warning-200 text-warning-700',
  danger: 'bg-danger-50 border-danger-200 text-danger-700',
};

export const Alert: React.FC<AlertProps> = ({
  tone = 'info',
  title,
  children,
  onClose,
  className = '',
}) => (
  <div
    className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${tones[tone]} ${className}`}
    role="alert"
  >
    <div className="flex-1">
      {title && <p className="font-semibold">{title}</p>}
      <div className={title ? 'mt-0.5' : ''}>{children}</div>
    </div>
    {onClose && (
      <button
        onClick={onClose}
        className="opacity-60 hover:opacity-100 transition-opacity"
        aria-label="Close"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    )}
  </div>
);
