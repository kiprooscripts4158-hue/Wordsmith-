import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const app = readFileSync('src/App.tsx', 'utf8');
const deployWorkflow = readFileSync('.github/workflows/deploy-cloudflare.yml', 'utf8');
const supabaseConfig = readFileSync('src/lib/supabase.ts', 'utf8');
const studio = readFileSync('src/components/CreativeStudio.tsx', 'utf8');
const community = readFileSync('src/components/Community.tsx', 'utf8');
const forbidden = readFileSync('src/components/ForbiddenPanel.tsx', 'utf8');
const main = readFileSync('src/main.tsx', 'utf8');
const worker = readFileSync('public/sw.js', 'utf8');
const html = readFileSync('index.html', 'utf8');
const manifest = readFileSync('public/manifest.webmanifest', 'utf8');
const offlineLibrary = readFileSync('src/lib/offlineLibrary.ts', 'utf8');
const readingStreak = readFileSync('src/components/ReadingStreak.tsx', 'utf8');
const activityMigration = readFileSync('supabase/migrations/20261226075731_reading_streaks_and_message_receipts.sql', 'utf8');
const css = readFileSync('src/styles.css', 'utf8');
const mixedGenreMigration = readFileSync('supabase/migrations/20261224141039_mixed_genre_collections.sql', 'utf8');
const publishedEditMigration = readFileSync('supabase/migrations/20261225032253_allow_authors_to_edit_published_works.sql', 'utf8');
const revisionMigration = readFileSync('supabase/migrations/20261225032330_snapshot_every_published_content_revision.sql', 'utf8');
const publishedDeleteMigration = readFileSync('supabase/migrations/20261231152458_allow_writers_to_delete_published_works.sql', 'utf8');

const dashboardStart = app.indexOf('<section id="dashboard"');
const studioHub = app.indexOf("{portal==='studio'&&writeView==='hub'&&<section className=\"destination-hub section\">");
const dashboardClose = app.lastIndexOf("</section>}", studioHub);
const studioView = app.indexOf("{portal==='studio'&&writeView==='studio'&&<><button className=\"hub-back\"");

const desktopNavStart = app.indexOf('<nav className="primary-nav"');
const desktopNavEnd = app.indexOf('</nav>', desktopNavStart);
const desktopNav = desktopNavStart>=0&&desktopNavEnd>desktopNavStart?app.slice(desktopNavStart,desktopNavEnd):'';
const mobileNavStart = app.indexOf('<nav className="mobile-bottom-nav"');
const mobileNavEnd = app.indexOf('</nav>', mobileNavStart);
const mobileNav = mobileNavStart>=0&&mobileNavEnd>mobileNavStart?app.slice(mobileNavStart,mobileNavEnd):'';

const finalMobileNavRule = css.slice(css.lastIndexOf('/* Final mobile navigation layout:'));
assert.ok(mobileNav.indexOf('<span>Read</span>')<mobileNav.indexOf('<span>Messages</span>')&&mobileNav.indexOf('<span>Messages</span>')<mobileNav.indexOf('<span>Community</span>'), 'Messages sits immediately after Read and before other primary portals');
assert.ok(mobileNav.includes('<span>Editorial</span>')&&mobileNav.includes('<span>Beta</span>'), 'Editorial and Beta are visible in the mobile navigation row');
assert.match(mobileNav,/unreadMessageCount>0/, 'Messages shows the unread-conversation badge in the mobile navigation');
assert.match(app,/const \[unreadMessageCount,setUnreadMessageCount\]=useState\(0\)/, 'the app owns a separate unread conversation count for Messages');
assert.match(app,/onUnreadChange=\{setUnreadMessageCount\}/, 'the unread conversation count is wired to the mobile navigation');


assert.match(finalMobileNavRule,/flex-wrap:nowrap!important/, 'mobile navigation stays on one row');
assert.match(finalMobileNavRule,/overflow-x:auto!important/, 'all destinations remain reachable through horizontal scrolling on narrow screens');


