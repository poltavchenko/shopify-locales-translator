import { useState, type FormEvent } from 'react';
import { requestCode, verifyCode } from '../utils/translate';

export function TranslationAccess({ onSession }: { onSession: (token: string) => void }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setMessage('');
    setPending(true);
    try {
      if (sent) {
        onSession(await verifyCode(email, code));
      } else {
        await requestCode(email);
        setSent(true);
      }
    } catch {
      setMessage(sent ? 'Unable to verify this code. Check it or request a new one.'
        : 'Unable to send a code. Check your email address or contact the project owner.');
    } finally {
      setPending(false);
    }
  }

  const field = 'mt-2 block w-full rounded-md border border-gray-300 bg-white px-3 py-2';
  return (
    <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-lg bg-white p-6 shadow">
      <h3 className="text-lg font-semibold">Sign in to translate</h3>
      <p className="text-sm text-gray-600">
        {sent ? 'If your account exists, check your inbox for a one-time code.'
          : 'Translation is available to approved accounts. This will not create an account.'}
      </p>
      <label className="block">Email address
        <input type="email" autoComplete="email" className={field} required value={email}
          disabled={pending || sent} onChange={event => setEmail(event.target.value)} />
      </label>
      {sent && <label className="block">One-time code
        <input inputMode="numeric" autoComplete="one-time-code" className={field} required
          maxLength={12} pattern="[0-9]{6,12}" value={code} disabled={pending}
          onChange={event => setCode(event.target.value)} />
      </label>}
      {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
      <button type="submit" disabled={pending}
        className="w-full rounded-md bg-indigo-600 px-4 py-2 text-white disabled:opacity-50">
        {pending ? 'Please wait…' : sent ? 'Verify code' : 'Send sign-in code'}
      </button>
      {sent && <button type="button" className="text-sm text-indigo-700" disabled={pending}
        onClick={() => { setCode(''); setMessage(''); setSent(false); }}>Start again</button>}
    </form>
  );
}
