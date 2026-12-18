# 🐟 Zebrafish Maintenance

A small web app for zebrafish labs. It replaces the shared "tank tracking" spreadsheet: every lab member has an account, logs breeding from their phone, and the app works out when each tank should be bred again, when fish should be sacrificed and when fry should move to the adult side.

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="Dashboard" width="760">
</p>

## Features

- **Breeding log.** Pick the date, tap **Yes / Few / No** for every tank you set up, and add a note if needed. Each tank keeps its full history: who bred it, when, and how many eggs.
- **Automatic schedule.** Using the same rules as the spreadsheet:
  - next breeding = last breeding + **1 month**
  - sac date = date of birth + **18 months**
  - fry move date = fry date of birth + **3 months**

  The rules can be changed in **Admin → Lab settings**, so other labs can use their own numbers.
- **Dashboard and bell.** Overdue and upcoming tasks are shown in red and amber, with a notification bell in the app. **Push notifications** reach phones and computers: a daily reminder, direct messages, urgent facility reports, and (optionally) chat posts.
- **Lab chat.** Post "Breeding AB tomorrow, does anyone need embryos?". Others can reply in a thread or **message you privately**.
- **Facility log.** Report tank cleanliness, water-flow hoses, equipment out of service, a dirty area, water quality, fish health or anything else. Reports are marked urgent / needs attention / FYI and can be resolved with a note.
- **Accounts with institutional email.** Only your university's email domains can register, an admin approves each new member, and admins can make other people admins.
- **Admin tools.** Approve or disable members, reset passwords, manage lines and tanks, import your existing Excel sheet, and export CSV backups.
- **Works on phones.** It can be added to the Home Screen like an app.

| Log breeding | Lab chat | Facility log | Phone |
| --- | --- | --- | --- |
| <img src="docs/screenshots/log-breeding.png" width="240"> | <img src="docs/screenshots/chat.png" width="240"> | <img src="docs/screenshots/facility.png" width="240"> | <img src="docs/screenshots/mobile.png" width="140"> |

## Deploy for your lab (free, about 15 minutes)

