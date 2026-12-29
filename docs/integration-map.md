# Frontend to backend map

Paths start with `/api`. "Real" modules call the API. "Mock" modules still use data kept in the browser.

| Client module                       | Function                        | Endpoint                                       | State |
| ----------------------------------- | ------------------------------- | ---------------------------------------------- | ----- |
| `services/auth.service.ts`          | `register`                      | POST `/auth/register/passenger`, `/driver`     | Real  |
|                                     | `login`, `logout`               | POST `/auth/login`, `/auth/logout`             | Real  |
|                                     | `refreshSession`                | POST `/auth/refresh`                           | Real  |
| `services/user.service.ts`          | `becomeDriver`                  | POST `/users/me/driver`, GET `/users/me`       | Real  |
|                                     | `updatePersonalInfo`            | PATCH `/users/me`                              | Real  |
|                                     | `getPassengerProfile`, `updatePassengerProfile` | GET, PATCH `/users/me/passenger`               | Real  |
| `services/health.service.ts`        | `getHealth`                     | GET `/health`                                  | Real  |
| `services/rides.service.ts`         | `searchRides`                   | GET `/rides/search`                            | Mock  |
|                                     | `getRide`                       | GET `/rides/:id`                               | Mock  |
|                                     | `getNearbyRides`                | GET `/rides/nearby?from=`                      | Mock  |
|                                     | `getPopular`, `getDestinations` | none: calculated from `data/rides.ts`          | Local |
| `services/bookings.service.ts`      | `getBookings`, `getBooking`     | GET `/bookings`, `/bookings/:code`             | Mock  |
|                                     | `createBooking`                 | POST `/bookings`                               | Mock  |
|                                     | `cancelBooking`                 | POST `/bookings/:code/cancel`                  | Mock  |
| `services/notifications.service.ts` | `getNotifications`              | GET `/notifications`                           | Mock  |
|                                     | `markNotificationsRead`         | POST `/notifications/read`                     | Mock  |
| `services/driver.service.ts`        | `getProfile`                    | GET `/driver/profile`                          | Mock  |
|                                     | `updateProfile`                 | PATCH `/users/me` (name, phone, photo), PATCH `/driver/profile` (licence) | Mock |
|                                     | `getVehicles`, `saveVehicle`    | GET, POST `/driver/vehicles`, PUT `/:id`       | Mock  |
|                                     | `getRides`, `postRide`          | GET, POST `/driver/rides`                      | Mock  |
|                                     | `changeRide`                    | POST `/driver/rides/:id/start`, `complete`, `cancel` | Mock |
|                                     | `getRequests`                   | GET `/driver/requests`                         | Mock  |
|                                     | `answerRequest`                 | POST `/driver/requests/:code/accept`, `reject` | Mock  |
|                                     | `getReviews`                    | GET `/driver/reviews`                          | Mock  |

## Gaps to settle in later modules

| Topic               | Difference                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| Photos              | The client makes data URLs. The API accepts only `https` links, and there is no file storage yet. |
| Driver documents    | The API has `/driver/documents` and `/driver/verification`. The client has no screen for either.  |
| Verification status | The client type lacks `verificationStatus`, and the card always says "Not verified".              |
| Writing a review    | The API has POST `/bookings/:code/review`. The client has no form.                                |
| Notifications       | The API also sends the kind `account`, which the settings filter has to let through.              |
| Refused requests    | The API returns `cancelled` with `cancelledBy: "driver"`.                                         |
| Passenger details   | The API takes the name and phone for a booking from the account, not from the request.            |
| Driver's phone      | PATCH `/users/me` needs `currentPassword` with a new number. The driver form does not ask for it. |
| Vehicle type        | `Vehicle.type` in the client allows only Sedan and MUV. The API returns all five types.           |
| Live updates        | The server sends only `notification` events. Passengers get none when a ride starts.              |
| Polling             | Bookings are read every 2 to 5 seconds. Socket events should replace most of this.                |
| Driver accounts     | They hold both roles, so drivers can also open the passenger app.                                 |
