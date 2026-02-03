
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const Dashboard: React.FC = () => {
  const { profile, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && profile) {
      switch (profile.role) {
        case 'admin':
          navigate('/admin');
          break;
        case 'coordinator':
          navigate('/coordinator');
          break;
        case 'community':
          navigate('/community');
          break;
        case 'volunteer':
          navigate('/volunteer');
          break;
        case 'resource_manager':
          navigate('/resources');
          break;
        default:
          navigate('/');
      }
    }
  }, [profile, loading, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto mb-4"></div>
        <h2 className="text-xl font-semibold text-slate-800">Authenticating with the Network...</h2>
      </div>
    </div>
  );
};

export default Dashboard;
