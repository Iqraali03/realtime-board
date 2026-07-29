import { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import Login from './components/Login';
import Signup from './components/Signup';
import BoardList from './components/BoardList';
import BoardDetail from './components/BoardDetail';

function App() {
  const [user, setUser] = useState(null);
  const [showSignup, setShowSignup] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
    }
    setCheckingAuth(false);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  if (checkingAuth) return <p className="text-center mt-10 text-stone-600">Loading...</p>;

  return (
    <div className="min-h-screen bg-stone-100">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold text-green-900">Board</h1>
          {user && (
            <button
              onClick={handleLogout}
              className="bg-stone-200 hover:bg-stone-300 text-stone-800 px-4 py-2 rounded-md text-sm font-medium transition"
            >
              Logout
            </button>
          )}
        </div>

        {user ? (
          <Routes>
            <Route path="/" element={<BoardList />} />
            <Route path="/board/:id" element={<BoardDetail />} />
            <Route path="*" element={<p className="text-stone-500">Page not found. <a href="/" className="text-green-800 underline">Go home</a></p>} />
          </Routes>
        ) : showSignup ? (
          <Signup onSignup={setUser} switchToLogin={() => setShowSignup(false)} />
        ) : (
          <div>
            <Login onLogin={setUser} />
            <p className="text-center mt-4 text-sm text-stone-600">
              Don't have an account?{' '}
              <button
                type="button"
                onClick={() => setShowSignup(true)}
                className="text-green-800 font-medium hover:underline"
              >
                Sign Up
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;