# Frontend to backend map

Paths start with `/api`. Every client module calls the API. No mock data is left.

| Client module                       | Endpoints                                                                                      |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| `services/auth.service.ts`          | POST `/auth/register/passenger`, `/auth/register/driver`, `/auth/login`, `/auth/logout`, `/auth/refresh` |
| `services/user.service.ts`          | GET, PATCH `/users/me`; GET, PATCH `/users/me/passenger`; POST `/users/me/driver`, `/auth/password` |
| `services/rides.service.ts`         | GET `/rides/search` (`maxFare` and `vehicleType` are optional), `/rides/nearby`, `/rides/:id`    |
| `services/bookings.service.ts`      | GET, POST `/bookings`; GET `/bookings/:code`; POST `/bookings/:code/cancel`                      |
| `services/notifications.service.ts` | GET `/notifications`; POST `/notifications/read`                                               |
| `services/driver.service.ts`        | GET, PATCH `/driver/profile`; GET, POST `/driver/vehicles`; PUT, DELETE `/driver/vehicles/:id`; GET, POST `/driver/rides`; PUT `/driver/rides/:id`; POST `/driver/rides/:id/start`, `complete`, `cancel`; GET `/driver/requests`; POST `/driver/requests/:code/accept`, `reject`, `cancel`; GET `/driver/reviews` |
| `services/admin.service.ts`         | GET `/admin/stats`, `/admin/audit`; GET `/admin/drivers`, `/admin/users`, `/admin/rides`, `/admin/bookings` and one of each; PATCH `/admin/drivers/:id/verification`, `/admin/documents/:id`, `/admin/users/:id/status`; POST `/admin/rides/:id/cancel` |
| `services/live.service.ts`          | Socket.IO event `notification`. Each one reloads the live data on screen, so nothing is polled.  |

`data/places.ts` and `data/routes.ts` hold the towns, distances and suggested fares. They must match `server/src/data/places.ts`.

## Rules added with the integration

- A ride can be edited until it starts. Once someone has asked for a seat, only the seat counts and instructions can change.
- A booking is refused if the fare or departure changed after the passenger opened the ride.
- A driver can cancel an accepted booking until the ride starts.
- A vehicle cannot be deleted while an upcoming or active ride uses it.
- Changing the password signs out every other device.
- An admin can cancel an upcoming or active ride, with a reason. Admin decisions are written to `AuditLog` in the same transaction.

## Still missing

| Topic            | State                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| Files            | No storage. The API takes only `https` links, so the client offers no photo or document upload. Drivers therefore cannot send papers from the app. |
| Writing a review | The API has POST `/bookings/:code/review`. The client has no form.                                  |
| Payments         | Only the `Payment` model exists. Passengers pay the driver directly.                                |
| Complaints       | Only the `Complaint` model exists.                                                                  |
