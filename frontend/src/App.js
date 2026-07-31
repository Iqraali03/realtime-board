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
    <div
      className="min-h-screen"
      style={{
        backgroundColor: '#FBF4E8',
        backgroundImage: 'radial-gradient(#DDCBA8 1px, transparent 1px)',
        backgroundSize: '18px 18px',
      }}
    >
      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-2">
          <h1 className="font-serif text-3xl font-medium text-clay-700">Board</h1>
          {user && (
            <button
              onClick={handleLogout}
              className="bg-clay-100 hover:bg-[#D9C6A3] text-[#5B4A32] border border-[#D9C6A3] text-sm font-medium px-4 py-2 rounded-full transition"
            >
              Logout
            </button>
          )}
        </div>
        {user && (
          <p className="text-sm text-[#8A7860] mb-6">This is {user.name}'s space</p>
        )}

        {user ? (
          <Routes>
            <Route path="/" element={<BoardList />} />
            <Route path="/board/:id" element={<BoardDetail />} />
          </Routes>
        ) : showSignup ? (
          <Signup onSignup={setUser} switchToLogin={() => setShowSignup(false)} />
        ) : (
          <div>
            <Login onLogin={setUser} />
            <p className="text-center mt-4 text-sm text-[#8A7860]">
              Don't have an account?{' '}
              <button
                type="button"
                onClick={() => setShowSignup(true)}
                className="text-clay-600 font-medium hover:underline"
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