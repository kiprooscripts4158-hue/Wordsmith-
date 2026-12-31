import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const DISMISS_KEY = 'wordsmith-new-year-2027-dismissed';

export default function NewYearGreeting() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const refresh = () => {
      const now = new Date();
      const isNewYear = now.getFullYear() === 2027 && now.getMonth() === 0 && now.getDate() === 1;
      let dismissed = false;
      try { dismissed = localStorage.getItem(DISMISS_KEY) === '1'; } catch { /* storage may be unavailable */ }
      setVisible(isNewYear && !dismissed);
    };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* dismissal still works for this session */ }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside className="new-year-greeting" aria-label="Wordsmith New Year greeting">
      <span className="new-year-greeting__spark new-year-greeting__spark--one" aria-hidden="true">✦</span>
      <span className="new-year-greeting__spark new-year-greeting__spark--two" aria-hidden="true">✧</span>
      <span className="new-year-greeting__spark new-year-greeting__spark--three" aria-hidden="true">✦</span>
      <div className="new-year-greeting__content">
        <span className="new-year-greeting__eyebrow">A NEW CHAPTER · WORDSMITH</span>
        <h2>Happy New Year <em>2027</em></h2>
        <p>Thank you for being part of Wordsmith. May this year bring bold stories, generous conversations and new beginnings.</p>
      </div>
      <button className="new-year-greeting__close" type="button" onClick={dismiss} aria-label="Dismiss New Year greeting" title="Dismiss greeting"><X size={18} /></button>
    </aside>
  );
}
