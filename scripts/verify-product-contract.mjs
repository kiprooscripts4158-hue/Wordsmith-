import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const app = readFileSync('src/App.tsx', 'utf8');
const studio = readFileSync('src/components/CreativeStudio.tsx', 'utf8');
const community = readFileSync('src/components/Community.tsx', 'utf8');
const forbidden = readFileSync('src/components/ForbiddenPanel.tsx', 'utf8');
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

const desktopNavStart = app.indexOf('<nav className="primary-nav"');
const desktopNavEnd = app.indexOf('</nav>', desktopNavStart);
const desktopNav = desktopNavStart>=0&&desktopNavEnd>desktopNavStart?app.slice(desktopNavStart,desktopNavEnd):'';
const mobileNavStart = app.indexOf('<nav className="mobile-bottom-nav"');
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
  ['Writers can open and edit published manuscripts', app.includes("const openEdit=(w:Work)=>{setEditor({...w,series_new_title:''") && app.includes("w.status==='published'?'Edit published work':'Edit'") && !app.includes('Published edition · editing locked')],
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
  ['Service worker updates to v7 and removes every older shell cache', worker.includes('wordsmith-shell-v7') && worker.includes('key!==CACHE_NAME')],
  ['Service worker refreshes HTML and JavaScript/CSS from the network before using offline copies', worker.includes("fetch(request,{cache:'no-cache'})") && worker.includes("fetch('/',{cache:'reload'})") && worker.includes('Network first: a stale cached JavaScript bundle must never hide a production fix.')],
  ['Service worker never intercepts Supabase Auth, Data API or Storage requests', worker.includes("url.pathname.startsWith('/auth/v1/')") && worker.includes("url.pathname.startsWith('/rest/v1/')") && worker.includes("url.pathname.startsWith('/storage/v1/')")],
  ['Desktop navigation presents the same five primary workspaces', ['Home','Read','Write','Community','Account'].every(label=>desktopNav.includes('>'+label+'</button>')) && desktopNav.split('<button').length-1===5],
  ['Mobile navigation has five clear workspaces and no More drawer', ['Home','Read','Write','Community','Account'].every(label=>mobileNav.includes('<span>'+label+'</span>')) && mobileNav.split('<button').length-1===5 && !app.includes('mobileMoreOpen') && css.includes('grid-template-columns:repeat(5,minmax(0,1fr))')],
  ['Final mobile CSS cascade shows five destinations without horizontal scrolling', finalMobileNavRule.includes('grid-template-columns:repeat(5,minmax(0,1fr))!important') && finalMobileNavRule.includes('min-width:0') && finalMobileNavRule.includes('overflow:visible')],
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
  ['Owner editorial desk is discoverable from Account without occupying public navigation', app.includes('owner-destination') && app.includes("navigatePortal('editorial')") && !mobileNav.includes('Editorial')],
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


  ['Community is organised into five focused destinations for readers and writers', readFileSync('src/components/Community.tsx','utf8').includes("id:'feed'") && readFileSync('src/components/Community.tsx','utf8').includes("id:'discover'") && readFileSync('src/components/Community.tsx','utf8').includes("id:'messages'") && readFileSync('src/components/Community.tsx','utf8').includes("id:'notifications'") && readFileSync('src/components/Community.tsx','utf8').includes("id:'quotes'")],
  ['Community composer is closed by default and opens only when requested', readFileSync('src/components/CommunityFeed.tsx','utf8').includes('const [composerOpen,setComposerOpen]=useState(false)') && readFileSync('src/components/CommunityFeed.tsx','utf8').includes('{composerOpen&&<div className="community-composer">') && readFileSync('src/components/CommunityFeed.tsx','utf8').includes('Write a post')],
  ['Members can discover public profiles, follow people and start private conversations', readFileSync('src/components/Community.tsx','utf8').includes("from('profiles').select('user_id,name,bio,interests,photo,show_name')") && readFileSync('src/components/Community.tsx','utf8').includes("from('community_follows')") && readFileSync('src/components/Community.tsx','utf8').includes("from('community_conversations').insert({participant_one:participantOne,participant_two:participantTwo,created_by:userId})")],
  ['Private inbox loads conversation history, sends messages and marks conversations read', readFileSync('src/components/Community.tsx','utf8').includes("from('community_messages').select('id,conversation_id,sender_id,body,created_at')") && readFileSync('src/components/Community.tsx','utf8').includes("from('community_messages').insert({conversation_id:activeId") && readFileSync('src/components/Community.tsx','utf8').includes("from('community_conversation_reads').upsert")],
  ['Notifications are recipient-scoped, realtime-updated and can be marked read', readFileSync('src/components/Community.tsx','utf8').includes("eq('recipient_id',userId)") && readFileSync('src/components/Community.tsx','utf8').includes("table:'community_notifications',filter:'recipient_id=eq.'+userId") && readFileSync('src/components/Community.tsx','utf8').includes('markAllRead')],
  ['Private messaging database tables all enforce row-level security', readFileSync('supabase/migrations/20261226050035_community_private_messaging_notifications.sql','utf8').includes('alter table public.community_conversations enable row level security') && readFileSync('supabase/migrations/20261226050035_community_private_messaging_notifications.sql','utf8').includes('alter table public.community_messages enable row level security') && readFileSync('supabase/migrations/20261226050035_community_private_messaging_notifications.sql','utf8').includes('community_messages_participant_read')],
  ['Message and notification events are stored and added to Supabase Realtime', readFileSync('supabase/migrations/20261226050035_community_private_messaging_notifications.sql','utf8').includes('community_message_after_insert') && readFileSync('supabase/migrations/20261226050035_community_private_messaging_notifications.sql','utf8').includes('community_follow_after_insert') && readFileSync('supabase/migrations/20261226050035_community_private_messaging_notifications.sql','utf8').includes('alter publication supabase_realtime add table public.community_messages') && readFileSync('supabase/migrations/20261226050035_community_private_messaging_notifications.sql','utf8').includes('alter publication supabase_realtime add table public.community_notifications')],
  ['Community has responsive discovery, inbox, notification and mobile-thread layouts', readFileSync('src/styles.css','utf8').includes('.community-member-grid') && readFileSync('src/styles.css','utf8').includes('.community-inbox-layout') && readFileSync('src/styles.css','utf8').includes('.community-notification-list') && readFileSync('src/styles.css','utf8').includes('.mobile-conversation-hidden')]


  ['Direct conversations can only be created by one of their two authenticated participants', readFileSync('supabase/migrations/20261226050506_community_conversation_insert_policy.sql','utf8').includes('created_by = (select auth.uid())') && readFileSync('supabase/migrations/20261226050506_community_conversation_insert_policy.sql','utf8').includes('participant_one = (select auth.uid())') && readFileSync('supabase/migrations/20261226050506_community_conversation_insert_policy.sql','utf8').includes('drop function public.start_community_conversation')],


];

for (const [label, passed] of checks) console.log((passed ? 'PASS' : 'FAIL') + '  ' + label);
const failed = checks.filter(([, passed]) => !passed);
console.log('\n' + (checks.length - failed.length) + '/' + checks.length + ' product-contract checks passed.');
assert.equal(failed.length, 0, 'WORDSMITH product contract verification failed.');
