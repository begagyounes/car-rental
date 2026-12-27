# Car Rental Marketplace: Product Specification

A marketplace combining instant booking, competing agency offers and agency fleet management. Launch in one market, built to support more countries, currencies, languages and laws. English only for now.

## 1. Customer features
- Map and location search for nearby agencies and cars
- Filters: car type, price, transmission, fuel, seats
- Flexible search that suggests nearby dates
- Side-by-side comparison: price, specifications, insurance, rating
- Full final price before booking, including fees, insurance and deposit
- Instant booking for confirmed availability
- Change and cancellation under stated terms
- Ratings for car and agency after the rental
- Favorites
- Notifications for matching cars and price drops
- Price calendar showing cheaper days
- Delivery to home, hotel or airport
- Monthly and long-term subscriptions
- Loyalty points and discounts
- AI assistant: turns a plain-language request into a search, compares results and explains differences

## 2. Request marketplace
- Customer posts a request when nothing suitable is listed, or at any time
- Matching nearby agencies are notified and send offers
- Agencies can propose a different car or date
- Customer compares offers, accepts one and books in the app
- In-app chat, with phone contact when needed

## 3. Agency dashboard
- Cars, photos, prices and specifications
- Availability and booking calendar
- Incoming requests and offers
- Customers and contracts
- Deposits and payments
- Damage records before and after each rental
- Revenue and fleet utilisation statistics
- Most requested cars
- Staff accounts and multiple branches
- Availability sync with outside systems, with no double booking

## 4. Trust and safety
- Identity and driving licence checks for customers
- Verification of agencies and cars before listing
- Guided photo inspection at pickup and return
- Dispute handling with a clear record of evidence
- Protection against fake listings and misleading prices

## 5. Features to beat competitors
1. **Price lock:** no charge that was not shown in the accepted offer, except documented damage, fuel or fines under stated rules.
2. **Deposit clarity:** show and filter by deposit amount and accepted card types before booking.
3. **Fair damage claims:** no claim without pickup and return photos, a filing deadline and a customer right of reply.
4. **Eligibility check:** confirm age, licence and card requirements before the customer books.
5. **Late arrival protection:** customer adds a flight number and the agency is told about delays.
6. **Car guarantee:** if an agency cancels, the request is sent to other agencies at once.
7. **Agency reliability score:** response time, cancellation rate and deposit return time.
8. **Automatic offers:** agencies set rules so matching requests get a reply within seconds.

## 6. Revenue
- Commission on completed bookings
- Agency software subscription
- Featured listings, clearly labelled
- Delivery, insurance and protection services through licensed partners

## 7. Production requirements
- Web first, then iOS and Android apps (Expo / React Native)
- Payments and deposits through a licensed provider; never store card numbers
- Personal documents encrypted, access logged, deleted on a set schedule
- Role-based access with row-level security
- Separate development, staging and production environments
- Automated tests and checks on every pull request
- Error monitoring, logs, rate limiting, tested backups
- Accessibility, performance targets and security review before launch

## 8. Build order
Every feature above is in scope. Each phase must be tested and working before the next starts.
1. Foundation: project, environments, CI, accounts, roles, database
2. Agencies: verification, branches, staff, cars, availability
3. Search: map, filters, comparison, favorites, price calendar
4. Requests and offers: matching, chat, notifications, automatic offers
5. Booking and money: instant booking, payments, deposits, changes, cancellations, contracts
6. Rental operations: identity checks, inspection, delivery, disputes, ratings
7. Growth: subscriptions, loyalty, featured listings, statistics, outside system sync
8. AI assistant
9. Mobile apps
10. Launch: security review, load testing, legal pages, pilot with real agencies

## 9. Needed from the founder, not from code
- Launch country and city
- Registered business
- Payment provider that works in that country
- Insurance partner and legal advice on rental, deposit and data rules
- Identity verification provider
- First agencies willing to join
