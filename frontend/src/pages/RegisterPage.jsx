// RegisterPage.jsx — redirects to the combined Login/Register page (register tab)
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const RegisterPage = () => {
  const navigate = useNavigate();
  useEffect(() => {
    navigate('/login', { replace: true, state: { tab: 'register' } });
  }, [navigate]);
  return null;
};

export default RegisterPage;
