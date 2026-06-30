import React from 'react';

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  soft?: boolean;
  dot?: boolean;
}

const tones: Record<Tone, { soft: string; solid: string; dot: string }> = {
  neutral: {
    soft: 'bg-ink-100 text-ink-700',
    solid: 'bg-ink-800 text-white',
    dot: 'bg-ink-400',
  },
  brand: {
    soft: 'bg-brand-50 text-brand-700',
    solid: 'bg-brand-600 text-white',
    dot: 'bg-brand-500',
  },
  success: {
    soft: 'bg-success-50 text-success-700',
    solid: 'bg-success-600 text-white',
    dot: 'bg-success-500',
  },
  warning: {
    soft: 'bg-warning-50 text-warning-700',
    solid: 'bg-warning-600 text-white',
    dot: 'bg-warning-500',
  },
  danger: {
    soft: 'bg-danger-50 text-danger-700',
    solid: 'bg-danger-600 text-white',
    dot: 'bg-danger-500',
  },
  info: {
    soft: 'bg-brand-50 text-brand-700',
    solid: 'bg-brand-600 text-white',
    dot: 'bg-brand-500',
  },
};

export const Badge: React.FC<BadgeProps> = ({
  tone = 'neutral',
  soft = true,
  dot = false,
  className = '',
  children,
  ...rest
}) => {
  const t = tones[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${
        soft ? t.soft : t.solid
      } ${className}`}
      {...rest}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />}
      {children}
    </span>
  );
};
