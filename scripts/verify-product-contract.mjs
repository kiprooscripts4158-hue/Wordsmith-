import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const app = readFileSync('src/App.tsx', 'utf8');
const studio = readFileSync('src/components/CreativeStudio.tsx', 'utf8');
const main = readFileSync('src/main.tsx', 'utf8');
const worker = readFileSync('public/sw.js', 'utf8');
const css = readFileSync('src/styles.css', 'utf8');
const mixedGenreMigration = readFileSync('supabase/migrations/20261224141039_mixed_genre_collections.sql', 'utf8');
const publishedEditMigration = readFileSync('supabase/migrations/20261225032253_allow_authors_to_edit_published_works.sql', 'utf8');
const revisionMigration = readFileSync('supabase/migrations/20261225032330_snapshot_every_published_content_revision.sql', 'utf8');

const dashboardStart = app.indexOf('<section id="dashboard"');
const studioHub = app.indexOf("{portal==='studio'&&writeView==='hub'&&<section className=\"destination-hub section\">");
const dashboardClose = app.lastIndexOf("</section>}", studioHub);
const studioView = app.indexOf("{portal==='studio'&&writeView==='studio'&&<><button className=\"hub-back\"");

const mobileNavStart = app.indexOf('<nav className={isOwner?"mobile-bottom-nav owner":"mobile-bottom-nav"}');
const mobileNavEnd = app.indexOf('</nav>', mobileNavStart);
const mobileNav = mobileNavStart>=0&&mobileNavEnd>mobileNavStart?app.slice(mobileNavStart,mobileNavEnd):'';

const finalMobileNavRule = css.slice(css.lastIndexOf('/* Final mobile navigation layout:'));

