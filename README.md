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
