import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, MemoryRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { SANDBOX } from './lib/env.js';

// Real URLs on the website (so each screen is counted); in-memory routing inside sandboxed previews.
const Router = SANDBOX ? MemoryRouter : BrowserRouter;
import './index.css';
import Layout from './components/Layout.jsx';
import { ProfileProvider, useProfile } from './lib/profile.jsx';
import { PageSkeleton, ErrorState } from './components/ui.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Today from './pages/Today.jsx';
import Routine from './pages/Routine.jsx';
import Week from './pages/Week.jsx';
import Explore from './pages/Explore.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import Compare from './pages/Compare.jsx';
import Progress from './pages/Progress.jsx';
import Settings from './pages/Settings.jsx';
import MoreAccurate from './pages/MoreAccurate.jsx';
import Research from './pages/Research.jsx';
import Report from './pages/Report.jsx';

function RequireProfile({ children }) {
  const { profile, error, reload } = useProfile();
  if (profile === undefined) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={reload} title="Could not load your profile" />;
  if (!profile) return <Navigate to="/welcome" replace />;
  return children;
}

function App() {
  return (
    <ProfileProvider>
      <Router>
        <Routes>
          <Route path="/welcome" element={<Onboarding />} />
          <Route element={<Layout />}>
            <Route path="/" element={<RequireProfile><Today /></RequireProfile>} />
            <Route path="/report" element={<RequireProfile><Report /></RequireProfile>} />
            <Route path="/routine" element={<RequireProfile><Routine /></RequireProfile>} />
            <Route path="/week" element={<RequireProfile><Week /></RequireProfile>} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/product/:id" element={<ProductDetail />} />
            <Route path="/compare" element={<Compare />} />
            <Route path="/progress" element={<RequireProfile><Progress /></RequireProfile>} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/more" element={<RequireProfile><MoreAccurate /></RequireProfile>} />
            <Route path="/research" element={<Research />} />
            <Route path="/edit-profile" element={<RequireProfile><Onboarding editing /></RequireProfile>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        {!SANDBOX && <Analytics />}
      </Router>
    </ProfileProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
