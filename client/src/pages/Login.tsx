import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/auth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';

export function Login() {
  const { t } = useTranslation();
  const { login, isAuthed } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthed) {
    navigate('/', { replace: true });
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<{ token: string }>('/auth/login', { username, pin });
      login(data.token);
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-700 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-xl bg-white p-8 shadow-lg"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 rounded-full bg-brand-100 p-3 text-brand-600">
            <Lock size={28} />
          </div>
          <h1 className="text-xl font-bold">{t('app.title')}</h1>
          <p className="text-sm text-gray-500">{t('login.subtitle')}</p>
        </div>

        <label className="mb-1 block text-sm font-medium text-gray-700">
          {t('login.username')}
        </label>
        <Input
          type="text"
          autoFocus
          autoCapitalize="none"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="mb-4"
        />

        <label className="mb-1 block text-sm font-medium text-gray-700">
          {t('login.pin')}
        </label>
        <Input
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          className="text-center text-lg tracking-widest"
        />
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        <Button type="submit" disabled={loading || !pin || !username} className="mt-5 w-full">
          {loading ? <Spinner /> : t('login.submit')}
        </Button>
      </form>
    </div>
  );
}
