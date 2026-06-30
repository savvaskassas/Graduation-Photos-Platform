import React from 'react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className = '',
}) => (
  <div
    className={`text-center px-6 py-12 sm:py-16 animate-fade-in ${className}`}
  >
    {icon && (
      <div className="mx-auto h-14 w-14 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center mb-4">
        {icon}
      </div>
    )}
    <h3 className="text-lg font-semibold text-ink-900">{title}</h3>
    {description && (
      <p className="mt-2 text-sm text-ink-500 max-w-md mx-auto">{description}</p>
    )}
    {action && <div className="mt-6 flex justify-center gap-3">{action}</div>}
  </div>
);
