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
  const [explored, setExplored] = useState(false);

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
    if (!visible || explored) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [visible, explored]);

  if (!visible) return null;

  return (
    <>
      {!explored && (
        <section className="new-year-greeting" role="dialog" aria-modal="true" aria-label="Wordsmith Happy New Year 2027 welcome">
          <div className="new-year-greeting__stars" aria-hidden="true">✦　✧　✺　✧　✦</div>
          <div className="new-year-greeting__frame">
            <div className="new-year-greeting__masthead">
              <span>✦ WORDSMITH · 2027 ✦</span>
              <span>A LITERARY HOME FOR READERS AND WRITERS</span>
            </div>
            <div className="new-year-greeting__content">
              <p className="new-year-greeting__kicker">A NEW CHAPTER BEGINS</p>
              <h1>Happy New Year <em>2027</em></h1>
              <p className="new-year-greeting__invitation">Readers, join Wordsmith to discover new voices, explore literature, share interpretations and take part in thoughtful conversations.</p>
              <p className="new-year-greeting__invitation">Writers, bring your poems, stories, plays, screenplays and ideas. Give your work a place to meet readers, find conversation and grow.</p>
              <p className="new-year-greeting__identity">We are bringing you a literature Digispace where writers meet readers, criticism, and opportunities.</p>
              <p className="new-year-greeting__mantra"><em>Ex nihilo, nihil fit.</em> It is my mantra: nothing comes from nothing. What we build begins with what we create.</p>
            </div>
            <div className="new-year-greeting__action">
              <button type="button" onClick={() => setExplored(true)}>Explore Wordsmith <span aria-hidden="true">↗</span></button>
            </div>
          </div>
          <div className="new-year-greeting__footer" aria-hidden="true">✧ &nbsp; ✦ &nbsp; ✺ &nbsp; ✦ &nbsp; ✧</div>
        </section>
      )}
      <aside className="new-year-banner" aria-label="A New Year invitation to join Wordsmith">
        <div className="new-year-banner__ornament" aria-hidden="true">✦</div>
        <div className="new-year-banner__copy">
          <p className="new-year-banner__eyebrow">WORDSMITH · 2027</p>
          <h2>A place for readers. A home for writers.</h2>
          <p>Readers, join us to discover new voices and share your thoughts. Writers, bring your poems, stories, plays, screenplays and ideas. Wordsmith brings writers and readers together through literature, criticism and opportunities. <em>Ex nihilo, nihil fit</em> is my mantra.</p>
        </div>
        <div className="new-year-banner__ornament" aria-hidden="true">✧</div>
      </aside>
    </>
  );
}
