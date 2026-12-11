import { useState } from 'react';
import './App.css';
import Hi from './Components/sign page';
import NeedyDashboard from './Components/NeedyDashboard';
import VolunteerDashboard from './Components/VolunteerDashboard';
import SafeChat from './Components/SafeChat';
import AdminDashboard from './Components/AdminDashboard';

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [activeChatRequest, setActiveChatRequest] = useState(null);

  const handleAuthSuccess = (userData) => {
    if (userData?.token) {
      localStorage.setItem('auth_token', userData.token);
    }
    setActiveChatRequest(null);
    setCurrentUser(userData?.user || userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    setActiveChatRequest(null);
    setCurrentUser(null);
  };

  const handleOpenChat = (request) => {
    if (!request) return;
    if (request.status === 'in_progress' || request.status === 'accepted') {
      setActiveChatRequest(request);
    }
  };

  const handleBackFromChat = () => {
    setActiveChatRequest(null);
  };

  const handleOpenTempAdmin = () => {
    setActiveChatRequest(null);
    setCurrentUser({
      fullName: 'أدمن تجريبي',
      email: 'admin@example.com',
      role: 'أدمن'
    });
  };

  let activeView;

  if (!currentUser) {
    activeView = <Hi onAuthSuccess={handleAuthSuccess} />;
  } else if (activeChatRequest) {
    activeView = (
      <SafeChat
        request={activeChatRequest}
        currentUser={currentUser}
        onBack={handleBackFromChat}
      />
    );
  } else if (currentUser.role === 'أدمن' || currentUser.role === 'admin') {
    activeView = <AdminDashboard user={currentUser} onLogout={handleLogout} />;
  } else if (currentUser.role === 'متطوع') {
    activeView = (
      <VolunteerDashboard
        user={currentUser}
        onLogout={handleLogout}
        onOpenChat={handleOpenChat}
      />
    );
  } else {
    activeView = (
      <NeedyDashboard
        user={currentUser}
        onLogout={handleLogout}
        onOpenChat={handleOpenChat}
      />
    );
  }

  return (
    <>
      {activeView}

      {/* زر تجريبي مؤقت لفتح لوحة الأدمن أثناء التطوير فقط */}
      <button
        type="button"
        onClick={handleOpenTempAdmin}
        className="fixed bottom-4 left-4 z-50 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-lg transition"
      >
        فتح لوحة الأدمن
      </button>
    </>
  );
}

export default App;
