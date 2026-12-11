import lomIcon from '../../assets/brand/lom-icon.png';
import lomLogoPrint from '../../assets/brand/lom-logo-print.png';
import lomLogoStacked from '../../assets/brand/lom-logo-stacked.png';
import lomLogoHorizontal from '../../assets/brand/lom-logo.png';

interface LomLogoProps {
  variant: 'sidebar' | 'stacked' | 'print' | 'icon';
  height?: number;
  alt?: string;
}

export function LomLogo({ variant, height, alt = 'LOM' }: LomLogoProps) {
  const src =
    variant === 'stacked'
      ? lomLogoStacked
      : variant === 'print'
        ? lomLogoPrint
        : variant === 'icon'
          ? lomIcon
          : lomLogoHorizontal;

  const defaultHeight =
    variant === 'stacked' ? 88 : variant === 'icon' ? 32 : variant === 'print' ? 28 : 26;

  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      style={{
        height: `${height ?? defaultHeight}px`,
        width: 'auto',
        display: 'block',
        objectFit: 'contain',
        userSelect: 'none',
        flexShrink: 0,
      }}
    />
  );
}
