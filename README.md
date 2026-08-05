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

> Copy the folder **including hidden files** — `.jwt_secret`, `.license_seal`
> and `.license_state` live there too. Restoring without them logs everyone out
> and puts the app into a read-only licensing state until the license key is
> entered again.

> **Windows note:** SQLite on a Docker Desktop bind mount relies on the
> Windows↔Linux file-sharing layer, whose file locking can occasionally
> misbehave (`database is locked`). If that happens, switch to a named volume
> (`-v ccs-data:/data`) and back it up with:
> ```powershell
> docker run --rm -v ccs-data:/data -v "C:/CCS-Backups:/backup" alpine cp -r /data/. /backup/
> ```

## Licensing

The product is time-licensed and works fully offline — there is no phone-home
and no license server. A license is a signed key that the customer pastes into
**Settings → License**.

### One-time vendor setup
```bash
npx tsx tools/license/keygen.ts
```
Writes `tools/license/keys/license-private.pem` and prints the public key.
Paste that public key into `server/src/lib/license/keys.ts`, then rebuild the image.

> **Back the private key up offline and never commit it.** `tools/` is excluded
> from the Docker image and `*.pem` is gitignored. If the private key is lost you
> cannot issue or renew any license, and regenerating the pair invalidates every
> key already issued.

### Issuing a key
```bash
npx tsx tools/license/issue.ts --customer "Ali Traders, Multan" --months 12
npx tsx tools/license/verify.ts CCS1.…      # optional: check before sending
```
Email the printed key to the customer. Use a distinct `--id` per customer (the
default is random) so a key found in the wild can be traced back.

### What the customer sees
| State | Behaviour |
|---|---|
| Active | Normal. |
| Last 30 days | Amber banner counting down. |
| Expired, within grace (default 7 days) | Red banner; **saving still works**. |
| After grace | **Read-only** — records can be viewed, reported on and printed, but nothing can be saved. |

Data is never deleted or hidden. To renew, issue a new key and have the customer
paste it in; it takes effect immediately, no restart needed.

### Clock protection
Because the license is time-based and the customer controls the machine, the
system clock is not trusted on its own. The effective date is the latest of the
system clock, the newest timestamp in the customer's own records, and a sealed
high-water mark kept both in the database and in `<data folder>/.license_state`.
Setting the clock backwards, freezing it, editing the license row by hand, or
deleting `app.db` to start over are all detected, and the app goes read-only.

Backdating a purchase or sale is unaffected — only database-generated timestamps
are used, never the dates users type in.

If an install is blocked this way, activating a current license key clears it,
**provided the clock is correct again**. If records were saved while the clock
was set far into the future, those rows must be corrected first — the status
message in Settings says so.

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
