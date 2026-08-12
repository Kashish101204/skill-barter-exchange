import RegisterForm from '../components/auth/RegisterForm.jsx';

export default function Register() {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Create your account</h1>
        <RegisterForm />
      </div>
    </div>
  );
}
