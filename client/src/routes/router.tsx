import { createBrowserRouter } from 'react-router-dom'
import { DriverLayout } from '@/layouts/DriverLayout'
import { MainLayout } from '@/layouts/MainLayout'
import { BookingPage } from '@/pages/BookingPage'
import { BecomeDriverPage } from '@/pages/BecomeDriverPage'
import { DashboardPage } from '@/pages/driver/DashboardPage'
import { DriverBookingsPage } from '@/pages/driver/DriverBookingsPage'
import { DriverProfilePage } from '@/pages/driver/DriverProfilePage'
import { DriverRidePage } from '@/pages/driver/DriverRidePage'
import { DriverRidesPage } from '@/pages/driver/DriverRidesPage'
import { EarningsPage } from '@/pages/driver/EarningsPage'
import { PostRidePage } from '@/pages/driver/PostRidePage'
import { VehiclePage } from '@/pages/driver/VehiclePage'
import { ExplorePage } from '@/pages/ExplorePage'
import { HomePage } from '@/pages/HomePage'
import { LoginPage } from '@/pages/LoginPage'
import { MyRidesPage } from '@/pages/MyRidesPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { NotificationsPage } from '@/pages/NotificationsPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { RegisterPage } from '@/pages/RegisterPage'
import { RideDetailsPage } from '@/pages/RideDetailsPage'
import { SearchResultsPage } from '@/pages/SearchResultsPage'
import { RequireRole } from '@/routes/RequireRole'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'explore', element: <ExplorePage /> },
      { path: 'rides', element: <SearchResultsPage /> },
      { path: 'rides/:rideId', element: <RideDetailsPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      {
        element: <RequireRole role="passenger" />,
        children: [
          { path: 'bookings/:bookingId', element: <BookingPage /> },
          { path: 'my-rides', element: <MyRidesPage /> },
          { path: 'notifications', element: <NotificationsPage /> },
          { path: 'profile', element: <ProfilePage /> },
          { path: 'become-driver', element: <BecomeDriverPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/driver',
    // Outside the layout, so its navigation never loads driver data for anyone else.
    element: <RequireRole role="driver" />,
    children: [
      {
        element: <DriverLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'post', element: <PostRidePage /> },
          { path: 'rides', element: <DriverRidesPage /> },
          { path: 'rides/:rideId', element: <DriverRidePage /> },
          { path: 'bookings', element: <DriverBookingsPage /> },
          { path: 'earnings', element: <EarningsPage /> },
          { path: 'profile', element: <DriverProfilePage /> },
          { path: 'vehicles/new', element: <VehiclePage /> },
          { path: 'vehicles/:vehicleId', element: <VehiclePage /> },
          { path: '*', element: <NotFoundPage homePath="/driver" /> },
        ],
      },
    ],
  },
])
