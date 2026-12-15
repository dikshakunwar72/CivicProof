import { Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { IssueDetailPage } from './pages/IssueDetailPage'
import { IssueFeedPage } from './pages/IssueFeedPage'
import { NotFoundPage } from './pages/NotFoundPage'

// URL → page. Pages nested inside <Layout> appear where Layout renders <Outlet />.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<IssueFeedPage />} />
        <Route path="issues/:caseId" element={<IssueDetailPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
