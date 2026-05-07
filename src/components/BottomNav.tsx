import type { ViewName } from '../store/useStore';
import { IconHome, IconWorkshop, IconStats, IconSettings } from './Icons';

interface NavItem {
  key: ViewName;
  label: string;
  Icon: (p: { size?: number }) => JSX.Element;
}

const NAV: NavItem[] = [
  { key: 'today', label: "Accueil", Icon: IconHome },
  { key: 'browse', label: 'Atelier', Icon: IconWorkshop },
  { key: 'stats', label: 'Stats', Icon: IconStats },
  { key: 'settings', label: 'Réglages', Icon: IconSettings },
];

interface Props {
  active: ViewName;
  onSelect: (v: ViewName) => void;
}

/**
 * Barre de navigation ancrée en bas (mobile).
 * - Respect safe-area-inset-bottom pour les appareils à notch/indicator.
 * - Tap targets ≥ 56px de haut, label compact sous l'icône.
 * - Indicateur visuel : pilule colorée sous l'icône active.
 */
export function BottomNav({ active, onSelect }: Props) {
  return (
    <nav className="bottom-nav" aria-label="Navigation principale">
      {NAV.map((n) => {
        const isActive = active === n.key || (n.key === 'browse' && active === 'study');
        return (
          <button
            key={n.key}
            type="button"
            className={`bn-item${isActive ? ' active' : ''}`}
            onClick={() => onSelect(n.key)}
            aria-current={isActive ? 'page' : undefined}
            aria-label={n.label}
          >
            <span className="bn-icon" aria-hidden="true">
              <n.Icon size={22} />
            </span>
            <span className="bn-label">{n.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
