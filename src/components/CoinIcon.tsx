import React from 'react';

interface CoinIconProps {
  className?: string;
}

export const CoinIcon: React.FC<CoinIconProps> = ({ className = 'inline-block h-4 w-4 align-middle -translate-y-[1px]' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="10" fill="#FFD60A" stroke="#111111" strokeWidth="2.4" />
    <circle cx="12" cy="12" r="6.8" fill="#F59E0B" stroke="#111111" strokeWidth="1.4" />
    <circle cx="12" cy="12" r="5.4" fill="#FDE047" />
    <path
      d="M8.3 8.9A5.2 5.2 0 0 1 11.4 6.9"
      stroke="#FFFBEB"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <rect x="10.6" y="7.5" width="2.8" height="9" rx="1.4" fill="#92400E" />
  </svg>
);

export const CoinText: React.FC<{ text: string; iconClassName?: string }> = ({
  text,
  iconClassName = 'mx-0.5 inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]',
}) => {
  const parts = text.split('🪙');
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, idx) => (
        <React.Fragment key={idx}>
          {part}
          {idx < parts.length - 1 && <CoinIcon className={iconClassName} />}
        </React.Fragment>
      ))}
    </>
  );
};
