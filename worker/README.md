# Portfolio V2 Notes & Owner Auth Worker

Cloudflare Worker + D1 backend for the Sticky Notes guestbook, visitor-owned deletions, hidden owner unlock trigger, and Gmail OTP password/PIN resets.

## Setup & Deploy

1. **Create D1 database:**
   ```bash
   npx wrangler d1 create ipportweb-notes
   ```
   Copy the returned `database_id` into `wrangler.jsonc`.

2. **Initialize schema:**
   ```bash
   npx wrangler d1 execute ipportweb-notes --remote --file=schema.sql
   ```

3. **Set Worker Secrets (never commit these):**
   ```bash
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put ADMIN_TRIGGER_NAME
   npx wrangler secret put ADMIN_TRIGGER_NOTE
   npx wrangler secret put ADMIN_BOOTSTRAP_PASSWORD
   npx wrangler secret put ADMIN_BOOTSTRAP_PIN
   npx wrangler secret put RESEND_API_KEY
   ```
   - `ADMIN_TRIGGER_NAME`: secret trigger name
   - `ADMIN_TRIGGER_NOTE`: secret trigger note
   - `RESEND_API_KEY`: your free Resend API key (emails OTPs to `ivan913.ip@gmail.com`)

4. **Deploy:**
   ```bash
   npx wrangler deploy
   ```
   Then set the deployed `https://ipportweb-api.<subdomain>.workers.dev` URL as `NOTES_API` in `assets/v2-desk.js`.
