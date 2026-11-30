import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import AuthShell from '../components/AuthShell';
import { Button, Field } from '../components/ui';
import { nudge } from '../lib/motion';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();
  const formRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Use at least 6 characters for your password.');
      return;
    }
    setIsLoading(true);
    const result = await register(name, email, password);
    setIsLoading(false);
    if (result.success) {
      toast.success('Account created');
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
      title="Create your account"
      subtitle="Free to start. Your data stays yours."
      footer={<>Already have an account? <Link to="/login" className="link font-medium">Sign in</Link></>}
    >
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
        <Field label="Name" name="name" autoComplete="name" required minLength={2} maxLength={50} value={name}
          onChange={(e) => setName(e.target.value)} placeholder="Your name" />
        <Field label="Email" name="email" type="email" autoComplete="email" required value={email}
          onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        <Field label="Password" name="password" type="password" autoComplete="new-password" required value={password}
          onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
        {error && <p role="alert" className="rounded-ctl bg-neg/10 px-3.5 py-2.5 text-[15px] text-neg">{error}</p>}
        <Button type="submit" size="lg" className="w-full" isLoading={isLoading || leaving}>
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
