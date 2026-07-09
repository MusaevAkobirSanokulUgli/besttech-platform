# BestTech — Deploy & Admin guide

Static site (no build step) + Supabase backend for the team. Ready for Vercel.

## 1. Deploy to Vercel

From **inside this folder** (`twincore-platform`):

```bash
npx vercel          # first run: log in + link the project (answer the prompts)
npx vercel --prod   # publish to production → prints your live https URL
```

That's it — Vercel serves the static files and `vercel.json` (clean URLs + security
headers). No env vars are required: the public Supabase URL + anon key live in
`js/supa.js` (they are public by design, protected by Row-Level Security).

Alternative (GitHub CI/CD): `git init && git add . && git commit -m "BestTech"`, push to a
new GitHub repo, then "Import Project" in the Vercel dashboard and pick the repo.

## 2. Admin panel

- URL: **`/admin`** (e.g. `https://your-site.vercel.app/admin`)
- Password: **`BestTech-2149-Akobir!`**
- You can **create / edit / delete** team members; changes are live for everyone instantly.

### Change the admin password
Supabase → project `besttech` → SQL editor (or ask me):
```sql
update public.app_secrets set value = 'YOUR-NEW-PASSWORD' where key = 'admin_password';
```

## 3. Supabase backend

- Project ref: `rlupcvufuwivbsknodvo` · URL: `https://rlupcvufuwivbsknodvo.supabase.co`
- Table `public.team_members` (public read via RLS). Writes go only through the
  password-gated `team_save` / `team_remove` SECURITY DEFINER functions — the anon key
  alone cannot modify data.
- Free tier pauses after ~1 week idle. The public **team section still renders** from a
  static fallback in `js/supa.js`; only the admin panel needs the project active
  (open the Supabase dashboard once to wake it, or upgrade).

## Security notes
- No real secrets are in the client — the anon key is public; the admin password lives
  only in the database.
- `/admin` is `noindex`. For higher security later, switch the RPC password gate to
  Supabase Auth (email/password) — ask me and I'll migrate it.
