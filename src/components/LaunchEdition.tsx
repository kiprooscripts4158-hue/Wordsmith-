import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, BookOpen, Feather, Scale, Share2, Timer, Users } from 'lucide-react';

type Props = {
  onRead: () => void;
  onWrite: () => void;
  onCommunity: () => void;
};

const LAUNCH_AT = new Date('2027-01-01T00:00:00+03:00').getTime();

function two(value: number) {
  return String(value).padStart(2, '0');
}

export default function LaunchEdition({ onRead, onWrite, onCommunity }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [shareStatus, setShareStatus] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const countdown = useMemo(() => {
    const total = Math.max(0, LAUNCH_AT - now);
    return {
      days: Math.floor(total / 86_400_000),
      hours: Math.floor((total % 86_400_000) / 3_600_000),
      minutes: Math.floor((total % 3_600_000) / 60_000),
      seconds: Math.floor((total % 60_000) / 1000),
    };
  }, [now]);

  const shareManifesto = async () => {
    const text = 'AFRICA DOES NOT NEED PERMISSION TO PUBLISH.\n\nIssue No. 1: The Uninvited. Wordsmith is a literary home for readers and writers. Read without an account. Bring your words. Join the conversation.\n\nEx nihilo, nihil fit.';
    const url = window.location.origin;
    try {
      const shareNavigator = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
      if (shareNavigator.share) {
        await shareNavigator.share({ title: 'WORDSMITH · Issue No. 1: The Uninvited', text, url });
        setShareStatus('The launch message is ready to share.');
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text + '\n' + url);
        setShareStatus('Launch message copied. Send it wherever readers gather.');
      } else {
        setShareStatus('Use your browser menu to share this page.');
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setShareStatus('Sharing is unavailable in this browser right now.');
    }
  };

  const open = now >= LAUNCH_AT;

  return (
    <section className="launch-edition" aria-labelledby="launch-title">
      <div className="launch-masthead">
        <span>WORDSMITH · THE LITERARY HOUSE</span>
        <span>INDEPENDENT LITERATURE · ISSUE 001</span>
      </div>

      <div className="launch-hero">
        <div className="launch-hero-copy">
          <p className="launch-kicker"><span className="launch-kicker-rule"/> THE 2027 OPENING EDITION</p>
          <p className="launch-issue-label">ISSUE NO. 01 <span>·</span> 01 JANUARY 2027</p>
          <h1 id="launch-title">THE<br/><em>UNINVITED.</em></h1>
          <p className="launch-manifesto-line">Africa does not need permission to publish.</p>
          <p className="launch-deck">A literary arena for ideas that deserve an argument, and a home for the writers who make them. Read freely. Think boldly. Bring your work.</p>
          <div className="launch-actions">
            <button type="button" className="launch-button launch-button-primary" onClick={onRead}><BookOpen size={16}/> Enter the reading room <ArrowRight size={16}/></button>
            <button type="button" className="launch-button launch-button-quiet" onClick={onWrite}><Feather size={16}/> Bring your words</button>
          </div>
          <div className="launch-open-note"><span className="launch-live-dot"/>{open ? 'THE DOORS ARE OPEN · 2027' : 'OPENING 01 JANUARY 2027 · EAST AFRICAN TIME'}</div>
        </div>

        <aside className="launch-countdown" aria-label={open ? 'Wordsmith is open' : 'Countdown to the Wordsmith launch'}>
          <div className="launch-countdown-top"><Timer size={15}/><span>{open ? 'NOW OPEN' : 'THE COUNTDOWN'}</span></div>
          {open ? (
            <div className="launch-countdown-open">The first page<br/><em>is yours.</em></div>
          ) : (
            <>
              <p className="launch-countdown-label">UNTIL THE FIRST PAGE TURNS</p>
              <div className="launch-clock">
                <div><strong>{two(countdown.days)}</strong><span>DAYS</span></div>
                <i>:</i>
                <div><strong>{two(countdown.hours)}</strong><span>HOURS</span></div>
                <i>:</i>
                <div><strong>{two(countdown.minutes)}</strong><span>MINUTES</span></div>
                <i>:</i>
                <div><strong>{two(countdown.seconds)}</strong><span>SECONDS</span></div>
              </div>
            </>
          )}
          <div className="launch-countdown-bottom">01 JAN 2027 <span>·</span> NAIROBI / EAT</div>
        </aside>
      </div>

      <div className="launch-promise" aria-label="What visitors can do on Wordsmith">
        <div><BookOpen size={17}/><span>READ WITHOUT AN ACCOUNT</span></div>
        <div><Users size={17}/><span>JOIN AS A READER</span></div>
        <div><Feather size={17}/><span>PUBLISH AS A WRITER</span></div>
      </div>

      <div className="launch-editorial-grid">
        <article className="launch-manifesto" id="launch-manifesto">
          <div className="launch-section-index">01 / THE MANIFESTO</div>
          <h2>We are not<br/><em>waiting to be invited.</em></h2>
          <p>For too long, the question has been who will read us, approve us, translate us, fund us or make room for us. Those doors matter. They are not the only doors.</p>
          <p>We can write for our neighbours, our languages, our cities, our villages, our arguments, our contradictions and the worlds we have not yet imagined. We can read one another seriously. We can disagree without reducing one another.</p>
          <p>Wordsmith exists to make more room for the work: a place to discover writing, publish ideas, meet readers and keep literature in motion.</p>
          <div className="launch-signature"><span>EX NIHILO, NIHIL FIT.</span><small>KIPROTICH ARON'S DIGISPACE · BUILT FOR THE LOVE OF LITERATURE</small></div>
          <button type="button" className="launch-text-action" onClick={() => void shareManifesto()}><Share2 size={15}/> Share the manifesto <ArrowRight size={15}/></button>
          <p className="launch-share-status" aria-live="polite">{shareStatus}</p>
        </article>

        <article className="launch-courtroom">
          <div className="launch-card-top"><span>02 / THE COURTROOM</span><span className="launch-case-number">CASE 001</span></div>
          <div className="launch-court-icon"><Scale size={22}/></div>
          <p className="launch-card-kicker">THE FIRST HEARING</p>
          <h2>Does African literature still write for Western approval?</h2>
          <div className="launch-arguments">
            <div><b>THE PROSECUTION</b><p>Publishing markets, prizes and distribution still influence which stories travel. The pressure to be legible to distant gatekeepers can shape what gets written and celebrated.</p></div>
            <div><b>THE DEFENCE</b><p>African literature is not one audience or one tradition. Its writers already speak to many readers, in many languages and forms. External recognition can be a route, not the measure.</p></div>
          </div>
          <p className="launch-jury-note">The jury is open. Challenge the argument, not the person. No ethnic attacks, personal targeting or invented evidence.</p>
          <button type="button" className="launch-card-action" onClick={onCommunity}>Bring your argument <ArrowRight size={16}/></button>
        </article>

        <article className="launch-challenge">
          <div className="launch-card-top"><span>03 / THE FIRST CHALLENGE</span><span className="launch-case-number">OPEN CALL</span></div>
          <p className="launch-card-kicker">WRITE YOUR WAY IN</p>
          <h2>The Uninvited</h2>
          <p>Write a poem, short story, flash fiction piece or dramatic scene about someone told they do not belong.</p>
          <p>It could be a person entering a room, a family, a country, a memory or a future. Show us who drew the boundary, what it protects, and what changes when someone crosses it.</p>
          <div className="launch-challenge-spec"><span>ANY LITERARY FORM</span><span>YOUR OWN ORIGINAL WORK</span><span>NO ENTRY FEE</span></div>
          <button type="button" className="launch-card-action" onClick={onWrite}>Start writing <ArrowRight size={16}/></button>
        </article>
      </div>

      <div className="launch-coming">
        <div><span className="launch-section-index">04 / THE NEXT HEARINGS</span><h2>The conversation<br/><em>doesn't end here.</em></h2></div>
        <div className="launch-coming-list">
          <div><b>Unpopular Opinion</b><span>A weekly question worth disagreeing over.</span></div>
          <div><b>First Line Wars</b><span>Opening lines face a public reading and vote.</span></div>
          <div><b>Pen Duels</b><span>Two consenting writers. One theme. Readers decide.</span></div>
          <div><b>The Rejected Shelf</b><span>Work that heard “no” and kept its voice.</span></div>
          <div><b>Masked Week</b><span>Anonymous entries, revealed only after a fair vote closes.</span></div>
        </div>
        <p className="launch-coming-note">These formats will open in stages, with clear consent, original-work checks and moderation before public voting begins.</p>
      </div>

      <div className="launch-quote-card" aria-label="Shareable Wordsmith launch quote">
        <span>WORDSMITH · ISSUE 001</span>
        <blockquote>“Africa does not need permission to publish.”</blockquote>
        <div><span>THE UNINVITED</span><span>01 JANUARY 2027</span></div>
      </div>
    </section>
  );
}
