# Security

## How accounts are protected

- **Institutional email only.** Registration is limited to the domains in `ALLOWED_EMAIL_DOMAINS`.
- **Admin approval.** Every new account (except the very first) must be approved by an admin before it can sign in.
- **Passwords** are hashed with bcrypt (cost 12) and never stored or logged in plain text.
- **Sessions** use a random 256-bit token in an `HttpOnly`, `SameSite=Lax`, `Secure` cookie. Only a SHA-256 hash of the token is stored in the database, so a leaked database cannot be used to sign in. Sessions last 30 days, and are ended when an account is disabled or its password is reset or changed.
- **Brute-force protection.** After 8 failed sign-ins for one account (or 30 from one network) in 15 minutes, further attempts are refused.
- **Authorization is checked on the server** in every page, Server Action and API route. Admin-only actions (tanks, lines, members, settings, import) check the role on the server, not only in the interface. There is always at least one admin.
- **Input** is validated on the server with Zod. All SQL is parameterised. Text from users is shown as text (React escapes it), never as HTML.
- **Cross-site request forgery** is blocked by Next.js Server Actions' origin check; the session cookie is `SameSite=Lax`.
- **Headers:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS, a strict referrer policy and a permissions policy.
- **CSV exports** escape cells that start with `=`, `+`, `-` or `@` so they can't run as spreadsheet formulas.
- **The daily reminder endpoint** only runs with the secret `CRON_SECRET`.

## Your responsibilities when you deploy

- Keep `CRON_SECRET` and `DATABASE_URL` secret (set them as environment variables, never commit them). If you set `VAPID_PRIVATE_KEY`, keep it secret too.
- When the VAPID variables are not set, the app generates a push key pair and stores it in the `settings` table. Anyone with database access can read it, so protect database credentials and backups. The private key can only be used to send notifications to this app's subscribers. To rotate it, clear `vapid_public_key` and `vapid_private_key` in `settings`; members then turn notifications on again.
- Use HTTPS (Vercel does this automatically).
- Review the member list now and then, and disable accounts of people who leave the lab.
- Check with your institution whether lab data may be stored with your chosen database provider.

## Reporting a vulnerability

Please open a private security advisory on the GitHub repository ("Security" tab → "Report a vulnerability") rather than a public issue.
