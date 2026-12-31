import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Feather, Scale, Share2, Timer, Users } from 'lucide-react';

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
    const text = 'There is no established writing industry in Africa right now. What if we created one from scratch?\n\nWe can build it ourselves, brick by brick. Wordsmith is a literature Digispace where writers meet readers, criticism and opportunities. Join as a reader. Publish as a writer.\n\nEx nihilo, nihil fit.';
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
          <p className="launch-manifesto-line">There is no established writing industry in Africa right now. What if we created one from scratch?</p>
          <p className="launch-deck">We are bringing you a literature Digispace where writers meet readers, criticism, and opportunities.</p>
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
        <div><BookOpen size={17}/><span>JOIN AS A READER</span></div>
        <div><Users size={17}/><span>MEET OTHER READERS</span></div>
        <div><Feather size={17}/><span>PUBLISH AS A WRITER</span></div>
      </div>

      <div className="launch-editorial-grid">
        <article className="launch-manifesto" id="launch-manifesto">
          <div className="launch-section-index">01 / THE MANIFESTO</div>
          <h2>We can build it ourselves,<br/><em>brick by brick.</em></h2>
          <p>It doesn't matter where it begins or who starts it. We can build it ourselves, brick by brick.</p>
          <p>From words to phrases, sentences to paragraphs, and paragraphs to a complete prose work. From lines to verses, verses to stanzas, and stanzas to a complete poem.</p>
          <p>From loglines to dialogue, dialogue to scenes, and scenes to a complete screenplay. From ideas to dialogue, dialogue to scenes, and scenes to acts, until we have a complete play.</p>
          <p>Ask yourselves: where will you take your pieces? Are you waiting for an already established institution?</p>
          <p>It is 2027. Let's make Wordsmith a reality. Tell a friend to tell a friend.</p>
          <div className="launch-signature"><span>EX NIHILO, NIHIL FIT.</span><small>WORDSMITH · A LITERATURE DIGISPACE</small></div>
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
          <p className="launch-jury-note">Bring your argument. Challenge the argument, not the person. No ethnic attacks, personal targeting or invented evidence.</p>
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
        <blockquote>“We can build it ourselves, brick by brick.”</blockquote>
        <div><span>THE UNINVITED</span><span>01 JANUARY 2027</span></div>
      </div>
    </section>
  );
}
