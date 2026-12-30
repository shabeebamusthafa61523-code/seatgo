import { createBrowserRouter } from 'react-router-dom'
import { DriverLayout } from '@/layouts/DriverLayout'
import { AppShell } from '@/layouts/AppShell'
import { MainLayout } from '@/layouts/MainLayout'
import { BookingPage } from '@/pages/BookingPage'
import { BecomeDriverPage } from '@/pages/BecomeDriverPage'
import { DashboardPage } from '@/pages/driver/DashboardPage'
import { DriverBookingsPage } from '@/pages/driver/DriverBookingsPage'
import { DriverProfilePage } from '@/pages/driver/DriverProfilePage'
import { DriverRidePage } from '@/pages/driver/DriverRidePage'
import { DriverRidesPage } from '@/pages/driver/DriverRidesPage'
import { EarningsPage } from '@/pages/driver/EarningsPage'
import { EditRidePage } from '@/pages/driver/EditRidePage'
import { GoodsDriverPage } from '@/pages/driver/goods/GoodsDriverPage'
import { GoodsVehiclePage } from '@/pages/driver/goods/GoodsVehiclePage'
import { PostRidePage } from '@/pages/driver/PostRidePage'
import { VehiclePage } from '@/pages/driver/VehiclePage'
import { ExplorePage } from '@/pages/ExplorePage'
import { GoodsBookingPage } from '@/pages/goods/GoodsBookingPage'
import { GoodsBookingsPage } from '@/pages/goods/GoodsBookingsPage'
import { NewGoodsBookingPage } from '@/pages/goods/NewGoodsBookingPage'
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

/** Downloaded only by the few people who use them. */
const adminPage = (name: keyof typeof import('@/pages/admin')) => async () => ({
  Component: (await import('@/pages/admin'))[name],
})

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
          { path: 'goods', element: <GoodsBookingsPage /> },
          { path: 'goods/new', element: <NewGoodsBookingPage /> },
          { path: 'goods/bookings/:bookingId', element: <GoodsBookingPage /> },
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
          { path: 'rides/:rideId/edit', element: <EditRidePage /> },
          { path: 'bookings', element: <DriverBookingsPage /> },
          { path: 'earnings', element: <EarningsPage /> },
          { path: 'notifications', element: <NotificationsPage /> },
          { path: 'profile', element: <DriverProfilePage /> },
          { path: 'vehicles/new', element: <VehiclePage /> },
          { path: 'vehicles/:vehicleId', element: <VehiclePage /> },
          { path: 'goods', element: <GoodsDriverPage /> },
          { path: 'goods/vehicles/new', element: <GoodsVehiclePage /> },
          { path: 'goods/vehicles/:vehicleId', element: <GoodsVehiclePage /> },
          { path: '*', element: <NotFoundPage homePath="/driver" /> },
        ],
      },
    ],
  },
  {
    path: '/admin',
    element: <RequireRole role="admin" />,
    // Shown while the admin pages download on a first visit.
    hydrateFallbackElement: <div className="min-h-dvh bg-canvas" />,
    children: [
      {
        element: <AppShell role="admin" />,
        children: [
          { index: true, lazy: adminPage('AdminOverviewPage') },
          { path: 'drivers', lazy: adminPage('AdminDriversPage') },
          { path: 'drivers/:userId', lazy: adminPage('AdminDriverPage') },
          { path: 'users', lazy: adminPage('AdminUsersPage') },
          { path: 'users/:userId', lazy: adminPage('AdminUserPage') },
          { path: 'rides', lazy: adminPage('AdminRidesPage') },
          { path: 'rides/:rideId', lazy: adminPage('AdminRidePage') },
          { path: 'bookings', lazy: adminPage('AdminBookingsPage') },
          { path: 'bookings/:bookingId', lazy: adminPage('AdminBookingPage') },
          { path: 'activity', lazy: adminPage('AdminActivityPage') },
          { path: 'goods', lazy: adminPage('AdminGoodsPage') },
          { path: 'goods/providers', lazy: adminPage('AdminGoodsProvidersPage') },
          { path: 'goods/providers/:userId', lazy: adminPage('AdminGoodsProviderPage') },
          { path: 'goods/vehicles', lazy: adminPage('AdminGoodsVehiclesPage') },
          { path: 'goods/bookings', lazy: adminPage('AdminGoodsBookingsPage') },
          { path: 'goods/bookings/:bookingId', lazy: adminPage('AdminGoodsBookingPage') },
          { path: 'goods/categories', lazy: adminPage('AdminGoodsCategoriesPage') },
          { path: 'goods/categories/new', lazy: adminPage('AdminGoodsCategoryPage') },
          { path: 'goods/categories/:categoryKey', lazy: adminPage('AdminGoodsCategoryPage') },
          { path: 'goods/complaints', lazy: adminPage('AdminGoodsComplaintsPage') },
          { path: 'goods/activity', lazy: adminPage('AdminGoodsActivityPage') },
          { path: 'notifications', element: <NotificationsPage /> },
          { path: '*', element: <NotFoundPage homePath="/admin" /> },
        ],
      },
    ],
  },
])
