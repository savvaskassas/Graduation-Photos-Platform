import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: keyof JSX.IntrinsicElements;
  interactive?: boolean;
  padded?: boolean;
}

export const Card: React.FC<CardProps> = ({
  as: Tag = 'div',
  interactive = false,
  padded = false,
  className = '',
  children,
  ...rest
}) => {
  const Component = Tag as any;
  return (
    <Component
      className={[
        'bg-white rounded-xl2 border border-ink-200/70 shadow-soft',
        interactive ? 'transition-all duration-150 hover:shadow-card hover:border-ink-200' : '',
        padded ? 'p-6' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </Component>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`px-6 py-4 border-b border-ink-100 flex items-center justify-between ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export const CardBody: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div className={`p-6 ${className}`} {...rest}>
    {children}
  </div>
);

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`px-6 py-4 border-t border-ink-100 bg-ink-50/60 rounded-b-xl2 ${className}`}
    {...rest}
  >
    {children}
  </div>
);
