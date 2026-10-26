import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Navbar } from './common/Navbar';
import { ModalContent } from './common/ModalContent';
import { Toast } from './common/UIComponents';
import { useAuth } from '../context/AuthContext';

export default function StudentLayout() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [modal, setModal] = useState({ kind: null, data: '' });
  const [toast, setToast] = useState(null);

  const openModal = (kind, data = '') => setModal({ kind, data });
  const closeModal = () => setModal({ kind: null, data: '' });
  const showToast = (text, error = false) => {
    setToast({ text, error });
    window.setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="app-shell">
      <Navbar role="user" currentUser={user} onLogout={logout} />
      <main className="page">
        <Outlet context={{ openModal, showToast }} />
      </main>
      {modal.kind && (
        <ModalContent
          kind={modal.kind}
          data={modal.data}
          close={closeModal}
          showToast={showToast}
          navigate={navigate}
        />
      )}
      {toast && <Toast text={toast.text} error={toast.error} />}
    </div>
  );
}