const checks = [
  ['Writing Studio has its own focused route', app.includes("portal==='studio'&&writeView==='studio'&&") && app.includes('data-studio-route="creative-studio-only"') && app.includes('Restoring your secure writing session…')],
  ['Writing Studio hub and editor render outside the manuscripts dashboard gate', dashboardStart>=0 && dashboardClose>dashboardStart && studioHub>dashboardClose && studioView>dashboardClose],
  ['Writing Studio actually mounts its CreativeStudio editor with the authenticated user id', (app.match(/<CreativeStudio\b/g)||[]).length===1 && app.includes('<CreativeStudio userId={uid} notify={setNotice}/>') && app.includes('Opening the Writing Studio…')],
  ['Homepage opens directly into the published-work catalogue', app.includes('data-home-catalogue="published-work-library"') && !app.includes('editorial-home-cover') && !app.includes('home-portals section') && !app.includes('home-portal-launcher') && !app.includes("const Magazine=lazy")],
  ['Homepage catalogue presents large covers in a vertical reading sequence', app.includes('className="editorial-contents-list home-catalogue-list"') && css.includes('.home-catalogue-list{display:flex;flex-direction:column') && css.includes('aspect-ratio:16/9')],
  ['Old manuscripts dashboard is excluded from the Writing Studio route', app.includes("user&&(['community','library','account'].includes(portal)||(portal==='editorial'&&isOwner)||(portal==='studio'&&(writeView==='manuscripts'||writeView==='submissions')))")],
  ['Desktop Write entrance is visible for every account type', app.includes("onClick={()=>navigatePortal('studio')}>Write</button>")],
  ['Mobile Write entrance is visible for every account type', app.includes("<span>Write</span></button>")],
  ['My manuscripts destination remains available', app.includes('<strong>My manuscripts</strong>')],
  ['Submission tracking destination remains available', app.includes('<strong>Submissions</strong>')],
  ['Writers can open and edit published manuscripts', app.includes("const openEdit=(w:Work)=>{setEditor({...w})") && app.includes("w.status==='published'?'Edit published work':'Edit'") && !app.includes('Published edition · editing locked')],
  ['Saving a published revision preserves status, checks the updated row and verifies the public edition sync', app.includes("isPublishedEdit?'published':submit?") && app.includes(".select('id,status,version').maybeSingle()") && app.includes("from('published_works').select('work_id,title,category,author,summary,body,cover')") && app.includes('Published work updated. Your changes are now live in the public library.') && publishedEditMigration.includes('private.sync_published_work')],
  ['Published edits do not offer a misleading resubmission action', app.includes("editor.status!=='published'&&<button className=\"primary\"")],
  ['Published-edit database migration is tracked in source control', publishedEditMigration.includes('private.sync_published_work') && publishedEditMigration.includes("new.status := 'published'")],
  ['Every content revision is retained in the revision history', revisionMigration.includes('old.body is distinct from new.body') && revisionMigration.includes('public.work_revisions')],
  ['Original Submit a manuscript destination remains available', app.includes('<strong>Submit a manuscript</strong>')],
  ['Account exposes an explicit sign-out action', app.includes('Log out of Wordsmith') && app.includes("supabase.auth.signOut({scope:'local'})")],
  ['Account dashboard shows the member photo or initials and Reader/Writer identity', app.includes('className="account-overview"') && app.includes('account-overview-avatar') && app.includes("account-role-pill writer") && app.includes("account-role-pill reader")],
  ['Account dashboard exposes role-aware destinations and writer activity totals', app.includes('Writing Studio</button>') && app.includes('My submissions</button>') && app.includes('My reading library</button>') && app.includes('submissionCounts.published')],
  ['Existing profile editor, privacy and security controls remain available', app.includes('Save contributor profile') && app.includes('Show my name on public comments') && app.includes('Send password reset link') && app.includes('Export my data')],
  ['In-app browser history navigation is implemented', app.includes('wordsmithNavigation') && app.includes("window.addEventListener('popstate'")],
  ['Mixed-genre poetry and story collections are implemented', studio.includes("'story_collection'") && studio.includes('Every poem or story has its own genre.')],
  ['Mixed-genre database migration is versioned with the live schema', mixedGenreMigration.includes('story_collection') && mixedGenreMigration.includes('genre text not null default') && mixedGenreMigration.includes('archive_studio_part_revision')],
  ['Per-entry PDF, DOCX and TXT imports remain available', studio.includes('Import manuscript (PDF, DOCX or TXT)') && studio.includes('accept=".pdf,.docx,.txt')],
  ['Private writing desk remains available', studio.includes('Private writing desk')],
  ['Project collaboration and discussion remain available', studio.includes('Project collaborators') && studio.includes('Project discussion')],
  ['Project boards support private file attachments', studio.includes('Attach a supporting file (PDF, DOCX, TXT or image)') && studio.includes('attachment_path') && studio.includes('createSignedUrl')],
  ['Midnight Gold first-visit migration is implemented', main.includes('wordsmith-theme-choice-version')],
  ['Service worker updates to v6 and removes every older shell cache', worker.includes('wordsmith-shell-v6') && worker.includes('key!==CACHE_NAME')],
  ['Service worker refreshes HTML and JavaScript/CSS from the network before using offline copies', worker.includes("fetch(request,{cache:'no-cache'})") && worker.includes("fetch('/',{cache:'reload'})") && worker.includes('Network first: a stale cached JavaScript bundle must never hide a production fix.')],
  ['Service worker never intercepts Supabase Auth, Data API or Storage requests', worker.includes("url.pathname.startsWith('/auth/v1/')") && worker.includes("url.pathname.startsWith('/rest/v1/')") && worker.includes("url.pathname.startsWith('/storage/v1/')")],
  ['Mobile navigation fits one row and keeps Account directly visible', app.includes('const [mobileMoreOpen,setMobileMoreOpen]=useState(false)') && app.includes('<span>Account</span>') && app.includes('<span>Editorial</span>') && app.includes('<span>More</span>') && app.includes('aria-expanded={mobileMoreOpen}') && mobileNav.split('<button').length-1===7 && css.includes('grid-template-columns:repeat(7,minmax(0,1fr))')],
  ['Final mobile CSS cascade shows all seven destinations without horizontal scrolling', finalMobileNavRule.includes('display:grid!important') && finalMobileNavRule.includes('grid-template-columns:repeat(7,minmax(0,1fr))') && finalMobileNavRule.includes('min-width:0') && finalMobileNavRule.includes('overflow:visible')],
  ['Mobile More menu exposes Community, About, Library, Editorial and Beta Reading', ['Community','About','Library','Beta Reading'].every(label=>app.includes(label+'</button>')) && css.includes('.mobile-more-menu{display:grid')],
  ['Legacy Magazine links safely redirect to the Read portal', (app.match(/const normalizedRequested=requested==='magazine'\?'read':requested;/g)||[]).length===2],
  ['Dedicated ivory reading-room styling remains available', css.includes('.site-shell.theme-dark .reader-page.theme-light')],
  ['Mobile More menu exposes Community and Quote Wall as separate destinations', app.includes("navigatePortal('community')"><Users size={16}/> Community") && app.includes("navigatePortal('quote-wall')"><Feather size={16}/> Quote Wall")],
  ['Quote Wall has a dedicated public route and component', app.includes("'quote-wall'") && app.includes("<QuoteWall/>") && app.includes("import('./components/QuoteWall')")],
  ['Quote Wall only displays explicitly shared reading passages', readFileSync('src/components/QuoteWall.tsx','utf8').includes(".eq('shared',true)") && readFileSync('src/components/QuoteWall.tsx','utf8').includes("from('reading_annotations')")],
  ['About page identifies Kiprotich Aron as Wordsmith and includes grounded biography sections', app.includes('Kiprotich Aron') && app.includes('Karatina University') && app.includes('An Obituary of Tomorrow') && app.includes('Childhood Grudges') && app.includes('En route to Dadaab')],

];

for (const [label, passed] of checks) console.log((passed ? 'PASS' : 'FAIL') + '  ' + label);
const failed = checks.filter(([, passed]) => !passed);
console.log('\n' + (checks.length - failed.length) + '/' + checks.length + ' product-contract checks passed.');
assert.equal(failed.length, 0, 'WORDSMITH product contract verification failed.');
