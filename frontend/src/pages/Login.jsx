import LoginForm from '../components/auth/LoginForm.jsx';

export default function Login() {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Welcome back</h1>
        <LoginForm />
      </div>
    </div>
  );
}