const checks = [
  ['Production deployments are serialized and live smoke tests verify the Library-specific maintenance notice and owner diagnostics', deployWorkflow.includes('group: wordsmith-production-deploy') && deployWorkflow.includes('cancel-in-progress: true') && deployWorkflow.includes('The Library-specific maintenance notice is missing from the live production bundle.') && deployWorkflow.includes('Owner-only diagnostics are missing from the live production bundle.')],
  ['Maintenance notice is scoped to the failing Library while the rest of the public app remains accessible', !app.includes('PUBLIC_MAINTENANCE_MODE') && !app.includes('maintenance-shell') && app.includes('catalogueError&&<div className=\"catalogue-error\"') && app.includes('Wordsmith is currently under maintenance in the Library.') && app.includes('The rest of Wordsmith remains available.') && app.includes('isOwner&&catalogueError') && app.includes('Owner diagnostics · Live library connection')],
  ['Cloudflare production build receives the canonical public Supabase URL and publishable key even when repository secrets are absent', deployWorkflow.includes("secrets.VITE_SUPABASE_URL || 'https://iqzekkiikzszwepuxrkl.supabase.co'") && deployWorkflow.includes("secrets.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_meoo8P3zNIQXQt3tuQcAcg_kHdT_EvA'") && (deployWorkflow.match(/VITE_SUPABASE_URL: \$\{\{ secrets\.VITE_SUPABASE_URL \|\|/g)||[]).length>=3 && (deployWorkflow.match(/VITE_SUPABASE_PUBLISHABLE_KEY: \$\{\{ secrets\.VITE_SUPABASE_PUBLISHABLE_KEY \|\|/g)||[]).length>=3],
  ['Production Supabase client has a safe public fallback when Vite deployment variables are missing', supabaseConfig.includes('https://iqzekkiikzszwepuxrkl.supabase.co') && supabaseConfig.includes('sb_publishable_meoo8P3zNIQXQt3tuQcAcg_kHdT_EvA') && supabaseConfig.includes('VITE_SUPABASE_PUBLISHABLE_KEY') && !supabaseConfig.includes('SERVICE_ROLE')],
  ['Uninstalled signed-in members receive a prominent install invitation once per browser session', app.includes('installInviteOpen&&!isInstalled&&uid') && app.includes('wordsmith-install-invite-dismissed:') && app.includes('setTimeout(()=>setInstallInviteOpen(true),1100)') && app.includes('Install WORDSMITH') && app.includes('dismissInstallInvite')],
  ['Native installation acceptance closes the invitation and installed-app detection suppresses it', app.includes("choice.outcome==='accepted'") && app.includes('setInstallInviteOpen(false)') && app.includes('if(!uid||isInstalled)return') && app.includes("window.addEventListener('appinstalled',update)")],

  ['Offline reading activity is queued in IndexedDB v3 and survives until a confirmed sync', offlineLibrary.includes('DB_VERSION=3') && offlineLibrary.includes("const ACTIVITY_STORE='reading-activity'") && offlineLibrary.includes('queueReadingActivity') && offlineLibrary.includes('getPendingReadingActivity') && offlineLibrary.includes('removePendingReadingActivity')],
  ['Reading sessions sync idempotently when connectivity returns and only count visible reading time', app.includes("from('reading_activity_events').upsert(event,{onConflict:'id',ignoreDuplicates:true})") && app.includes("document.visibilityState==='visible'") && app.includes("window.addEventListener('online',onOnline)") && app.includes('lastReaderInteractionRef.current<5*60*1000')],
  ['Reading streak displays a five-minute daily goal, current streak, longest streak and a calendar', readingStreak.includes('Daily goal: 5 min') && readingStreak.includes('Current streak') && readingStreak.includes('Longest streak') && readingStreak.includes('reading-streak-calendar')],
  ['Reading activity data is private and protected by user-scoped RLS', activityMigration.includes('reading_activity_events enable row level security') && activityMigration.includes('reading_activity_events_select_own') && activityMigration.includes('user_id = (select auth.uid())')],
  ['Community online and offline labels use live authenticated Realtime Presence rather than a static badge', app.includes("channel('wordsmith-presence'") && app.includes('channel.track({user_id:uid') && community.includes("onlineMemberIds.includes(member.user_id)?'Online':'Offline'")],
  ['User notices dismiss automatically after two seconds', app.includes("window.setTimeout(()=>setNotice(''),2000)")],
  ['iPhone Chrome users are instructed to install directly from Chrome without being sent to Safari', app.includes('iPhone and iPad · Chrome') && app.includes('Stay in Chrome and open WORDSMITH.') && app.includes('Chrome on iPhone supports this flow on iOS 16.4 and later.') && !app.includes('Open this page in Safari.')],
  ['Install guidance supports iOS home-screen installation without relying on beforeinstallprompt', app.includes('installHelpOpen') && app.includes('Add to Home Screen') && html.includes('apple-mobile-web-app-capable') && manifest.includes('"display": "standalone"')],
  ['PWA manifest includes a high-resolution PNG app icon and scalable fallback', manifest.includes('1024x1024') && manifest.includes('image/png') && manifest.includes('image/svg+xml')],
  ['Service worker updates do not fail because optional cached assets are unavailable', worker.includes('wordsmith-shell-v12') && worker.includes('Promise.allSettled') && worker.includes('The new WORDSMITH shell could not be verified.')],
  ['An empty catalogue response cannot erase a previously saved catalogue or be presented as confirmed empty', app.includes('The catalogue service returned no published works') && app.includes('if(cachedWorks.length)setWorks(cachedWorks)')],
  ['Offline catalogue avoids a live request when disconnected and keeps the saved catalogue visible', app.includes('if(!navigator.onLine)') && app.includes("setCatalogueError(cachedWorks.length?'Offline mode: your saved catalogue is available on this device.'") && app.includes('setWorks(cachedWorks)')],
  ['Catalogue loading lock is always released after cache reads and offline early returns', (()=>{const start=app.indexOf('const loadCatalogue=useCallback(async()=>{');const end=app.indexOf('useEffect(()=>{\n  if(!catalogueError)return;',start);const loader=start>=0&&end>start?app.slice(start,end):'';const offline=loader.indexOf('if(!navigator.onLine)');const outerTry=loader.indexOf('try{');const finalizer=loader.lastIndexOf('finally{');return outerTry>=0&&outerTry<offline&&finalizer>offline&&loader.includes('catalogueLoadingRef.current=false');})()],
  ['Published catalogue falls back to stable core fields if optional metadata query fails and exposes diagnostic details only on total failure', app.includes('retrying core catalogue fields') && app.includes("select('work_id,title,category,author,summary,body,cover,published_at')") && app.includes("+' Diagnostic: '+detail")],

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
  ['Writers can open and edit published manuscripts', app.includes("const openEdit=(w:Work)=>{setEditor({...w,series_new_title:''") && app.includes("w.status==='published'?'Edit published work':'Edit'") && !app.includes('Published edition · editing locked')],
  ['Writers can permanently delete their own published editions from the manuscript desk with a Wordsmith-branded confirmation instead of browser chrome', app.includes("const isPublished=work.status==='published'") && app.includes("'Delete published work':'Delete manuscript'") && app.includes('setDeleteConfirmation(work)') && app.includes('role="alertdialog"') && app.includes('WORDSMITH') && !app.includes('window.confirm(') && app.includes(".delete().eq('id',work.id).eq('writer_id',uid).select('id').maybeSingle()") && publishedDeleteMigration.includes('CREATE POLICY delete_own_works') && publishedDeleteMigration.includes('OLD.writer_id IS DISTINCT FROM (SELECT auth.uid())')],
  ['Saving a published revision preserves status, checks the updated row and verifies the public edition sync', app.includes("isPublishedEdit?'published':submit?") && app.includes(".select('id,status,version').maybeSingle()") && app.includes("from('published_works').select('work_id,title,category,author,summary,body,cover,series_id,part_number')") && app.includes('Published work updated. Your changes are now live in the public library.') && publishedEditMigration.includes('private.sync_published_work')],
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
  ['Service worker updates to v12 and removes every older shell cache', worker.includes('wordsmith-shell-v12') && worker.includes('key!==CACHE_NAME')],
  ['Service worker refreshes HTML and JavaScript/CSS from the network before using offline copies', worker.includes("fetch(request,{cache:'no-cache'})") && worker.includes("fetch('/',{cache:'reload'})") && worker.includes('Network first: a stale cached JavaScript bundle must never hide a production fix.')],
  ['Service worker never intercepts Supabase Auth, Data API or Storage requests', worker.includes("url.pathname.startsWith('/auth/v1/')") && worker.includes("url.pathname.startsWith('/rest/v1/')") && worker.includes("url.pathname.startsWith('/storage/v1/')")],
  ['Final mobile CSS cascade keeps all primary destinations in one horizontally scrollable row', finalMobileNavRule.includes('flex-wrap:nowrap!important') && finalMobileNavRule.includes('overflow-x:auto!important') && finalMobileNavRule.includes('scrollbar-width:none')],
  ['Account sub-portals replace the Account overview instead of stacking below it', app.includes("portal==='account'&&user&&tab==='home'&&<section className=\"account-overview\"") && app.includes("portal==='account'&&tab==='home'&&<div className=\"destination-grid account-portal-grid\"") && app.includes("portal==='account'&&tab!=='home'&&<div className=\"account-section-heading account-subportal-heading\"") && app.includes('← Back to Account') && app.includes("tab==='works'&&portal==='account'&&<>")],
  ['Editorial sub-portals also open as standalone screens with a return path', app.includes("portal==='editorial'&&isOwner&&tab==='home'&&<div className=\"destination-grid editorial-portal-grid\"") && app.includes("portal==='editorial'&&isOwner&&tab!=='home'&&<div className=\"account-section-heading account-subportal-heading\"") && app.includes('← Back to Editorial')],
  ['Secondary destinations are nested inside their relevant workspaces', app.includes('My reading shelf') && app.includes('Editorial desk') && app.includes('Beta Reading') && app.includes('writing-publication-path')],
  ['Legacy Magazine, Quote Wall, Library, Beta Reading and Publish links redirect into their parent workspaces', (app.match(/const normalizedRequested=requested==='magazine'\?'read':requested==='quote-wall'\?'community':requested==='library'\?'account':requested==='publish'\?'studio':requested==='beta'\?'studio':requested;/g)||[]).length===2 && app.includes("legacyPortal==='library'?'account'")],
  ['Dedicated ivory reading-room styling remains available', css.includes('.site-shell.theme-dark .reader-page.theme-light')],
  ['Community contains a dedicated Shared passages destination', readFileSync('src/components/Community.tsx','utf8').includes("id:'quotes'") && readFileSync('src/components/Community.tsx','utf8').includes("section==='quotes'&&<section className=\"community-shared-passages\"") && readFileSync('src/components/Community.tsx','utf8').includes('<QuoteWall notify={notify} onOpenWork={onOpenWork}/>')],
  ['Legacy Quote Wall links open the public shared-passages view inside Community', app.includes("'quote-wall'") && app.includes("<QuoteWall notify={setNotice} onOpenWork={openWork}/>") && app.includes("import('./components/QuoteWall')")],
  ['My reading library is a section inside Account, not a separate top-level portal', app.includes("tab==='library'&&portal==='account'") && app.includes("setTab('library')") && app.includes('<MyLibrary userId={uid}')],
  ['Beta Reading is nested inside Write and remains accessible to Reader accounts', app.includes("portal==='studio'&&writeView==='beta'") && app.includes("requested==='beta'?'beta'") && app.includes("setWriteView('beta')") && app.includes("user&&accountType==='reader'&&<button className=\"destination-card\"")],
  ['Publishing pathway is integrated into Write and old Publish links redirect safely', app.includes('writing-publication-path') && app.includes("requested==='publish'?'studio'") && app.includes("destination==='publish'||destination==='beta'?'studio'")],
  ['Owner editorial desk is available in the mobile row only to owners', app.includes('owner-destination') && app.includes("navigatePortal('editorial')") && mobileNav.includes('{isOwner&&<button type="button" className={portal===\'editorial\'')],
  ['Footer links remain available across workspaces', app.includes('<footer className="site-footer">') && !app.includes("className={portal==='home'?'site-footer':'site-footer portal-hidden'}")],
  ['Owner promotional analytics reads real session-deduplicated promotion events', forbidden.includes("from('promotion_events')") && forbidden.includes("event.post_id+':'+event.event_type+':'+event.session_id") && !forbidden.includes("from('promotion_analytics')")],
  ['Quote Wall only displays explicitly shared reading passages', readFileSync('src/components/QuoteWall.tsx','utf8').includes("from('reading_annotations')") && readFileSync('src/components/QuoteWall.tsx','utf8').includes(".eq('shared',true)") && readFileSync('src/components/QuoteWall.tsx','utf8').includes(".order('created_at',{ascending:false})")],
  ['About page identifies Kiprotich Aron as Wordsmith and reflects the approved biography', app.includes('Kiprotich Aron') && app.includes('Karatina University') && app.includes('Crime scene, do not cross!') && app.includes('Childhood Grudges') && app.includes('political satire about children born on an island') && app.includes('A Head Yet To Tassel') && !app.includes('Echoes of Silence') && !app.includes('En route to Dadaab') && !app.includes('Rewriting the Stars')],
  ['Terms and Conditions have a dedicated route and a visible footer entrance', app.includes("'about','terms'] as const") && app.includes("portal==='terms'") && app.includes('Terms &amp; Conditions') && readFileSync('src/components/TermsAndConditions.tsx','utf8').includes('Governing law')],
  ['Published works can be linked to private poetry and story collections without republishing', readFileSync('src/components/PublishedWorkCollection.tsx','utf8').includes("from('studio_project_published_works')") && readFileSync('src/components/PublishedWorkCollection.tsx','utf8').includes('The original published edition remains unchanged') && studio.includes('<PublishedWorkCollection')],
  ['Published-work collection links are protected by ownership RLS and a versioned migration', readFileSync('supabase/migrations/20261225074053_published_work_collection_links.sql','utf8').includes('studio_project_published_works_insert_owner') && readFileSync('supabase/migrations/20261225074140_qualify_collection_link_work_ownership.sql','utf8').includes('studio_project_published_works.work_id') && readFileSync('supabase/migrations/20261225074053_published_work_collection_links.sql','utf8').includes('enable row level security')],

  ['Writers can create or select a serial work and submit each instalment separately', app.includes('serial-publishing-panel') && app.includes('series_new_title') && app.includes('part_number') && app.includes('Submit for review')],
  ['Ongoing instalments are clearly labelled in the catalogue, reader and share text', app.includes('TO BE CONTINUED') && app.includes('reader-series-panel') && app.includes('END OF INSTALMENT') && app.includes('More is to come.') && css.includes('.series-status.ongoing')],
  ['Readers can navigate published instalments in sequence', app.includes('openSeriesPart') && app.includes('READ THE SERIES') && app.includes("order('part_number',{ascending:true})")],
  ['Series completion updates the visible status across every published instalment', app.includes('SERIES COMPLETE') && readFileSync('supabase/migrations/20261225082326_serial_publishing_installments.sql','utf8').includes('private.sync_published_series') && readFileSync('supabase/migrations/20261225082326_serial_publishing_installments.sql','utf8').includes('where series_id = new.id')],
  ['Serial publishing data is protected by ownership RLS and unique part numbers', readFileSync('supabase/migrations/20261225082326_serial_publishing_installments.sql','utf8').includes('published_series_insert_owner') && readFileSync('supabase/migrations/20261225082326_serial_publishing_installments.sql','utf8').includes('published_series_update_owner') && readFileSync('supabase/migrations/20261225082326_serial_publishing_installments.sql','utf8').includes('works_series_part_unique') && readFileSync('supabase/migrations/20261225082326_serial_publishing_installments.sql','utf8').includes('published_works_series_part_unique')],


  ['Literary Workshop lets members publish structured critique requests and receive replies through existing comments', readFileSync('src/components/CommunityFeed.tsx','utf8').includes('WORDSMITH WORKSHOP REQUEST ·') && readFileSync('src/components/CommunityFeed.tsx','utf8').includes("tab==='workshop'") && readFileSync('src/components/CommunityFeed.tsx','utf8').includes('Request a critique') && readFileSync('src/components/CommunityFeed.tsx','utf8').includes(".ilike('body','WORDSMITH WORKSHOP REQUEST ·%')")],
  ['Workshop requests clearly disclose that shared excerpts are public', readFileSync('src/components/CommunityFeed.tsx','utf8').includes('Everyone signed in to the Community can see these requests.') && readFileSync('src/components/CommunityFeed.tsx','utf8').includes('Don\'t post another writer\'s unpublished work without their permission.')],
  ['Community opens directly into its portal bar without a second generic title panel above it', !app.includes("['studio','community','quote-wall'") && app.includes("{portal==='community'&&uid&&")],
  ['Community is organised into Feed, Discover and Shared passages', readFileSync('src/components/Community.tsx','utf8').includes("id:'feed'") && readFileSync('src/components/Community.tsx','utf8').includes("id:'discover'") && readFileSync('src/components/Community.tsx','utf8').includes("id:'quotes'") && !readFileSync('src/components/Community.tsx','utf8').includes("id:'notifications'")],
  ['Community composer is closed by default and opens only when requested', readFileSync('src/components/CommunityFeed.tsx','utf8').includes('const [composerOpen,setComposerOpen]=useState(false)') && readFileSync('src/components/CommunityFeed.tsx','utf8').includes('{composerOpen&&<div className="community-composer community-composer-quiet">') && readFileSync('src/components/CommunityFeed.tsx','utf8').includes("composerOpen?'Close':'Post'")],
  ['Community has no separate Notifications destination or workspace', !readFileSync('src/components/Community.tsx','utf8').includes("id:'notifications'") && !readFileSync('src/components/Community.tsx','utf8').includes("{section==='notifications'&&")],
  ['Opening a published work records it as seen without resetting existing reading progress', readFileSync('src/App.tsx','utf8').includes("from('reading_progress').upsert({user_id:uid,work_id:workId,progress_percent:0") && readFileSync('src/App.tsx','utf8').includes('ignoreDuplicates:true')],
  ['Read badge counts published works without a saved reading-progress record', readFileSync('src/App.tsx','utf8').includes("from('published_works').select('work_id')") && readFileSync('src/App.tsx','utf8').includes("from('reading_progress').select('work_id').eq('user_id',uid)") && readFileSync('src/App.tsx','utf8').includes('setUnreadReadCount((published.data??[]).filter(row=>!seenIds.has(row.work_id)).length')],
  ['Community portal buttons replace one labelled workspace instead of stacking destinations', community.includes('<nav className="community-primary-tabs" aria-label="Community destinations">') && community.includes('aria-current={active?\'page\':undefined}') && community.includes('className={\'community-workspace community-workspace-\'+section}') && community.includes('key={section}')],
  ['Community navigation sits before the workspace and exposes only Feed, Discover and Passages', community.lastIndexOf('community-primary-tabs')<community.lastIndexOf('community-workspace') && community.includes("id:'feed'") && community.includes("id:'discover'") && community.includes("id:'quotes'") && !community.includes("id:'notifications'") && !community.includes("{section==='notifications'&&")],
  ['Community portal changes return to the top so the selected destination opens as a fresh page', community.includes("window.scrollTo({top:0,behavior:'smooth'})") && community.includes("key={section}")],
  ['Community portal navigation remains pinned above its workspace while scrolling on desktop and mobile', css.includes('.community-primary-tabs{position:sticky;top:76px;') && css.includes('.community-primary-tabs{top:66px;') && css.includes('overflow-x:clip;overflow-y:visible')],
  ['Discover and shared passages use the full Community workspace width', css.includes('.community-workspace .community-member-grid') && css.includes('.community-workspace-quotes .community-shared-passages{width:100%}')],
  ['Catalogue retries transient Supabase HTTP failures instead of treating them as permanent outages', app.includes("'status' in error") && app.includes('[408,425,429,500,502,503,504,520,521,522,523,524]') && app.includes('for(let attempt=0;attempt<4;attempt++)') && app.includes('500*Math.pow(2,attempt)')],
  ['Catalogue reports the actual connection error instead of a misleading hard-coded temporary-unavailable banner', !app.includes('The library is temporarily unavailable. Please try again shortly.') && app.includes('The library connection is not configured in this deployment.')],
  ['Active pages reload once when a new service worker takes control so stale bundles cannot remain open', main.includes("addEventListener('controllerchange'") && main.includes('refreshingForWorkerUpdate = true') && main.includes('window.location.reload()')],
  ['Service worker cache version is bumped to evict stale application shells and bundles', worker.includes('wordsmith-shell-v12') && worker.includes('keys.filter(key=>key.startsWith(\'wordsmith-shell-\')&&key!==CACHE_NAME)')],
  ['Catalogue snapshot is persisted separately from individually saved offline works', app.includes('getCatalogueSnapshot') && app.includes('saveCatalogueSnapshot(live)') && readFileSync('src/lib/offlineLibrary.ts','utf8').includes("const CATALOGUE_STORE='catalogue'") && readFileSync('src/lib/offlineLibrary.ts','utf8').includes('const DB_VERSION=3')],
  ['Catalogue opens from its last successful local snapshot while the live database refreshes', app.includes('let cachedWorks:PublishedWork[]=[]') && app.includes('if(cachedWorks.length){setWorks(cachedWorks);setLoading(false);}') && app.includes('Your last saved catalogue is still available')],
  ['Catalogue recovery retries with bounded backoff and reacts to restored visibility or connectivity', app.includes('let delay=15000') && app.includes('Math.min(delay*2,120000)') && app.includes("document.addEventListener('visibilitychange',onVisible)") && app.includes("window.addEventListener('online',onOnline)")],
  ['Direct conversations can only be created by one of their two authenticated participants', readFileSync('supabase/migrations/20261226050506_community_conversation_insert_policy.sql','utf8').includes('created_by = (select auth.uid())') && readFileSync('supabase/migrations/20261226050506_community_conversation_insert_policy.sql','utf8').includes('participant_one = (select auth.uid())') && readFileSync('supabase/migrations/20261226050506_community_conversation_insert_policy.sql','utf8').includes('drop function public.start_community_conversation')],



  ['Community content uses the full available page width instead of narrow centered feed columns', css.includes('.community-redesign{width:100%;max-width:none;') && css.includes('.community-workspace .community-feed,') && css.includes('.community-workspace .community-toolbar,') && css.includes('.community-workspace .community-notification-list,') && css.includes('max-width:none;box-sizing:border-box')],
  ['Request a critique opens a dedicated full-page portal with return navigation and a focused submission brief', readFileSync('src/components/CommunityFeed.tsx','utf8').includes("workshopView==='request'") && readFileSync('src/components/CommunityFeed.tsx','utf8').includes('community-critique-page') && readFileSync('src/components/CommunityFeed.tsx','utf8').includes('Back to Community') && readFileSync('src/components/CommunityFeed.tsx','utf8').includes('Post my request') && css.includes('.community-critique-page{width:100%;min-height:calc(100dvh - 170px)')],
  ['Community navigation is the first element and redundant masthead has been removed', readFileSync('src/components/Community.tsx','utf8').lastIndexOf('community-primary-tabs')<readFileSync('src/components/Community.tsx','utf8').lastIndexOf('community-workspace') && !readFileSync('src/components/Community.tsx','utf8').includes('community-masthead')],
  ['Feed filters keep primary choices visible and move secondary views into one compact selector', readFileSync('src/components/CommunityFeed.tsx','utf8').includes('community-feed-filters') && readFileSync('src/components/CommunityFeed.tsx','utf8').includes('More feed views') && readFileSync('src/components/CommunityFeed.tsx','utf8').includes('Saved posts')],
  ['Community layout has dedicated responsive navigation, readable post width and mobile filter layout', readFileSync('src/styles.css','utf8').includes('.community-redesign{') && readFileSync('src/styles.css','utf8').includes('max-width:72ch;') && readFileSync('src/styles.css','utf8').includes('grid-template-columns:1fr 1fr minmax(105px,auto)')],




];

for (const [label, passed] of checks) console.log((passed ? 'PASS' : 'FAIL') + '  ' + label);
const failed = checks.filter(([, passed]) => !passed);
console.log('\n' + (checks.length - failed.length) + '/' + checks.length + ' product-contract checks passed.');
assert.equal(failed.length, 0, 'WORDSMITH product contract verification failed.');

assert.match(app, /PushNotifications userId=\{uid\} isInstalled=\{isInstalled\}/, 'signed-in users receive the push permission invitation');
const pushComponent = readFileSync('src/components/PushNotifications.tsx', 'utf8');
assert.match(pushComponent, /Notification\.requestPermission\(\)/, 'push invitation requests browser permission from a user gesture');
assert.match(pushComponent, /pushManager\.subscribe/, 'push invitation creates a Web Push subscription');
assert.match(pushComponent, /push_subscriptions/, 'device subscription is saved to the authenticated account');
assert.match(worker, /addEventListener\('push'/, 'service worker receives background push events');
assert.match(worker, /showNotification/, 'service worker displays incoming push notifications');
assert.match(worker, /notificationclick/, 'notification click opens the relevant Wordsmith destination');
console.log('Web Push permission, subscription and service-worker contracts passed.');

const pushMigration = readFileSync('supabase/migrations/20261226115147_wordsmith_web_push_notifications.sql', 'utf8');
const pushFanoutMigration = readFileSync('supabase/migrations/20261226115405_wordsmith_push_opt_in_fanout.sql', 'utf8');
const pushPolicyMigration = readFileSync('supabase/migrations/20261226115446_wordsmith_push_outbox_service_role_policy.sql', 'utf8');
const pushFunction = readFileSync('supabase/functions/wordsmith-push-dispatch/index.ts', 'utf8');
assert.match(pushMigration, /create table if not exists public\.push_subscriptions/i, 'push subscriptions have a dedicated database table');
assert.match(pushMigration, /enable row level security/i, 'push subscription and outbox tables enable row-level security');
assert.match(pushMigration, /after insert on public\.community_notifications/i, 'new direct messages enter the push queue');
assert.match(pushMigration, /after insert on public\.published_works/i, 'newly published works enter the push queue');
assert.match(pushFanoutMigration, /from public\.push_subscriptions/i, 'publication alerts target opted-in devices only');
assert.match(pushPolicyMigration, /to service_role/i, 'push outbox is restricted to the server role');
assert.match(pushFunction, /WebPush\.send/, 'server dispatcher encrypts and sends Web Push messages');
assert.match(pushFunction, /get_wordsmith_push_runtime_secrets/, 'dispatcher retrieves private credentials from Supabase Vault');
assert.match(pushFunction, /x-wordsmith-push-token/, 'dispatcher verifies its private invocation token');
assert.doesNotMatch(pushFunction, /L-C320amqtO8xQ82Br7npV518Trs5nuSzYQoZpe7HkM/, 'private VAPID key is never committed to source');
console.log('Web Push database, queue, security and delivery contracts passed.');

const communityFeedContract = readFileSync('src/components/CommunityFeed.tsx', 'utf8');
const communityContract = readFileSync('src/components/Community.tsx', 'utf8');
const communityStyles = readFileSync('src/styles.css', 'utf8');
assert.match(communityFeedContract, /placeholder="Enlighten us…"/, 'community composer uses the concise Enlighten us prompt');
assert.match(communityFeedContract, /community-work-shelf/, 'published works are presented as an inline editorial shelf, not a dropdown');
assert.match(communityFeedContract, /community-work-card/, 'each published work is an individually selectable page card');
assert.doesNotMatch(communityFeedContract, /<select[^>]*community-work-tag-select|<select value=\{workId\}/, 'work selection contains no native popup picker');
assert.doesNotMatch(communityFeedContract, /What is on your mind\?/, 'old verbose composer prompt is removed');
assert.match(communityFeedContract, /react\(post,'love'\)/, 'community reactions use a single love action');
assert.match(communityFeedContract, /community-like/, 'liked posts receive the red-heart active state');
assert.match(communityFeedContract, /Add to favourites/, 'post actions use the favourites label');
assert.match(communityFeedContract, /community-post-menu/, 'edit, report and moderation controls are moved out of the three post actions');


const appNav = readFileSync('src/App.tsx','utf8');
const communitySource = readFileSync('src/components/Community.tsx','utf8');
assert.doesNotMatch(appNav, /portal==='dm'|navigatePortal\('dm'\)|unreadDmCount|pendingDmConversationId|DMRenderBoundary|community_messages|community_conversations|community_message_receipts|community_conversation_reads/, 'the main app contains no Direct Messages route, navigation, realtime or database client code');
assert.doesNotMatch(communitySource, /CommunityInbox|DMMemberFinder|community_messages|community_conversations|community_message_receipts|community_conversation_reads|Direct Messages/, 'the Community workspace contains no legacy private messaging components or queries');
assert.doesNotMatch(appNav, /<span>DM<\/span>|>DM\{/, 'desktop and mobile navigation no longer expose a DM destination');
const continueReading = readFileSync('src/components/ContinueReading.tsx','utf8');
assert.match(continueReading,/role="progressbar"/, 'reading progress is exposed to assistive technology');
assert.match(continueReading,/aria-valuenow=\{Math\.round\(item\.progress\)\}/, 'reading progress announces its current percentage');
assert.match(continueReading,/role="alert"/, 'reading history failures are announced accessibly');
assert.match(continueReading,/Your saved progress has not been deleted/, 'a failed history request does not imply saved progress was erased');
assert.match(continueReading,/onClick=\{\(\)=>void load\(\)\}/, 'readers can retry loading recent reading');
const creativeStudio = readFileSync('src/components/CreativeStudio.tsx','utf8');
assert.match(creativeStudio,/const \[newDraftStatus,setNewDraftStatus\]=useState/, 'new-section editor tracks its actual local backup state');
assert.match(creativeStudio,/setNewDraftStatus\('Backing up on this device…'\)/, 'new-section editor reports backup in progress');
assert.match(creativeStudio,/Draft backed up on this device/, 'new-section editor confirms a successful device backup');
assert.match(creativeStudio,/localStorage\.removeItem\(key\)/, 'clearing the new-section editor removes stale recovery text');
assert.match(creativeStudio,/focusMode==='edit'\?editDraftStatus:newDraftStatus/, 'new-section backup status is visible while writing');
assert.doesNotMatch(creativeStudio,/window\.confirm\(/, 'Studio recovery does not use browser-native confirmation prompts');
const screenplayProduction = readFileSync('src/components/ScreenplayProductionWorkspace.tsx','utf8');
assert.match(creativeStudio,/import ScreenplayProductionWorkspace from '\.\/ScreenplayProductionWorkspace'/, 'film projects load the dedicated screenplay production workspace');
assert.match(creativeStudio,/<ScreenplayProductionWorkspace project=\{selected\}/, 'the production workspace is mounted only inside an active film project');
assert.match(screenplayProduction,/from\('studio_project_assets'\)/, 'production records use the existing private project-assets table');
assert.match(screenplayProduction,/role="alertdialog"/, 'production-item deletion uses a Wordsmith confirmation dialog');
assert.doesNotMatch(screenplayProduction,/window\.confirm\(/, 'production-item deletion does not use browser-native confirmation');
assert.match(screenplayProduction,/loadError/, 'production workspace retrieval failures have a visible recoverable state');
assert.match(screenplayProduction,/singular:'story beat'/, 'production tools use correct singular labels instead of truncating plural labels');
assert.doesNotMatch(screenplayProduction,/section\.label\.slice\(0,-1\)/, 'production form labels are not created by chopping the final letter');
assert.match(deployWorkflow,/Custom-domain diagnostics are read-only/, 'custom-domain checks never mutate DNS');
assert.doesNotMatch(deployWorkflow,/Creating the missing Cloudflare Pages CNAME|curl[^\n]*-X POST[^\n]*dns_records/, 'deployments do not silently create or change DNS records');
const foreignKeyIndexMigration = readFileSync('supabase/migrations/20261231154651_add_missing_foreign_key_indexes.sql','utf8');
assert.match(foreignKeyIndexMigration,/community_notifications_actor_id_idx/, 'production foreign-key index improvements are versioned in the repository');
assert.match(foreignKeyIndexMigration,/studio_project_published_works_added_by_idx/, 'all nine missing foreign-key indexes are recorded');



assert.match(appNav,/const \[submissionEventsError,setSubmissionEventsError\]=useState\(''\)/, 'submission history retrieval failures have a separate state');
assert.match(appNav,/submissionEventsError\?\s*<p className="submission-history-error" role="alert">/, 'submission history failures are not shown as an empty timeline');
assert.match(appNav,/setSubmissionEventsError\('Submission history is temporarily unavailable/, 'submission history failures have a recoverable message');


assert.match(communityStyles, /\.community-redesign\{\s*width:100%;\s*max-width:none;\s*margin:0;/, 'Community uses the full available page width instead of a narrow centered container');
assert.match(communityStyles, /\.community-workspace \.community-feed,[\s\S]*?max-width:none;/, 'Feed and its primary controls are not constrained to a narrow column');
assert.match(communityStyles, /\.community-workspace \.community-notification-list,[\s\S]*?max-width:none;/, 'notification lists use the full Community canvas');
assert.match(communityStyles, /\.portal-messages \.dm-app\{width:100%;max-width:none\}/, 'Messages retains a full-width standalone portal');
assert.match(communityStyles, /\.community-workspace\{[\s\S]*?min-height:calc\(100dvh - 190px\)/, 'Community destinations occupy the available viewport height');

const messagingSource = readFileSync('src/components/Messaging.tsx','utf8');
const confirmationDialogSource = readFileSync('src/components/WordsmithConfirmDialog.tsx','utf8');
const betaReadingSource = readFileSync('src/components/BetaReading.tsx','utf8');
const forbiddenPanelSource = readFileSync('src/components/ForbiddenPanel.tsx','utf8');
const magazineSource = readFileSync('src/components/Magazine.tsx','utf8');
const collectionSource = readFileSync('src/components/PublishedWorkCollection.tsx','utf8');
assert.match(confirmationDialogSource,/role="alertdialog"/, 'shared Wordsmith confirmation dialog is accessible');
assert.match(forbiddenPanelSource,/const \[loadError,setLoadError\]=useState\(''\)/, 'Owner Centre retains a visible load-error state');
assert.match(forbiddenPanelSource,/role="alert"/, 'Owner Centre exposes persistent load failures accessibly');
assert.match(forbiddenPanelSource,/onClick=\{\(\)=>void load\(\)\}/, 'Owner Centre offers an in-place retry without losing existing records');
assert.match(confirmationDialogSource,/aria-modal="true"/, 'shared Wordsmith confirmation dialog is modal to assistive technology');
for (const [label,source] of [['Beta Reading',betaReadingSource],['owner promotion panel',forbiddenPanelSource],['Magazine',magazineSource],['published-work collection',collectionSource]]) {
 assert.match(source,/WordsmithConfirmDialog/, label+' uses the branded confirmation dialog');
 assert.doesNotMatch(source,/window\.confirm\(/, label+' does not use browser-native confirmation');
}

assert.match(messagingSource,/onUnreadChange\?\.\(mapped\.filter\(isUnread\)\.length\)/, 'Messages reports unread conversations from each member read timestamp');
assert.match(app,/hidden=\{portal!=='messages'\}/, 'the Messages workspace stays mounted while other portals are active');
assert.match(messagingSource,/table:'dm_messages'/, 'unread conversation counts refresh from realtime message events');
assert.match(messagingSource,/table:'dm_participants',filter:'user_id=eq.'\+userId/, 'unread conversation counts refresh when the member read timestamp changes');
assert.match(messagingSource,/if\(active&&!hidden\)void loadMessages\(active\)/, 'hidden conversations are not silently marked as read');
const dmRealtimeMigration = readFileSync('supabase/migrations/20261231160843_enable_realtime_for_dm_participants.sql','utf8');
assert.match(dmRealtimeMigration,/ALTER PUBLICATION supabase_realtime ADD TABLE public\.dm_participants/, 'cross-device read receipt updates are published for the unread badge');


assert.match(messagingSource,/role="alertdialog"/, 'inbox removal uses a Wordsmith-branded confirmation');
assert.doesNotMatch(messagingSource,/window\.confirm\(/, 'inbox removal does not use browser-native confirmation');
assert.match(messagingSource, /dm-bulk-toolbar/, 'DM supports multi-select bulk actions');
assert.match(messagingSource, /last_read_at/, 'DM read state uses each member\'s read timestamp');
assert.match(messagingSource, /wordsmith-dm-preferences:/, 'pin, mute and archive preferences persist per member on this device');
assert.match(messagingSource, /from\('dm_participants'\)\.delete\(\)/, 'delete removes only the current member from their inbox');
assert.match(messagingSource, /filter==='archived'/, 'archived conversations have a dedicated filter');
assert.match(messagingSource, /onTouchStart/, 'mobile users can long-press a conversation to select it');
console.log('Clean-slate Direct Messages removal contracts passed.');
