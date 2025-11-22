import React, { useState, useEffect } from 'react';
import { AlertCircle, TrendingUp, Database, Activity, LogOut, BarChart3, RefreshCw } from 'lucide-react';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

function App() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authToken, setAuthToken] = useState(null);
  const [activeTab, setActiveTab] = useState('predict');
  
  // Auth states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState('login');
  
  // Prediction states
  const [features, setFeatures] = useState({
    longitude: -122.23,
    latitude: 37.88,
    housing_median_age: 41,
    total_rooms: 880,
    total_bedrooms: 129,
    population: 322,
    households: 126,
    median_income: 8.3252
  });
  const [prediction, setPrediction] = useState(null);
  const [dailyCount, setDailyCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Admin states
  const [metrics, setMetrics] = useState(null);
  const [logs, setLogs] = useState([]);
  const [driftData, setDriftData] = useState(null);
  const [retrainingStatus, setRetrainingStatus] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === 'true') {
      setIsAdmin(true);
    }
    
    const token = localStorage.getItem('auth_token');
    if (token) {
      setAuthToken(token);
      setIsAuthenticated(true);
    }
    
    fetchDailyCount();
  }, []);

  useEffect(() => {
    if (isAuthenticated && isAdmin) {
      fetchAdminData();
      const interval = setInterval(fetchAdminData, 30000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, isAdmin]);

  const fetchDailyCount = async () => {
    try {
      const clientId = getClientId();
      const res = await fetch(`${API_URL}/api/predictions/count/${clientId}`);
      const data = await res.json();
      setDailyCount(data.count);
    } catch (err) {
      console.error('Failed to fetch daily count:', err);
    }
  };

  const fetchAdminData = async () => {
    if (!authToken) return;
    
    try {
      const headers = { 'Authorization': `Bearer ${authToken}` };
      
      const [metricsRes, logsRes, driftRes] = await Promise.all([
        fetch(`${API_URL}/api/admin/metrics`, { headers }),
        fetch(`${API_URL}/api/admin/logs?limit=20`, { headers }),
        fetch(`${API_URL}/api/admin/drift`, { headers })
      ]);
      
      if (metricsRes.ok) setMetrics(await metricsRes.json());
      if (logsRes.ok) setLogs(await logsRes.json());
      if (driftRes.ok) setDriftData(await driftRes.json());
    } catch (err) {
      console.error('Failed to fetch admin data:', err);
    }
  };

  const getClientId = () => {
    let clientId = localStorage.getItem('client_id');
    if (!clientId) {
      clientId = 'client_' + Math.random().toString(36).substr(2, 9);
      localStorage.setItem('client_id', clientId);
    }
    return clientId;
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();
      
      if (!res.ok) throw new Error(data.detail || 'Authentication failed');

      if (authMode === 'login') {
        setAuthToken(data.access_token);
        localStorage.setItem('auth_token', data.access_token);
        setIsAuthenticated(true);
      } else {
        setAuthMode('login');
        setError('Account created! Please login.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setIsAuthenticated(false);
    localStorage.removeItem('auth_token');
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    if (dailyCount >= 2) {
      setError('Daily prediction limit reached (2/day)');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const clientId = getClientId();
      const res = await fetch(`${API_URL}/api/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...features, client_id: clientId })
      });

      const data = await res.json();
      
      if (!res.ok) throw new Error(data.detail || 'Prediction failed');

      setPrediction(data.prediction);
      setDailyCount(prev => prev + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRetrain = async () => {
    if (!authToken) return;
    
    setRetrainingStatus('Retraining model...');
    
    try {
      const res = await fetch(`${API_URL}/api/admin/retrain`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      
      const data = await res.json();
      setRetrainingStatus(data.message || 'Retraining completed');
      fetchAdminData();
    } catch (err) {
      setRetrainingStatus('Retraining failed: ' + err.message);
    }
  };

  const handleFeatureChange = (key, value) => {
    setFeatures(prev => ({ ...prev, [key]: parseFloat(value) || 0 }));
  };

  // Public Prediction Interface
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4">
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-2xl shadow-xl p-8">
            <div className="text-center mb-8">
              <h1 className="text-4xl font-bold text-gray-900 mb-2">California Housing Price Predictor</h1>
              <p className="text-gray-600">Enter property details to predict the median house value</p>
              <div className="mt-4 inline-flex items-center px-4 py-2 bg-blue-50 rounded-lg">
                <Activity className="w-5 h-5 text-blue-600 mr-2" />
                <span className="text-sm font-medium text-blue-900">
                  Predictions today: {dailyCount}/2
                </span>
              </div>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center">
                <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
                <span className="text-red-800">{error}</span>
              </div>
            )}

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.01"
                    value={features.longitude}
                    onChange={(e) => handleFeatureChange('longitude', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Latitude</label>
                  <input
                    type="number"
                    step="0.01"
                    value={features.latitude}
                    onChange={(e) => handleFeatureChange('latitude', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Median Age (years)</label>
                  <input
                    type="number"
                    value={features.housing_median_age}
                    onChange={(e) => handleFeatureChange('housing_median_age', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Total Rooms</label>
                  <input
                    type="number"
                    value={features.total_rooms}
                    onChange={(e) => handleFeatureChange('total_rooms', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Total Bedrooms</label>
                  <input
                    type="number"
                    value={features.total_bedrooms}
                    onChange={(e) => handleFeatureChange('total_bedrooms', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Population</label>
                  <input
                    type="number"
                    value={features.population}
                    onChange={(e) => handleFeatureChange('population', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Households</label>
                  <input
                    type="number"
                    value={features.households}
                    onChange={(e) => handleFeatureChange('households', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Median Income (10k)</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={features.median_income}
                    onChange={(e) => handleFeatureChange('median_income', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>
              </div>

              <button
                onClick={handlePredict}
                disabled={loading || dailyCount >= 2}
                className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center"
              >
                <TrendingUp className="w-5 h-5 mr-2" />
                {loading ? 'Predicting...' : 'Predict House Price'}
              </button>
            </div>

            {prediction !== null && (
              <div className="mt-6 p-6 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Predicted Median House Value</h3>
                <p className="text-3xl font-bold text-green-600">
                  ${(prediction * 100000).toLocaleString()}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Admin Interface
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-800 flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
          <h2 className="text-3xl font-bold text-gray-900 mb-6 text-center">Admin Access</h2>
          
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>
            <button
              onClick={handleAuth}
              disabled={loading}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition disabled:bg-gray-400"
            >
              {loading ? 'Processing...' : authMode === 'login' ? 'Login' : 'Register'}
            </button>
          </div>

          <button
            onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
            className="w-full mt-4 text-blue-600 hover:text-blue-700 text-sm"
          >
            {authMode === 'login' ? 'Need an account? Register' : 'Have an account? Login'}
          </button>
        </div>
      </div>
    );
  }

  // Admin Dashboard
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">MLOps Admin Dashboard</h1>
          <button
            onClick={handleLogout}
            className="flex items-center px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex space-x-4 mb-6">
          <button
            onClick={() => setActiveTab('metrics')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'metrics' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            <BarChart3 className="w-4 h-4 inline mr-2" />
            Metrics
          </button>
          <button
            onClick={() => setActiveTab('drift')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'drift' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Activity className="w-4 h-4 inline mr-2" />
            Drift Monitoring
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'logs' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Database className="w-4 h-4 inline mr-2" />
            Logs
          </button>
        </div>

        {activeTab === 'metrics' && metrics && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-sm font-medium text-gray-600 mb-2">Model RMSE</h3>
                <p className="text-3xl font-bold text-blue-600">{metrics.rmse?.toFixed(4)}</p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-sm font-medium text-gray-600 mb-2">Model R²</h3>
                <p className="text-3xl font-bold text-green-600">{metrics.r2?.toFixed(4)}</p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-sm font-medium text-gray-600 mb-2">Total Predictions</h3>
                <p className="text-3xl font-bold text-purple-600">{metrics.total_predictions}</p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-lg font-semibold mb-4">Model Information</h3>
              <div className="space-y-2 text-sm">
                <p><span className="font-medium">Trained:</span> {new Date(metrics.last_trained).toLocaleString()}</p>
                <p><span className="font-medium">Version:</span> {metrics.model_version}</p>
              </div>
              <button
                onClick={handleRetrain}
                className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Trigger Retraining
              </button>
              {retrainingStatus && (
                <p className="mt-2 text-sm text-gray-600">{retrainingStatus}</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'drift' && driftData && (
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-4">Drift Detection</h3>
            {driftData.drift_detected ? (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center mb-2">
                  <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
                  <span className="font-semibold text-red-900">Drift Detected!</span>
                </div>
                <p className="text-sm text-red-800">KS Statistic: {driftData.ks_statistic?.toFixed(4)}</p>
                <p className="text-sm text-red-800">Features with drift: {driftData.features_with_drift?.join(', ')}</p>
              </div>
            ) : (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center">
                  <Activity className="w-5 h-5 text-green-600 mr-2" />
                  <span className="font-semibold text-green-900">No drift detected</span>
                </div>
              </div>
            )}
            <div className="mt-4">
              <p className="text-sm text-gray-600">Last checked: {new Date(driftData.last_check).toLocaleString()}</p>
            </div>
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-4">Recent Activity Logs</h3>
            <div className="space-y-2">
              {logs.map((log, idx) => (
                <div key={idx} className="p-3 bg-gray-50 rounded border border-gray-200 text-sm">
                  <div className="flex justify-between mb-1">
                    <span className="font-medium text-gray-900">{log.action}</span>
                    <span className="text-gray-500">{new Date(log.timestamp).toLocaleString()}</span>
                  </div>
                  <p className="text-gray-600">Client: {log.client_id}</p>
                  {log.details && <p className="text-gray-500 text-xs mt-1">{JSON.stringify(log.details)}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;