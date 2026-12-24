# DeckSmith cloud setup

DeckSmith keeps its browser-local guest workspace when the cloud is not configured. Cloud decks are separate from local decks; signing in never silently uploads or removes local decks.

## Connect a real Supabase project

1. Create a project at https://supabase.com/dashboard (choose an appropriate region and plan). Keep the existing Clash Royale API configuration untouched.
2. Open SQL Editor and run `supabase/migrations/20261224_decksmith.sql` once on a new project. The transaction enables row-level security, creates the deck/reaction tables, and adds the public community aggregate function. Do not run it over similarly named pre-existing tables without reviewing them.
3. Under the project's Connect dialog, copy its project URL and **publishable** key (`sb_publishable_…`). Do not use the secret or service-role key. Add them to `.env.local`:

   ```env
   SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
   ```

4. In Authentication settings, enable email/password signup and keep email confirmation enabled. Set the Site URL to the actual DeckSmith URL (e.g. `http://127.0.0.1:3002` for local testing); configure SMTP before production. After confirming an email, return to My Decks and sign in with the password. No confirmation-token handling or password reset interface is included in this first version.
5. Run `npm.cmd run cloud:check` to verify read-only access to the live database. Stop the existing preview, then use `npm.cmd run preview -- -p 3002`. Open My Decks and create an account. Do not share credentials in chat.

## Email confirmation troubleshooting

If signup succeeds, use the confirmation email and then sign in; do not create the same account again. The My Decks sign-in screen offers a deliberate resend and a client cooldown. Supabase's built-in email provider is for development: it sends only to project team email addresses, with a project-wide limit of two messages per hour. Configure custom SMTP for public signup; do not disable email confirmation to work around limits.

## Verify before deployment

- As account A: save a complete deck privately; reload and verify it appears. Copy a local saved deck to cloud and check the original remains.
- As account B (a separate browser profile): verify A's private deck is not visible; publish it as A, refresh Explore Decks as B, favourite and rate it, and verify aggregate rating. Unpublish it as A: B must no longer see it or its favourite entry. Delete it as A; the associated reactions should be deleted as well.
- Check signing out, signing in on another device, expired sessions, invalid deck input, duplicate saves, and email confirmation. Run tests against a real staging database before serving the public.
- Deployment needs an HTTPS URL, email delivery/rate limiting, abuse moderation/reporting, operational monitoring, and a strategy for the Clash Royale API's IP restriction. A local URL is not reachable on the user's phone over the internet.

## Design and limits

The Next.js server talks to Supabase Auth and PostgREST over HTTPS with the publishable key and the user's access token. Access and refresh tokens live in scoped HttpOnly cookies; cloud data is never written to local storage. Only owners can change visibility or delete decks. Anonymous users can read published decks; reactions are private individually, and the public community endpoint returns only aggregate ratings plus the caller's own reaction. SQL checks enforce deck shape; application API validates game-card IDs and special-form legality against the available official catalog. Direct database API clients can submit structurally valid but game-invalid decks (further server-enforced catalog validation is a deployment hardening task); incompatible cards are not opened in the builder. Cloud collection and public feeds currently show up to 100 results; pagination, account deletion, password recovery and moderation are follow-up work. Local guest mode remains usable if the network is unavailable.
