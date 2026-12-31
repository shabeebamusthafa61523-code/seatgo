# SeatGo

MERN application. `client/` and `server/` are independent npm projects.

| App    | Stack                                                                                          |
| ------ | ---------------------------------------------------------------------------------------------- |
| client | React, Vite, TypeScript, Tailwind CSS, React Router, Zustand, TanStack Query, Axios, Lucide     |
| server | Node.js, Express, TypeScript, Mongoose, Socket.IO, Zod                                         |

## Requirements

- Node.js 22.13 or newer
- npm
- A MongoDB Atlas cluster (or any MongoDB replica set: bookings use transactions)

## Setup

Install each app and create its `.env` from the example:

```sh
cd server
npm install
cp .env.example .env

cd ../client
npm install
cp .env.example .env
```

Then set `MONGODB_URI` and `JWT_ACCESS_SECRET` in `server/.env`. In Atlas, allow your IP address under
Network Access. The server creates its collections and indexes the first time it starts.

## Development

Run each app in its own terminal:

```sh
cd server
npm run dev     # http://localhost:5000
```

```sh
cd client
npm run dev     # http://localhost:5173
```

Health check: <http://localhost:5000/api/health>

## Scripts

| Script              | client                       | server                  |
| ------------------- | ---------------------------- | ----------------------- |
| `npm run dev`       | Vite dev server              | Restart on change (tsx) |
| `npm run build`     | Type-check and build `dist/` | Compile to `dist/`      |
| `npm run typecheck` | Type-check                   | Type-check              |
| `npm run lint`      | ESLint                       | ESLint                  |
| `npm run preview`   | Serve the build              | -                       |
| `npm start`         | -                            | Run the build           |
| `npm test`          | Component tests              | API tests               |
| `npm run create-admin` | -                         | Create an admin account |
| `npm run add-goods-categories` | -                 | Add the six starting goods vehicle categories |
| `npm run migrate:optional-email` | -               | Check or migrate the email index |

## Environment variables

**client/.env** (public: bundled into the browser)

| Variable       | Default                     |
| -------------- | --------------------------- |
| `VITE_API_URL` | `http://localhost:5000/api` |

**server/.env**

| Variable               | Default                 | Notes                                          |
| ---------------------- | ----------------------- | ---------------------------------------------- |
| `MONGODB_URI`          | required                | Atlas connection string                        |
| `JWT_ACCESS_SECRET`    | required                | At least 32 random characters                  |
| `NODE_ENV`             | `development`           | `production` makes the refresh cookie `Secure` |
| `PORT`                 | `5000`                  |                                                |
| `CLIENT_URL`           | `http://localhost:5173` | The only origin CORS allows                    |
| `ACCESS_TOKEN_MINUTES` | `15`                    |                                                |
| `REFRESH_TOKEN_DAYS`   | `30`                    |                                                |
| `COOKIE_SAME_SITE`     | `strict`                | `strict`, `lax` or `none`                      |
| `TRUST_PROXY_HOPS`     | `0`                     | Proxies in front of the server                 |

## API

All paths start with `/api`. Send the access token as `Authorization: Bearer <token>`. The refresh token is
an HTTP-only cookie, so browser requests to `/auth` need `withCredentials: true`.

| Path                                      | Methods          | Who       | Purpose                                      |
| ----------------------------------------- | ---------------- | --------- | -------------------------------------------- |
| `/health`                                 | GET              | anyone    | Server and database status                   |
| `/auth/register/passenger`, `.../driver`  | POST             | anyone    | Create an account and sign in                |
| `/auth/login`, `/refresh`, `/logout`      | POST             | anyone    | Phone number and password                    |
| `/users/me`                               | GET, PATCH       | signed in | Name, phone, email, photo                    |
| `/users/me/passenger`                     | GET, PATCH       | passenger | Language, saved places, settings             |
| `/users/me/driver`                        | POST             | passenger | Start driving with the same account          |
| `/driver/profile`                         | GET, PATCH       | driver    | Licence, experience, verification status     |
| `/driver/vehicles`, `/:id`                | GET, POST, PUT   | driver    |                                              |
| `/driver/documents`                       | GET, POST        | driver    | Links to licence and vehicle documents       |
| `/driver/verification`                    | POST             | driver    | Ask an admin to review the account           |
| `/driver/rides`, `/:id`                   | GET, POST        | driver    | Own rides, publish a ride                    |
| `/driver/rides/:id/start` `complete` `cancel` | POST         | driver    |                                              |
| `/driver/requests`, `/:code/accept` `reject` | GET, POST     | driver    | Booking requests                             |
| `/driver/reviews`, `/drivers/:id/reviews` | GET              | driver, anyone |                                         |
| `/rides/search`                           | GET              | anyone    | `from` (or `lat`, `lng`, `radiusKm`), `to`, `date`, `passengers` |
| `/rides/nearby`, `/rides/:id`             | GET              | anyone    |                                              |
| `/bookings`, `/:code`                     | GET, POST        | passenger | Own bookings, request seats                  |
| `/bookings/:code/cancel` `review`         | POST             | passenger |                                              |
| `/notifications`, `/notifications/read`   | GET, POST        | signed in |                                              |
| `/admin/drivers`, `/:id`, `/:id/verification` | GET, PATCH   | admin     | Review drivers                               |
| `/admin/documents/:id`                    | PATCH            | admin     | Approve or reject a document                 |
| `/admin/users`, `/:id/status`             | GET, PATCH       | admin     | Suspend or restore an account                |

### Goods transport

The API only: there are no screens for it yet.

