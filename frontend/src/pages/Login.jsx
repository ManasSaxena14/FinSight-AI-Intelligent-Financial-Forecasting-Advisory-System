import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import AuthShell from '../components/AuthShell';
import { Button, Field } from '../components/ui';
import { nudge } from '../lib/motion';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const formRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    const result = await login(email, password);
    setIsLoading(false);
    if (result.success) {
      toast.success('Welcome back');
      setLeaving(true);
    } else {
      setError(result.message);
      nudge(formRef.current);
    }
  };

  return (
    <AuthShell
      leaving={leaving}
      onLeft={() => navigate('/')}
      title="Sign in"
      subtitle="Pick up where you left off."
      footer={<>New to FinSight? <Link to="/register" className="link font-medium">Create an account</Link></>}
    >
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
        <Field label="Email" name="email" type="email" autoComplete="email" required value={email}
          onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required value={password}
          onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        {error && <p role="alert" className="rounded-ctl bg-neg/10 px-3.5 py-2.5 text-[15px] text-neg">{error}</p>}
        <Button type="submit" size="lg" className="w-full" isLoading={isLoading || leaving}>
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}
