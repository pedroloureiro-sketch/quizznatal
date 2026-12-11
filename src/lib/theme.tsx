import type { CSSProperties, ReactNode } from 'react';
import type { Theme } from '../../shared/types';

export function themeVars(t: Theme): CSSProperties {
  return {
    '--c-bg': t.bg,
    '--c-bg2': t.bg2,
    '--c-primary': t.primary,
    '--c-secondary': t.secondary,
    '--c-accent': t.accent,
    '--c-text': t.text,
    '--c-muted': t.muted,
    '--c-surface': t.surface,
    '--c-success': t.success,
    '--c-danger': t.danger,
    '--f-display': `'${t.fontDisplay}', system-ui, sans-serif`,
    '--f-body': `'${t.fontBody}', system-ui, sans-serif`,
    '--r-btn': `${t.buttonRadius}px`,
    '--r-card': `${t.cardRadius}px`,
    '--glow': String(t.glow),
    '--btn-text': t.buttonText,
    '--bg-angle': `${t.gradientAngle}deg`,
    '--bg-image': t.bgImage ? `url("${t.bgImage}")` : 'none',
    '--bg-overlay': String(t.bgOverlay),
  } as CSSProperties;
}

/** Aplica o design system de um projeto a uma subárvore */
export function ThemeScope({ theme, children, className = '', style }: { theme: Theme; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      className={`tr-bg ${theme.bgImage ? 'tr-bg-image' : ''} ${className}`}
      style={{ ...themeVars(theme), color: theme.text, fontFamily: `'${theme.fontBody}', system-ui`, ...style }}
      data-card={theme.cardStyle}
      data-btn={theme.buttonStyle}
      data-anim={theme.animations}
    >
      {children}
    </div>
  );
}

export const hexA = (hex: string, a: number) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
