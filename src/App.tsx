import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Feather, Library, LogIn, PenLine, Search, Sparkles } from 'lucide-react';
import { hasSupabaseConfig, supabase } from './lib/supabase';

type Work = { work_id: string; title: string; category: string; author: string; summary: string; body: string; cover: string; published_at: string };
export default function App() {
  const [works, setWorks] = useState<Work[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [user, setUser] = useState<string | null>(null);
  const [selected, setSelected] = useState<Work | null>(null);
  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getUser().then(({ data }) => setUser(data.user?.email ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user.email ?? null));
    supabase.from('published_works').select('work_id,title,category,author,summary,body,cover,published_at').order('published_at', { ascending: false }).limit(24)
      .then(({ data, error }) => { if (error) setNotice('The reading catalogue could not be loaded.'); else setWorks((data ?? []) as Work[]); setLoading(false); });
    return () => listener.subscription.unsubscribe();
  }, []);
  const signIn = async () => {
    if (!supabase) return;
    setNotice('Signing in…');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setNotice(error ? error.message : 'Signed in.');
  };
  const register = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signUp({ email, password });
    setNotice(error ? error.message : 'Check your email to confirm your account.');
  };
  const filtered = works.filter(w => [w.title,w.author,w.category,w.summary].join(' ').toLowerCase().includes(query.toLowerCase()));
  return <div className="site-shell">
    <header className="topbar"><a className="brand" href="#"><span className="brand-mark"><Feather size={22}/></span><span>WORDSMITH<small>THE LITERARY HOUSE</small></span></a><nav><a href="#library">Library</a><a href="#mission">Our world</a><a href="#write">For writers</a></nav><div className="account">{user ? <><span className="signed-in">{user}</span><button className="quiet" onClick={() => supabase?.auth.signOut()}>Sign out</button></> : <a className="login" href="#account"><LogIn size={16}/> Sign in</a>}</div></header>
    <main>
      <section className="hero"><div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> A HOME FOR THE IMAGINATIVE</div><h1>Some stories<br/>deserve <em>room</em><br/>to breathe.</h1><p>Read deeply. Write boldly. Find the voices that make you see the world differently.</p><div className="hero-actions"><a className="primary" href="#library">Explore the library <ArrowRight size={17}/></a><a className="text-link" href="#write">Enter the writing room</a></div><div className="hero-note"><span className="note-line"/> Stories, poems, plays and ideas. All under one roof.</div></div><div className="hero-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="book-shape"><div className="book-spine"/><span>THE<br/>UNWRITTEN<br/><i>WORLDS</i></span><small>WORDSMITH EDITIONS · VOL. 01</small></div><div className="floating floating-top">A new chapter<br/>begins here.</div><div className="floating floating-bottom"><Feather size={16}/> Make something matter.</div></div></section>
      <section className="ticker"><span>READ</span><i>✳</i><span>IMAGINE</span><i>✳</i><span>CREATE</span><i>✳</i><span>SHARE</span><i>✳</i><span>READ</span></section>
      <section id="library" className="library section"><div className="section-head"><div><div className="eyebrow">THE READING ROOM</div><h2>Find your next <em>world.</em></h2></div><div className="searchbox"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search titles, writers, genres"/></div></div>
        {!hasSupabaseConfig && <div className="notice">The visual foundation is live in this repository. Add the Supabase project URL and publishable key in the deployment environment to connect the live catalogue.</div>}
        {loading ? <p className="muted">Opening the shelves…</p> : filtered.length ? <div className="work-grid">{filtered.map(w=><button className="work-card" key={w.work_id} onClick={()=>setSelected(w)}><div className="cover">{w.cover ? <img src={w.cover} alt=""/> : <div className="cover-placeholder"><BookOpen size={34}/><span>WORDSMITH</span></div>}<span className="category">{w.category}</span></div><div className="work-meta"><h3>{w.title}</h3><p>by {w.author}</p><small>{w.summary}</small></div></button>)}</div> : <div className="empty"><Library size={28}/><h3>The shelves are waiting.</h3><p>The first published works will appear here. A good library begins with one book.</p></div>}
      </section>
      <section id="mission" className="manifesto section"><div className="manifesto-symbol"><Feather size={34}/></div><div><div className="eyebrow">MORE THAN A READING PLATFORM</div><h2>Literature is not a quiet thing.</h2><p>Wordsmith is a home for writers and readers to meet. A place where a poem can hold its shape, a play can find its stage, and a story can travel beyond the page.</p></div></section>
      <section id="write" className="writer section"><div><div className="eyebrow">THE WRITING ROOM</div><h2>Your words.<br/><em>Your own architecture.</em></h2><p>A proper desk for manuscripts, chapters, scenes, dialogue, verse and revisions. Your work stays private until you choose to share it.</p><a className="primary" href="#account">Join the writing room <ArrowRight size={17}/></a></div><div className="editor-preview"><div className="editor-bar"><span/><span/><span/><small>UNTITLED MANUSCRIPT</small></div><div className="paper"><small>CHAPTER ONE</small><h3>The beginning</h3><div className="skeleton long"/><div className="skeleton"/><div className="skeleton medium"/><div className="gap"/><div className="skeleton long"/><div className="skeleton medium"/></div><div className="editor-caption"><PenLine size={16}/> Structured writing. Not another blank box.</div></div></section>
      <section id="account" className="account-section section"><div><div className="eyebrow">BECOME PART OF THE STORY</div><h2>Every great library<br/>starts with <em>a reader.</em></h2><p>Create an account to build your shelf, share ideas and begin writing.</p></div><div className="auth-card"><h3>{user ? 'You are signed in.' : 'Your place is here.'}</h3>{!user && <><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label><div className="auth-actions"><button className="primary" onClick={signIn}>Sign in <ArrowRight size={16}/></button><button className="quiet" onClick={register}>Create account</button></div></>}{notice && <p className="notice">{notice}</p>}<small>Secure authentication powered by Supabase.</small></div></section>
    </main><footer><a className="brand" href="#"><span className="brand-mark"><Feather size={19}/></span><span>WORDSMITH<small>THE LITERARY HOUSE</small></span></a><p>Stories worth staying for. Worlds worth imagining.</p><small>© {new Date().getFullYear()} Wordsmith. Made for the love of literature.</small></footer>
    {selected && <div className="modal-backdrop" onClick={()=>setSelected(null)}><article className="reader-modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setSelected(null)}>×</button><div className="eyebrow">{selected.category}</div><h2>{selected.title}</h2><p className="byline">by {selected.author}</p><div className="reader-body">{selected.body}</div></article></div>}
  </div>;
}
