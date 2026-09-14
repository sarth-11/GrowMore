import { Route, Routes } from 'react-router-dom';
import Header from './components/Header';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import CampaignDetail from './pages/CampaignDetail';
import NewCampaign from './pages/NewCampaign';
import NewStartup from './pages/NewStartup';
import StartupPage from './pages/StartupPage';

const protect = (element) => <ProtectedRoute>{element}</ProtectedRoute>;

const App = () => (
  <>
    <Header />
    <main className="container">
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={protect(<Dashboard />)} />
        <Route path="/startups/new" element={protect(<NewStartup />)} />
        <Route path="/startups/:startupId/campaigns/new" element={protect(<NewCampaign />)} />
        <Route path="/startups/:id" element={protect(<StartupPage />)} />
        <Route path="/campaigns/:id" element={protect(<CampaignDetail />)} />
        <Route path="*" element={<p className="state">Page not found.</p>} />
      </Routes>
    </main>
  </>
);

export default App;
