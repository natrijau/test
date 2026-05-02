import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { db, getSettings, updateSettings, type Settings } from '../db/schema';

export function SettingsView() {
  const { theme, setTheme, bumpRefresh } = useStore();
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  if (!settings) return null;

  const applyPatch = async (patch: Partial<Settings>) => {
    const next = await updateSettings(patch);
    setSettings(next);
    if (next.reducedMotion) document.documentElement.dataset.motion = 'reduced';
    else delete document.documentElement.dataset.motion;
  };

  const setNewPerDay = (n: number) => applyPatch({ newPerDay: Math.max(0, Math.min(500, n | 0)) });
  const restartOnboarding = () => applyPatch({ onboardingComplete: false }).then(() => bumpRefresh());

  const wipeAll = async () => {
    const ok = confirm(
      "Effacer TOUTES les cartes, médias et l'historique de révisions ? Action irréversible."
    );
    if (!ok) return;
    await db.cards.clear();
    await db.media.clear();
    await db.reviews.clear();
    bumpRefresh();
    alert('Base effacée.');
  };

  return (
    <div className="settings">
      <h1 style={{ marginBottom: 20 }}>Réglages</h1>

      <div className="group">
        <h2>Apparence</h2>
        <div className="row">
          <div className="label-block">
            <span className="t">Thème</span>
            <span className="d">Bascule entre les ambiances claire et sombre.</span>
          </div>
          <div className="segmented" role="radiogroup" aria-label="Thème">
            <button
              className={theme === 'light' ? 'active' : ''}
              onClick={() => { setTheme('light'); applyPatch({ theme: 'light' }); }}
              role="radio"
              aria-checked={theme === 'light'}
            >
              Clair
            </button>
            <button
              className={theme === 'dark' ? 'active' : ''}
              onClick={() => { setTheme('dark'); applyPatch({ theme: 'dark' }); }}
              role="radio"
              aria-checked={theme === 'dark'}
            >
              Sombre
            </button>
          </div>
        </div>
        <div className="row">
          <div className="label-block">
            <span className="t">Animations réduites</span>
            <span className="d">Désactive le flip 3D de la carte et les transitions longues.</span>
          </div>
          <div className="segmented">
            <button
              className={!settings.reducedMotion ? 'active' : ''}
              onClick={() => applyPatch({ reducedMotion: false })}
            >
              Standard
            </button>
            <button
              className={settings.reducedMotion ? 'active' : ''}
              onClick={() => applyPatch({ reducedMotion: true })}
            >
              Réduites
            </button>
          </div>
        </div>
      </div>

      <div className="group">
        <h2>Apprentissage</h2>
        <div className="row">
          <div className="label-block">
            <span className="t">Nouvelles cartes par jour</span>
            <span className="d">Nombre maximum de cartes jamais révisées ajoutées à chaque session.</span>
          </div>
          <input
            type="number"
            min={0}
            max={500}
            value={settings.newPerDay}
            onChange={(e) => setNewPerDay(Number(e.target.value))}
            style={{ width: 90, textAlign: 'right' }}
          />
        </div>
      </div>

      <div className="group">
        <h2>Raccourcis clavier</h2>
        <p className="hint">Disponibles pendant une session d'étude.</p>
        <div className="shortcut-list">
          <span>Afficher la réponse</span>
          <span className="k">Espace</span>
          <span>Encore</span>
          <span className="k">1</span>
          <span>Difficile</span>
          <span className="k">2</span>
          <span>Bien</span>
          <span className="k">3</span>
          <span>Facile</span>
          <span className="k">4</span>
        </div>
      </div>

      <div className="group">
        <h2>Prise en main</h2>
        <p className="hint">Revois l'introduction en 3 étapes.</p>
        <div className="row">
          <div className="label-block">
            <span className="t">Rejouer l'onboarding</span>
            <span className="d">Le mini-tutoriel s'affichera au prochain chargement.</span>
          </div>
          <button onClick={restartOnboarding}>Relancer</button>
        </div>
      </div>

      <div className="group">
        <h2 style={{ color: 'var(--danger)' }}>Zone dangereuse</h2>
        <p className="hint">Actions irréversibles — pense à exporter d'abord depuis l'Atelier.</p>
        <div className="row">
          <div className="label-block">
            <span className="t">Effacer toute la base locale</span>
            <span className="d">Supprime cartes, médias et historique de révisions.</span>
          </div>
          <button className="danger" onClick={wipeAll}>Effacer tout</button>
        </div>
      </div>
    </div>
  );
}
