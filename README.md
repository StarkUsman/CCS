# Commission Shop

A small app to automate a crop commission shop: manage crop types, customers,
purchases (with KG → Maund conversion and an auto-computed net bill), a running
per-customer balance, and a per-customer ledger (purchases add credit, payments
add debit). Includes printable receipts/statements, a dashboard, and an
English/Urdu interface.

## Tech
- **Backend:** Node + Express + TypeScript, Prisma ORM + SQLite
- **Frontend:** React + Vite + TypeScript + Tailwind CSS
- Single shared **PIN** login · **PKR** currency · **English/Urdu** (RTL) toggle

## Prerequisites
- Node.js 18+ (tested on Node 24)

## First-time setup
```bash
npm install          # installs server + client (npm workspaces)
npm run db:migrate   # creates the SQLite database + tables
npm run db:seed      # creates the default PIN (1234) + sample crops
```
> The default PIN is `1234` (configurable via `server/.env` → `DEFAULT_PIN`).
> Change it any time from **Settings → Security**.

## Development
```bash
npm run dev
```
- Client: http://localhost:5173 (proxies `/api` to the server)
- Server: http://localhost:4000

## Production (single PC)
```bash
npm run build        # builds the client into client/dist
npm start            # Express serves the API + the built client
```
Then open http://localhost:4000.

## Run with Docker
Build the image once (any machine with Docker):
```bash
docker build -t commission-shop .
```
Run it, pointing `-v` at the host folder where the database should live. The
folder is created if it doesn't exist, and it holds **everything** you need to
back up — `app.db` plus `uploads/`:
```powershell
# Windows (PowerShell)
docker run -d --name ccs -p 4000:4000 `
  -v "C:/CCS-Data:/data" `
  -e JWT_SECRET="pick-a-long-random-string" `
  -e TZ="Asia/Karachi" `
  --restart unless-stopped commission-shop
```
```bash
# Linux / macOS
docker run -d --name ccs -p 4000:4000 \
  -v /srv/ccs-data:/data \
  -e JWT_SECRET="pick-a-long-random-string" \
  -e TZ="Asia/Karachi" \
  --restart unless-stopped commission-shop
```
Open http://localhost:4000 — on a fresh database the PIN is `1234` (override on
the very first run with `-e DEFAULT_PIN="…"`).

**First run** creates the database and seeds settings, the `admin` user, role
permissions and the sample crops. **Every later run** applies any new migrations
and leaves your data untouched — the existing database is never overwritten.

Other options:
- `-e DATABASE_URL="file:/data/shop.db"` — different filename inside the mount.
- `JWT_SECRET` is optional: leave it out and the container generates one on
  first run and stores it in `<data folder>/.jwt_secret`, so logins survive
  restarts.
- `-e PORT=4000 -p 8080:4000` — publish on a different host port.
- `docker compose up -d --build` with `CCS_DATA=C:/CCS-Data` also works.

Backups: copy the mounted folder (`app.db` + `uploads/`). For a
guaranteed-consistent snapshot, `docker stop ccs` first, copy, then
`docker start ccs`.

> **Windows note:** SQLite on a Docker Desktop bind mount relies on the
> Windows↔Linux file-sharing layer, whose file locking can occasionally
> misbehave (`database is locked`). If that happens, switch to a named volume
> (`-v ccs-data:/data`) and back it up with:
> ```powershell
> docker run --rm -v ccs-data:/data -v "C:/CCS-Backups:/backup" alpine cp -r /data/. /backup/
> ```

## Key business rules
- `1 Maund (Mond) = 40 KG` (change in **Settings**).
- Purchase weights: `Raw = Saafi + Kaat + Vibration`, and the customer is paid on **Saafi**.
  - *Kaat* = `kaatKgPerBag × bags` (a partial bag counts as full at ≥ 0.5).
  - *Vibration cut* = `vibrationKgPer100Monds` per 100 monds of the post-kaat weight
    (default 10 KG / 100 monds, both set in **Settings**). Auto-calculated on the
    purchase form but editable per purchase.
- Net bill = `(monds × pricePerMond) − transportCost`, where `monds = Saafi ÷ maundKg`.
- Balance: **positive = we owe the customer**, **negative = the customer owes us**.
- A purchase adds a **credit**; a payment to the customer adds a **debit**.
  Editing/deleting either updates the ledger and balance automatically.

## Backup
Everything lives in two places — copy both to back up:
- `server/prisma/dev.db` (the database)
- `server/uploads/` (payment photos)

Running under Docker, both sit in the folder you mounted at `/data`
(`app.db` + `uploads/`) — copy that one folder.