| Path                                                  | Methods          | Who       | Purpose                                   |
| ----------------------------------------------------- | ---------------- | --------- | ----------------------------------------- |
| `/goods/categories`, `/goods/estimate`                | GET, POST        | passenger | Vehicle types, and a price if one is known |
| `/goods/bookings`, `/:code`                           | GET, POST        | passenger | Own goods bookings                        |
| `/goods/bookings/:code/cancel` `confirm-receipt`      | POST             | passenger |                                           |
| `/goods/bookings/:code/quotes`, `/:quoteId/select`    | GET, POST        | passenger | Compare quotes and choose one             |
| `/goods/bookings/:code/complaints`                    | GET, POST        | passenger |                                           |
| `/goods/bookings/:code/files/:fileId`                 | GET              | passenger | Temporary link to a photo                 |
| `/driver/goods/profile`                               | GET, POST, PATCH | driver    | Register, operating areas                 |
| `/driver/goods/availability` `verification`           | PUT, POST        | driver    |                                           |
| `/driver/goods/vehicles`, `/:id`                      | GET, POST, PUT, DELETE | driver |                                        |
| `/driver/goods/documents`                             | GET, POST        | driver    | Vehicle papers, uploaded files only       |
| `/driver/goods/requests`, `/:code`                    | GET              | driver    | Requests that suit area and vehicle       |
| `/driver/goods/requests/:code/accept` `decline`       | POST             | driver    |                                           |
| `/driver/goods/requests/:code/quote`                  | POST, DELETE     | driver    | Send, replace or withdraw a quote         |
| `/driver/goods/jobs`, `/:code`                        | GET              | driver    |                                           |
| `/driver/goods/jobs/:code/status` `proof` `cancel`    | POST             | driver    |                                           |
| `/driver/goods/files/:code/:fileId`                   | GET              | driver    | Temporary link to a photo                 |
| `/admin/goods/stats` `audit`                          | GET              | admin     |                                           |
| `/admin/goods/categories`, `/:key`                    | GET, POST, PATCH | admin     | Vehicle types, load limits and prices     |
| `/admin/goods/bookings`, `/:code`, `/:code/cancel` `deliver` `complete` | GET, POST | admin    |                                           |
| `/admin/goods/bookings/:code/files/:fileId`           | GET              | admin     | Temporary link to a photo, audited        |
| `/admin/goods/providers`, `/:id`, `/:id/verification` `suspension` | GET, PATCH | admin |                                      |
| `/admin/goods/vehicles`, `/:id`                       | GET, PATCH       | admin     |                                           |
| `/admin/goods/complaints`, `/:id`                     | GET, PATCH       | admin     |                                           |

A driver marks goods as delivered with a photo, or with the 6-digit code that the customer sees while the
goods are on the way, so a failed upload never blocks a delivery. An admin can settle the rest. A driver who
gives up a job before pickup returns it to other drivers; after pickup only an admin can stop it.

Drivers register at `/driver/goods`, reached from their profile.

Vehicle categories are kept in the database. `npm run add-goods-categories` adds the first six, without
prices, to the database in `MONGODB_URI`. Until an admin sets prices, bookings need quotes.

Socket.IO needs `auth: { token }` and sends a `notification` event for each new notification.

### Driver verification

Nobody is verified automatically. A driver adds a licence and a vehicle, submits a document for each, and asks
for verification. An admin approves the documents and then the driver. Only then can the driver publish rides,
and only with an approved vehicle. A new licence number or number plate has to be approved again.

There is no way to sign up as an admin. Set `ADMIN_NAME`, `ADMIN_PHONE`, `ADMIN_PASSWORD` and, if
wanted, `ADMIN_EMAIL` in `server/.env`, run `npm run create-admin`, then remove them.

### Tests

`npm test` starts a temporary MongoDB on your computer and never uses `MONGODB_URI`. The first run downloads
MongoDB (about 630 MB).

## Notes

TypeScript is pinned to 6.0.x because `typescript-eslint` does not support 7.x yet.

## Sign-in

People sign in with an Indian mobile number and a password. Numbers are stored as `+91XXXXXXXXXX`, however they
are typed. Email is optional. The API still accepts an email address at `/auth/login` for older accounts, but the
screens do not offer it. Changing a phone number needs the current password. There is no SMS verification or
password reset yet.

A database made before email became optional needs [one migration](docs/phone-login-migration.md).

Registration, sign-in, sign-out and session renewal use the API, so start the server first. The access token is
kept in memory and the refresh token in an HTTP-only cookie: neither is in browser storage. Open the client at
the address in `CLIENT_URL` (`localhost`, not `127.0.0.1`), or the browser will block the requests.

Home, Explore, search and ride details are open to everyone. Other passenger pages need an account, and pages
under `/driver` need the driver role. [docs/integration-map.md](docs/integration-map.md) lists which screens use
the API and which still use demo data.

## Demo data

Apart from sign-in and the passenger profile, the screens do not call the API yet. `client/src/services/` returns fictional rides built in
`client/src/data/`, and bookings and recent searches are kept in the browser's local storage.
A simulated driver accepts each seat request after about 8 seconds. Clear the site's storage to start again.

To connect the real API, replace the function bodies in `client/src/services/`; hooks and pages stay the same.

## Passenger and driver apps

Both live in the same client and share its components. Passenger pages start at `/` and driver pages at
`/driver`. Each has its own navigation, defined in `client/src/components/navItems.ts`, and each profile
page links to the other side. Driver demo data is kept in local storage under `seatgo-driver`. A simulated passenger asks for seats about
10 seconds after a ride is posted. The two sides are not connected: posted rides do not appear in passenger
search until the client uses the API. Drivers always show as "Not verified" because no documents are checked.
