import type { ComponentType } from 'react'
import type { RouteObject } from 'react-router-dom'
import type { ServiceNavItem } from '@/components/service/ServiceNav'
import type { ServiceName } from '@/config/services'

/** Pages of the newer services, downloaded only by the people who open them. */
type Pages = Record<string, ComponentType>
const load = (module: () => Promise<unknown>, name: string) => async () => ({
  Component: ((await module()) as Pages)[name],
})

/** [path below the layout, name of the page]. The type keeps the names right. */
type PageList<Module> = [path: string, name: keyof Module & string][]

function area<Module>(
  service: ServiceName,
  basePath: string,
  nav: ServiceNavItem[],
  module: () => Promise<Module>,
  pages: PageList<Module>,
  homePath?: string,
): RouteObject {
  return {
    path: basePath,
    // The layout is small, but only these pages need it.
    lazy: async () => {
      const { ServiceLayout } = await import('@/layouts/ServiceLayout')
      return { element: <ServiceLayout service={service} nav={nav} homePath={homePath} /> }
    },
    children: pages.map(([path, name]) =>
      path === '' ? { index: true, lazy: load(module, name) } : { path, lazy: load(module, name) },
    ),
  }
}

export const customerServiceRoutes: RouteObject[] = [
  area(
    'assistance',
    'assistance/provider',
    [
      ['Work', '/assistance/provider'],
      ['Jobs', '/assistance/provider/jobs'],
      ['Vehicles', '/assistance/provider/vehicles'],
      ['Verification', '/assistance/provider/verification'],
      ['Earnings', '/assistance/provider/earnings'],
      ['Profile', '/assistance/provider/profile'],
    ],
    () => import('@/pages/assistance/provider'),
    [
      ['', 'ProviderDashboardPage'],
      ['register', 'ProviderRegisterPage'],
      ['profile', 'ProviderProfilePage'],
      ['verification', 'ProviderVerificationPage'],
      ['vehicles', 'ProviderVehiclesPage'],
      ['vehicles/new', 'ProviderVehiclePage'],
      ['vehicles/:vehicleId', 'ProviderVehiclePage'],
      ['jobs', 'ProviderJobsPage'],
      ['jobs/:code', 'ProviderJobPage'],
      ['earnings', 'ProviderEarningsPage'],
    ],
  ),
  area(
    'assistance',
    'assistance',
    [
      ['Assistance', '/assistance'],
      ['My requests', '/assistance/requests'],
    ],
    () => import('@/pages/assistance'),
    [
      ['', 'AssistanceHomePage'],
      ['new', 'NewAssistancePage'],
      ['requests', 'AssistanceRequestsPage'],
      ['requests/:code', 'AssistanceRequestPage'],
    ],
  ),
  area(
    'rental',
    'rental/operator',
    [
      ['Business', '/rental/operator'],
      ['Bookings', '/rental/operator/bookings'],
      ['Vehicles', '/rental/operator/vehicles'],
      ['Calendar', '/rental/operator/calendar'],
      ['Money', '/rental/operator/finance'],
      ['Verification', '/rental/operator/verification'],
      ['Profile', '/rental/operator/profile'],
    ],
    () => import('@/pages/rental/operator'),
    [
      ['', 'OperatorDashboardPage'],
      ['register', 'OperatorRegisterPage'],
      ['profile', 'OperatorProfilePage'],
      ['verification', 'OperatorVerificationPage'],
      ['vehicles', 'OperatorVehiclesPage'],
      ['vehicles/new', 'OperatorVehiclePage'],
      ['vehicles/:vehicleId', 'OperatorVehiclePage'],
      ['calendar', 'OperatorCalendarPage'],
      ['bookings', 'OperatorBookingsPage'],
      ['bookings/:code', 'OperatorBookingPage'],
      ['finance', 'OperatorFinancePage'],
    ],
  ),
  area(
    'rental',
    'rental',
    [
      ['Rental', '/rental'],
      ['My rentals', '/rental/bookings'],
      ['Verification', '/rental/verification'],
    ],
    () => import('@/pages/rental'),
    [
      ['', 'RentalHomePage'],
      ['search', 'RentalSearchPage'],
      ['vehicles/:vehicleId', 'RentalVehiclePage'],
      ['vehicles/:vehicleId/book', 'BookRentalPage'],
      ['bookings', 'RentalBookingsPage'],
      ['bookings/:code', 'RentalBookingPage'],
      ['bookings/:code/pay', 'RentalPaymentPage'],
      ['verification', 'RenterVerificationPage'],
    ],
  ),
]

export const adminServiceRoutes: RouteObject[] = [
  area(
    'assistance',
    'assistance',
    [
      ['Overview', '/admin/assistance'],
      ['Dispatch', '/admin/assistance/board'],
      ['Requests', '/admin/assistance/requests'],
      ['Providers', '/admin/assistance/providers'],
      ['Complaints', '/admin/assistance/complaints'],
      ['Refunds', '/admin/assistance/refunds'],
      ['Settings', '/admin/assistance/settings'],
      ['Activity', '/admin/assistance/activity'],
    ],
    () => import('@/pages/assistance/admin'),
    [
      ['', 'AssistanceAdminOverviewPage'],
      ['board', 'DispatchBoardPage'],
      ['requests', 'AssistanceAdminRequestsPage'],
      ['requests/:code', 'AssistanceAdminRequestPage'],
      ['providers', 'AssistanceAdminProvidersPage'],
      ['providers/:providerId', 'AssistanceAdminProviderPage'],
      ['complaints', 'AssistanceAdminComplaintsPage'],
      ['refunds', 'AssistanceAdminRefundsPage'],
      ['settings', 'AssistanceAdminServicesPage'],
      ['activity', 'AssistanceAdminActivityPage'],
    ],
    '/admin',
  ),
  area(
    'rental',
    'rentals',
    [
      ['Overview', '/admin/rentals'],
      ['Bookings', '/admin/rentals/bookings'],
      ['Operators', '/admin/rentals/operators'],
      ['Vehicles', '/admin/rentals/vehicles'],
      ['Customers', '/admin/rentals/renters'],
      ['Claims', '/admin/rentals/claims'],
      ['Payments', '/admin/rentals/payments'],
      ['Refunds', '/admin/rentals/refunds'],
      ['Complaints', '/admin/rentals/complaints'],
      ['Settings', '/admin/rentals/settings'],
      ['Activity', '/admin/rentals/activity'],
    ],
    () => import('@/pages/rental/admin'),
    [
      ['', 'RentalAdminOverviewPage'],
      ['operators', 'RentalAdminOperatorsPage'],
      ['operators/:operatorId', 'RentalAdminOperatorPage'],
      ['vehicles', 'RentalAdminVehiclesPage'],
      ['vehicles/:vehicleId', 'RentalAdminVehiclePage'],
      ['renters', 'RentalAdminRentersPage'],
      ['renters/:renterId', 'RentalAdminRenterPage'],
      ['bookings', 'RentalAdminBookingsPage'],
      ['bookings/:code', 'RentalAdminBookingPage'],
      ['claims', 'RentalAdminClaimsPage'],
      ['payments', 'RentalAdminPaymentsPage'],
      ['refunds', 'RentalAdminRefundsPage'],
      ['complaints', 'RentalAdminComplaintsPage'],
      ['settings', 'RentalAdminSettingsPage'],
      ['activity', 'RentalAdminActivityPage'],
    ],
    '/admin',
  ),
]
