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
    <circle cx="12" cy="12" r="6.8" fill="#F59E0B" stroke="#111111" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="5" fill="#FDE047" />
    <path
      d="M12 8.2V15.8M9.5 10.6H13.6C14.4 10.6 14.9 11.1 14.9 11.8C14.9 12.5 14.4 13 13.6 13H10.4"
      stroke="#92400E"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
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
