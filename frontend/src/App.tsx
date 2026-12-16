import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import { Layout } from './components/Layout'
import { Loading } from './components/States'
import { DashboardPage } from './pages/DashboardPage'
import { IssueDetailPage } from './pages/IssueDetailPage'
import { IssueFeedPage } from './pages/IssueFeedPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RegisterPage } from './pages/RegisterPage'

// Code splitting: the map library is big, so this page's code is downloaded
// only when someone actually opens it, instead of on every first visit.
const ReportIssuePage = lazy(() => import('./pages/ReportIssuePage').then((m) => ({ default: m.ReportIssuePage })))
// The charts library is big too: only downloaded when someone opens Analytics
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })))
const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })))

// URL → page. Pages nested inside <Layout> appear where Layout renders <Outlet />.
export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<IssueFeedPage />} />
          <Route path="map" element={<MapPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="issues/:caseId" element={<IssueDetailPage />} />
          <Route path="report" element={<RequireAuth><ReportIssuePage /></RequireAuth>} />
          <Route path="dashboard" element={<RequireAuth roles={['authority', 'admin']}><DashboardPage /></RequireAuth>} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