You need a free [GitHub](https://github.com) account and a free [Vercel](https://vercel.com) account. Vercel hosts the app and creates a free PostgreSQL database for it through Neon.

1. **Fork** this repository on GitHub (button at the top right).
2. In Vercel, choose **Add New… → Project**, import your fork and click **Deploy** straight away. Vercel only lists a project after its first deployment. The site will show an **"Almost there"** page until the next steps are done; that is expected.
3. Open the project and go to **Storage → Create Database → Neon (Serverless Postgres)**. Connect it to this project with all environments ticked. This adds the database connection string for you.
4. Open **Settings → Environment Variables** and add:

   | Name | Value |
   | --- | --- |
   | `ALLOWED_EMAIL_DOMAINS` | Your email domain(s), e.g. `university.edu` (comma-separated for several). **Required** |
   | `CRON_SECRET` | Any long random text you make up, e.g. 30+ letters and numbers typed at random. It protects the daily reminder; you never need to type it again |

   That's all. Push notification keys are created by the app automatically the first time someone opens **Account**, so there is nothing to generate. (Optional: if you'd rather manage them yourself, set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`; environment values win over the stored ones.)

5. **Redeploy:** go to **Deployments**, click **⋯** on the latest deployment and choose **Redeploy**. Settings only apply to new deployments. This build creates the database tables automatically.
6. Open your site and **create the first account straight away**. The first account becomes the **admin**.
7. In **Admin**, set your lab name and **time zone**, then use **Import spreadsheet** if you have one (or add lines and tanks by hand).
8. Share the link with your lab. Each person creates an account, you approve them in **Admin**, and they can turn on notifications in **Account**.

Whenever you change an environment variable later, redeploy again so it takes effect.

> **iPhone and iPad:** push notifications only work after the site is added to the Home Screen (Safari → Share → *Add to Home Screen*), then opened from there. This is an Apple requirement.

The daily reminder runs once a day at 13:00 UTC (see `vercel.json`). On Vercel's free plan it can run at any time within that hour. Change the hour in `vercel.json` to suit your time zone.

### Running it somewhere else

This is a standard Next.js app with PostgreSQL, so it also runs on a university server: set the same environment variables, then run `npm ci && npm run build && npm start`. For the daily reminder, have a scheduler call `GET /api/cron/reminders` with the header `Authorization: Bearer <CRON_SECRET>`.

## Importing your spreadsheet

**Admin → Import spreadsheet** reads the first sheet of an `.xlsx` file laid out like this:

```
        AB                                      ← fish line name (column B)
        Adult   Last Day Bred   …   Gave Eggs   Fry          ← header row
1       1/6/2026   12/2/2026    …   Yes         10/7/2026    ← one row per tank
```

- Column **A** is the tank label, **B** the date of birth, **C** the last breeding date, **F** the egg result (Yes / Few / No) and **G** the date of a fry clutch, which becomes a fry tank.
- Computed columns (next breed, sac, move) are ignored, because the app recalculates them.
- You get a preview before anything is saved. Importing the same file again skips tanks that already exist.

## Who can do what

| | Member | Admin |
| --- | :---: | :---: |
| Log breeding, delete their own entries | ✅ | ✅ (anyone's) |
| Chat, direct messages, facility reports | ✅ | ✅ (can delete anyone's) |
| Resolve facility reports | ✅ | ✅ |
| Add, edit, move, sacrifice or delete tanks and lines | | ✅ |
| Approve or disable members, make admins, reset passwords | | ✅ |
| Change schedule rules, import, export breeding CSV | | ✅ |

Forgotten password: an admin clicks **Reset password** and gives the person the temporary password. The person must choose a new one when they sign in. If every admin is locked out, someone with database access can run `npm run make-admin -- <username>`.

## Local development

Requirements: Node.js 20.9 or newer, and PostgreSQL 14 or newer (or Docker).

```bash
git clone https://github.com/<you>/zebrafish-maintenance.git
cd zebrafish-maintenance
npm install
cp .env.example .env          # then edit .env
docker compose up -d          # starts PostgreSQL (skip if you have your own)
npm run db:migrate
npm run seed-demo             # optional: demo data, sign in as demo-admin / demo-password
npm run dev                   # http://localhost:3000
```

In development, any email address can register if `ALLOWED_EMAIL_DOMAINS` is empty. In production it is required.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Applies database migrations, then builds |
| `npm test` | Unit tests. Add `TEST_DATABASE_URL=…/zebrafish_test` to also run the database tests (that database is wiped) |
| `npm run lint` / `npm run typecheck` | Code checks |
| `npm run vapid` | Optional: generates push notification keys if you want to set them as environment variables instead of letting the app create them |
| `npm run make-admin -- <username>` | Emergency: makes an account an active admin |

### How the code is organised

```
migrations/          SQL schema, applied in order by scripts/migrate.mjs
src/lib/schedule.ts  The breeding / sac / move rules (pure functions, fully tested)
src/lib/services/    Database logic for each feature
src/app/actions/     Server Actions: check the user and role, validate input, call services
src/app/(app)/       Pages for signed-in users
src/app/api/         Notification bell, chat polling, CSV export, daily reminder
public/sw.js         Service worker for push notifications
```

Built with [Next.js](https://nextjs.org), [PostgreSQL](https://www.postgresql.org) (via [postgres.js](https://github.com/porsager/postgres)), [Tailwind CSS](https://tailwindcss.com), [Zod](https://zod.dev) and [web-push](https://github.com/web-push-libs/web-push).

## Security

See [SECURITY.md](SECURITY.md) for how accounts and data are protected, and how to report a problem.

## License

[MIT](LICENSE). You are free to use and adapt it for your institution.
