import { useState } from 'react';
import { IconArrowRight, IconCheck, IconClose, IconSparkle } from './Icons';
import { FlowerSticker, PeaceSticker, SunSticker, VinylSticker } from './Decorations';

interface Props {
  onClose: () => void;
}

interface Step {
  eyebrow: string;
  title: string;
  body: React.ReactNode;
  art: React.ReactNode;
}

const EbbinghausCurve = () => (
  <svg width="220" height="120" viewBox="0 0 220 120" aria-hidden="true">
    <defs>
      <linearGradient id="ob-curve" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#E84A8E" />
        <stop offset="50%" stopColor="#8B5CF6" />
        <stop offset="100%" stopColor="#3FE0C8" />
      </linearGradient>
    </defs>
    <line x1="20" y1="100" x2="210" y2="100" stroke="#E8B594" strokeWidth="1" />
    <line x1="20" y1="20" x2="20" y2="100" stroke="#E8B594" strokeWidth="1" />
    <path d="M 20 25 Q 60 90 110 95 T 210 98" stroke="#E8B594" strokeWidth="1.5" fill="none" strokeDasharray="3 3" />
    <path d="M 20 25 Q 50 55 75 45 Q 85 42 90 45 Q 130 80 140 50 Q 150 48 155 50 Q 200 85 210 55" stroke="url(#ob-curve)" strokeWidth="3" fill="none" strokeLinecap="round" />
    <circle cx="75" cy="45" r="3.5" fill="#E84A8E" />
    <circle cx="140" cy="50" r="3.5" fill="#8B5CF6" />
    <circle cx="210" cy="55" r="3.5" fill="#3FE0C8" />
    <text x="20" y="115" fontSize="9" fill="#8B7DA8" fontFamily="Nunito, sans-serif">temps</text>
    <text x="5" y="25" fontSize="9" fill="#8B7DA8" fontFamily="Nunito, sans-serif" transform="rotate(-90 5 25)">mémoire</text>
  </svg>
);

const CardStack = () => (
  <svg width="180" height="120" viewBox="0 0 180 120" aria-hidden="true">
    <rect x="30" y="20" width="120" height="70" rx="14" fill="#E8DEFC" stroke="#8B5CF6" strokeWidth="1.5" opacity="0.6" transform="rotate(-6 90 55)" />
    <rect x="30" y="20" width="120" height="70" rx="14" fill="#D8F8F1" stroke="#3FE0C8" strokeWidth="1.5" transform="rotate(-2 90 55)" />
    <rect x="30" y="20" width="120" height="70" rx="14" fill="#FFFFFF" stroke="#E84A8E" strokeWidth="2" />
    <text x="90" y="50" fontSize="13" fill="#2D1B4E" fontFamily="DM Serif Display, serif" textAnchor="middle">Recto</text>
    <line x1="55" y1="60" x2="125" y2="60" stroke="#F8D2B8" strokeDasharray="2 2" />
    <text x="90" y="78" fontSize="10" fill="#8B7DA8" fontFamily="Nunito, sans-serif" textAnchor="middle">clique pour révéler</text>
  </svg>
);

const RatingPreview = () => (
  <svg width="220" height="120" viewBox="0 0 220 120" aria-hidden="true">
    <g fontFamily="Nunito, sans-serif" fontSize="10" fontWeight="700">
      <rect x="10" y="40" width="48" height="44" rx="10" fill="#FCE0EC" />
      <text x="34" y="58" textAnchor="middle" fill="#B8266A">Encore</text>
      <text x="34" y="73" textAnchor="middle" fill="#B8266A" fontWeight="500">&lt; 1 min</text>

      <rect x="62" y="40" width="48" height="44" rx="10" fill="#FFEBC9" />
      <text x="86" y="58" textAnchor="middle" fill="#8E5A0A">Difficile</text>
      <text x="86" y="73" textAnchor="middle" fill="#8E5A0A" fontWeight="500">3 j</text>

      <rect x="114" y="40" width="48" height="44" rx="10" fill="#D8F8F1" />
      <text x="138" y="58" textAnchor="middle" fill="#1F8472">Bien</text>
      <text x="138" y="73" textAnchor="middle" fill="#1F8472" fontWeight="500">9 j</text>

      <rect x="166" y="40" width="44" height="44" rx="10" fill="#E8DEFC" />
      <text x="188" y="58" textAnchor="middle" fill="#5A2EBC">Facile</text>
      <text x="188" y="73" textAnchor="middle" fill="#5A2EBC" fontWeight="500">21 j</text>
    </g>
  </svg>
);

