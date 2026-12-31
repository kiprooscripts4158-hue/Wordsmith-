import { useEffect, useState } from 'react';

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
      setVisible(today >= FIRST_DAY && today < LAST_DAY_EXCLUSIVE);
    };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <section className="new-year-greeting" role="dialog" aria-modal="true" aria-label="Wordsmith Happy New Year 2027 message">
      <div className="new-year-greeting__stars" aria-hidden="true">✦　✧　✺　✧　✦</div>
      <div className="new-year-greeting__frame">
        <div className="new-year-greeting__masthead">
          <span>✦ WORDSMITH · 2027 ✦</span>
          <span>A NOTE TO OUR READERS AND WRITERS</span>
        </div>
        <div className="new-year-greeting__content">
          <p className="new-year-greeting__kicker">A NEW CHAPTER BEGINS</p>
          <h1>Happy New Year <em>2027</em></h1>
          <p className="new-year-greeting__intro">To everyone who has read a page, shared a thought, published a line, offered encouragement, or simply taken a moment to explore Wordsmith: thank you. Your presence gives this growing literary house its meaning. A platform is only a place until people bring their stories, questions, imagination and generosity into it. You have helped make this more than a collection of pages. Thank you for being part of the beginning. We look forward to building, reading and writing alongside you throughout 2027.</p>
          <p className="new-year-greeting__readers">May you meet words that stay with you, discover writers whose work changes the way you see something, and find readers who understand what you were trying to say. May our conversations be thoughtful, our criticism useful, our collaborations generous, and our differences handled with respect. To every reader: keep asking questions, sharing interpretations and giving good work the attention it deserves.</p>
          <p className="new-year-greeting__writers">As we step into a new year, may you find the courage to begin the work you have been postponing, the discipline to keep shaping it, and the patience to finish what matters. To every writer: keep making room for the story only you can tell. To those still finding their place, there is room to learn, experiment and grow here. Wordsmith is still being built, and there is much to improve, but our purpose remains clear: to give literature a home, to make more room for African stories, and to help meaningful work travel from the page to the people who need to encounter it.</p>
          <p className="new-year-greeting__signoff">With gratitude, <strong>Wordsmith</strong></p>
        </div>
      </div>
      <div className="new-year-greeting__footer" aria-hidden="true">✧ &nbsp; ✦ &nbsp; ✺ &nbsp; ✦ &nbsp; ✧</div>
    </section>
  );
}
