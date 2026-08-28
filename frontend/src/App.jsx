import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import CandidateDashboard from './pages/CandidateDashboard';
import HRDashboard from './pages/HRDashboard';
import './index.css';

const ProtectedRoute = ({ children, roleRequired }) => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  if (!token) return <Navigate to="/login" />;
  if (roleRequired && user.role !== roleRequired) {
    return <Navigate to={user.role === 'HR' ? "/hr" : "/candidate"} />;
  }

  return children;
};

function App() {
  return (
    <Router>
      <div className="app-wrapper">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route 
            path="/candidate/*" 
            element={
              <ProtectedRoute roleRequired="CANDIDATE">
                <CandidateDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/hr/*" 
            element={
              <ProtectedRoute roleRequired="HR">
                <HRDashboard />
              </ProtectedRoute>
            } 
          />
          <Route path="/" element={<Navigate to="/login" />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
