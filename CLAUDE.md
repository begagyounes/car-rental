# Project: Car Rental Request Marketplace

## Idea
Customers post a car rental request. Verified local agencies reply with offers. The customer accepts one and the booking is confirmed in the app.

## Stage
Production product. `PRODUCT.md` is the full specification. Build it phase by phase in the order given there.

## Users
- Customer: posts requests, compares offers, books.
- Agency: registers, gets verified, sends offers, manages bookings.
- Admin: approves agencies, removes bad listings.

## Stack
Next.js (App Router), TypeScript, Tailwind CSS, Supabase (Postgres, Auth, Storage).

## Rules
- English only for now. Keep all interface text in one place so other languages can be added later.
- Store money with its currency code and times in UTC.
- Enforce access with row-level security: an agency never sees another agency's offers.
- Never commit secrets. Keep them in `.env.local` and list variable names in `.env.example`.
- Every feature needs tests. Money, booking and access rules need the most.
- Never store card numbers. Use a licensed payment provider.
- Work locally on a branch per feature and commit after each working step. Do not push or open a pull request until I ask.
- Before a large change, propose a plan and wait for approval.
