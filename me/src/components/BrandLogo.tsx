import poomukhamLogo from '../assets/images/poomukham-logo-transparent.png';

export const POOMUKHAM_LOGO_SRC = poomukhamLogo;

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  surface?: 'light' | 'dark';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-12 w-auto sm:h-14',
  md: 'h-12 w-auto sm:h-14',
  lg: 'h-20 w-auto',
  hero: 'h-auto w-full max-h-[420px]',
};

/**
 * Renders the exact supplied Poomukham Charitable Trust logo
 * preserving its original appearance, colors, and 2092x768 aspect ratio.
 */
export function BrandLogo({
  size = 'md',
  surface = 'light',
  className = '',
}: BrandLogoProps) {
  return (
    <img
      src={POOMUKHAM_LOGO_SRC}
      alt="Poomukham Charitable Trust — പൂമുഖം സാംസ്കാരിക നിലയം കൊച്ചനൂർ"
      width={2092}
      height={768}
      referrerPolicy="no-referrer"
      className={`block shrink-0 object-contain ${SIZE_CLASSES[size]} ${
        surface === 'dark' ? 'rounded-sm bg-white p-1.5 shadow-sm' : ''
      } ${className}`}
    />
  );
}
