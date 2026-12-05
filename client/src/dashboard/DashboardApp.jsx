// Dashboard entry, mounted at /dashboard/*.
// Sends signed-out visitors to /login, then shows the routes for the user's role
// (traveller, business, guide or admin) inside the shared Shell.

import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import Shell from './components/Shell.jsx'
import { EmptyState, ToastProvider } from './components/ui.jsx'
import NotificationsPage from './pages/NotificationsPage.jsx'
import MessagesPage from './pages/MessagesPage.jsx'
import LiveTrekPage from './pages/LiveTrekPage.jsx'
import TravellerOverview from './pages/traveller/TravellerOverview.jsx'
import TripsPage from './pages/traveller/TripsPage.jsx'
import ItinerariesPage from './pages/traveller/ItinerariesPage.jsx'
import ReviewsPage from './pages/traveller/ReviewsPage.jsx'
import BusinessOverview from './pages/business/BusinessOverview.jsx'
import RequestsPage from './pages/business/RequestsPage.jsx'
import PayoutsPage from './pages/business/PayoutsPage.jsx'
import ServicesPage, { ServiceGate } from './pages/business/ServicesPage.jsx'
import SettingsPage from './pages/business/SettingsPage.jsx'
import TrekkingPage from './pages/business/TrekkingPage.jsx'
import ToursPage from './pages/business/ToursPage.jsx'
import HotelPage from './pages/business/HotelPage.jsx'
import { AssignedTreksPage, GuideOverview, GuideProfilePage, LicencePage } from './pages/guide/GuidePages.jsx'
import ApprovalsPage from './pages/admin/ApprovalsPage.jsx'
import { AdminOverview, PaymentsPage, SosPage, UsersPage } from './pages/admin/AdminPages.jsx'
import './dashboard.css'

function TravellerRoutes() {
  return (
    <Routes>
      <Route index element={<TravellerOverview />} />
      <Route path="trips" element={<TripsPage />} />
      <Route path="itineraries" element={<ItinerariesPage />} />
      <Route path="messages" element={<MessagesPage />} />
      <Route path="live" element={<LiveTrekPage />} />
      <Route path="reviews" element={<ReviewsPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  )
}

function BusinessRoutes() {
  return (
    <Routes>
      <Route index element={<BusinessOverview />} />
      <Route path="requests" element={<RequestsPage />} />
      <Route path="payouts" element={<PayoutsPage />} />
      <Route path="messages" element={<MessagesPage />} />
      <Route
        path="trekking"
        element={
          <ServiceGate service="trekking">
            <TrekkingPage />
          </ServiceGate>
        }
      />
      <Route
        path="tours"
        element={
          <ServiceGate service="tours">
            <ToursPage />
          </ServiceGate>
        }
      />
      <Route
        path="hotel"
        element={
          <ServiceGate service="hotel">
            <HotelPage />
          </ServiceGate>
        }
      />
      <Route path="services" element={<ServicesPage />} />
      <Route path="settings" element={<SettingsPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  )
}

function GuideRoutes() {
  return (
    <Routes>
      <Route index element={<GuideOverview />} />
      <Route path="licence" element={<LicencePage />} />
      <Route path="treks" element={<AssignedTreksPage />} />
      <Route
        path="checkins"
        element={
          <LiveTrekPage
            title="Check-ins"
            description="Record the group's position along the trail. Check-ins work offline and sync later."
            allowShare={false}
          />
        }
      />
      <Route path="messages" element={<MessagesPage />} />
      <Route path="profile" element={<GuideProfilePage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  )
}

function AdminRoutes() {
  return (
    <Routes>
      <Route index element={<AdminOverview />} />
      <Route path="approvals" element={<ApprovalsPage />} />
      <Route path="users" element={<UsersPage />} />
      <Route path="payments" element={<PaymentsPage />} />
      <Route path="sos" element={<SosPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  )
}

function PageNotFound() {
  return (
    <div className="dpage">
      <div className="dpanel">
        <EmptyState icon="search" title="Page Not Found" body="This dashboard page does not exist for your account." />
      </div>
    </div>
  )
}

function DashboardLoading() {
  return (
    <div className="dloading" aria-busy="true">
      <span className="dloading__mark">S</span>
    </div>
  )
}

export default function DashboardApp() {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <DashboardLoading />
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  let routes = <TravellerRoutes />
  if (user.role === 'business') {
    routes = <BusinessRoutes />
  }
  if (user.role === 'guide') {
    routes = <GuideRoutes />
  }
  if (user.role === 'admin') {
    routes = <AdminRoutes />
  }

  return (
    <ToastProvider>
      <Shell user={user}>{routes}</Shell>
    </ToastProvider>
  )
}
