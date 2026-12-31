import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const DISMISS_KEY = 'wordsmith-new-year-2027-dismissed-v2';
const FIRST_DAY = '2026-12-31';
const LAST_DAY_EXCLUSIVE = '2027-12-21';

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function NewYearGreeting() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const refresh = () => {
      const today = localDateKey(new Date());
      const inGreetingWindow = today >= FIRST_DAY && today < LAST_DAY_EXCLUSIVE;
      let dismissed = false;
      try { dismissed = localStorage.getItem(DISMISS_KEY) === '1'; } catch { /* storage may be unavailable */ }
      setVisible(inGreetingWindow && !dismissed);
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
    <aside className="new-year-greeting" aria-label="A New Year message from Wordsmith">
      <span className="new-year-greeting__ornament new-year-greeting__ornament--left" aria-hidden="true">✦</span>
      <span className="new-year-greeting__ornament new-year-greeting__ornament--right" aria-hidden="true">✧</span>
      <div className="new-year-greeting__frame">
        <div className="new-year-greeting__masthead">
          <span>WORDSMITH · 2027</span>
          <span>A NOTE TO OUR READERS AND WRITERS</span>
        </div>
        <div className="new-year-greeting__content">
          <p className="new-year-greeting__kicker">A NEW CHAPTER BEGINS</p>
          <h2>Happy New Year <em>2027</em></h2>
          <p>To everyone who has read a page, shared a thought, published a line, offered encouragement, or simply taken a moment to explore Wordsmith: thank you. Your presence gives this growing literary house its meaning. A platform is only a place until people bring their stories, questions, imagination and generosity into it. You have helped make this more than a collection of pages.</p>
          <p>As we step into a new year, may you find the courage to begin the work you have been postponing, the discipline to keep shaping it, and the patience to finish what matters. May you meet words that stay with you, discover writers whose work changes the way you see something, and find readers who understand what you were trying to say. May our conversations be thoughtful, our criticism useful, our collaborations generous, and our differences handled with respect.</p>
          <p>To every writer: keep making room for the story only you can tell. To every reader: keep asking questions, sharing interpretations and giving good work the attention it deserves. To those still finding their place, there is room to learn, experiment and grow here. Wordsmith is still being built, and there is much to improve, but our purpose remains clear: to give literature a home, to make more room for African stories, and to help meaningful work travel from the page to the people who need to encounter it.</p>
          <p>Thank you for being part of the beginning. We look forward to building, reading and writing alongside you throughout 2027.</p>
          <p className="new-year-greeting__signoff">With gratitude, <strong>Wordsmith</strong></p>
        </div>
      </div>
      <button className="new-year-greeting__close" type="button" onClick={dismiss} aria-label="Dismiss New Year message" title="Dismiss message"><X size={18} /></button>
    </aside>
  );
}
