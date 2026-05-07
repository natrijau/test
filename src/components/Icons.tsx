/**
 * Set d'icônes inline SVG, style Lucide (stroke 1.75, coins ronds).
 * Tous les icônes héritent de la couleur via currentColor.
 */

type P = { size?: number; className?: string };

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
});

export const IconHome = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M3 10.5 12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 20Z" />
    <path d="M9 21v-6h6v6" />
  </svg>
);

export const IconLibrary = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <rect x="3" y="4" width="6" height="16" rx="1.5" />
    <rect x="11" y="4" width="6" height="16" rx="1.5" />
    <path d="M19 6.5 21 12l-2 5.5" />
  </svg>
);

export const IconWorkshop = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="m15 5 4 4-10 10-4 1 1-4Z" />
    <path d="m12 8 4 4" />
  </svg>
);

export const IconStats = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M3 21h18" />
    <rect x="5" y="11" width="3" height="8" rx="0.5" />
    <rect x="10.5" y="7" width="3" height="12" rx="0.5" />
    <rect x="16" y="14" width="3" height="5" rx="0.5" />
  </svg>
);

export const IconSettings = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="2.5" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.04 1.56V21a2 2 0 1 1-4 0v-.08a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06A2 2 0 1 1 4.13 16.9l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.04H3a2 2 0 1 1 0-4h.08A1.7 1.7 0 0 0 4.64 8.8a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1.04-1.56V3a2 2 0 1 1 4 0v.08a1.7 1.7 0 0 0 1.04 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.56 1.04H21a2 2 0 1 1 0 4h-.08a1.7 1.7 0 0 0-1.52 1.04Z" />
  </svg>
);

export const IconPlay = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none" />
  </svg>
);

export const IconRefresh = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M21 12a9 9 0 1 1-3-6.7" />
    <path d="M21 4v5h-5" />
  </svg>
);

export const IconSun = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
  </svg>
);

export const IconMoon = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
  </svg>
);

export const IconFlame = ({ size = 14, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M12 2s4 4 4 8a4 4 0 1 1-8 0c0-1.5 1-3 1-3s-2 .5-2 3a6 6 0 0 0 6 6 6 6 0 0 0 6-6c0-5-7-8-7-8Z" fill="currentColor" stroke="none" opacity="0.9" />
  </svg>
);

export const IconSparkle = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8" />
  </svg>
);

export const IconCheck = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="m4.5 12.5 5 5 10-11" />
  </svg>
);

export const IconClose = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const IconArrowRight = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M5 12h14M13 5l7 7-7 7" />
  </svg>
);

export const IconPlus = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconEdit = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

export const IconSkip = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M5 4v16l10-8Z" />
    <path d="M19 4v16" />
  </svg>
);

export const IconDownload = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M12 3v13M7 11l5 5 5-5" />
    <path d="M5 20h14" />
  </svg>
);

export const IconUpload = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M12 21V8M7 13l5-5 5 5" />
    <path d="M5 4h14" />
  </svg>
);

export const IconDeck = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <rect x="3" y="6" width="14" height="14" rx="2.5" />
    <path d="M7 3h12a2 2 0 0 1 2 2v12" />
    <path d="M6.5 11.5h7M6.5 14.5h7" />
  </svg>
);

export const IconTrash = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M6 6v14h12V6" />
  </svg>
);

export const IconSearch = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export const IconMenu = ({ size = 18, className }: P) => (
  <svg {...base(size, className)}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);