export function Onboarding({ onClose }: Props) {
  const [step, setStep] = useState(0);

  const steps: Step[] = [
    {
      eyebrow: 'Bienvenue',
      title: 'La banquise de ta mémoire',
      body: (
        <>
          <p>
            <b>Bankiz</b> t'aide à retenir ce qui compte, en t'interrogeant pile quand tu es sur le
            point de l'oublier. C'est la <b>courbe d'oubli d'Ebbinghaus</b> :
          </p>
          <p style={{ color: 'var(--muted)', fontSize: 13 }}>
            Sans révision, la mémoire fond comme la glace (en pointillés). Chaque révision réussie
            la re-congèle un peu plus longtemps (trait plein).
          </p>
        </>
      ),
      art: <EbbinghausCurve />,
    },
    {
      eyebrow: 'Comment ça marche',
      title: 'Une carte, deux faces',
      body: (
        <>
          <p>
            Tu crées des cartes <b>recto / verso</b> dans l'<b>Atelier</b>. Pendant une session, tu
            vois d'abord le <b>recto</b> (la question). Tu essaies de te souvenir, puis tu révèles
            la réponse pour vérifier.
          </p>
          <p style={{ color: 'var(--muted)', fontSize: 13 }}>
            L'effort de rappel est ce qui ancre la mémoire — pas la relecture passive.
          </p>
        </>
      ),
      art: <CardStack />,
    },
    {
      eyebrow: 'Ton rôle',
      title: 'Évalue honnêtement',
      body: (
        <>
          <p>
            Après chaque carte, choisis <b>Encore</b>, <b>Difficile</b>, <b>Bien</b> ou{' '}
            <b>Facile</b>. Bankiz ajuste la prochaine échéance : plus c'est facile, plus l'intervalle
            s'allonge. Tu peux voir l'intervalle directement sur chaque bouton.
          </p>
          <p style={{ color: 'var(--muted)', fontSize: 13 }}>
            Raccourcis clavier : <span className="kbd-inline">1</span>{' '}
            <span className="kbd-inline">2</span>{' '}
            <span className="kbd-inline">3</span>{' '}
            <span className="kbd-inline">4</span>
          </p>
        </>
      ),
      art: <RatingPreview />,
    },
  ];

  const current = steps[step];
  const isLast = step === steps.length - 1;

  return (
    <div className="onboarding-scrim" role="dialog" aria-modal="true" aria-label="Prise en main de Bankiz">
      <div className="onboarding">
        <div className="hero-art">
          <SunSticker className="float-sticker fs-1" size={56} />
          <FlowerSticker className="float-sticker fs-2" size={44} />
          <PeaceSticker className="float-sticker fs-3" size={40} />
          <VinylSticker className="float-sticker fs-4" size={36} />
          {current.art}
        </div>
        <div className="content">
          <div className="eyebrow">
            <IconSparkle size={12} /> {current.eyebrow}
          </div>
          <h1>{current.title}</h1>
          {current.body}
        </div>
        <div className="footer">
          <div className="dots" aria-hidden="true">
            {steps.map((_, i) => (
              <span key={i} className={`dot ${i === step ? 'active' : ''}`} />
            ))}
          </div>
          <div className="spacer" />
          <button className="ghost" onClick={onClose} aria-label="Passer">
            <IconClose size={14} /> Passer
          </button>
          {isLast ? (
            <button className="primary" onClick={onClose}>
              <IconCheck size={16} /> C'est parti
            </button>
          ) : (
            <button className="primary" onClick={() => setStep(step + 1)}>
              Suivant <IconArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
