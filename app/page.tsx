'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';

export default function GatePage() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || loading) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() }),
      });

      if (res.ok) {
        router.push('/name');
      } else {
        setError('Wrong code. Try again.');
        setCode('');
        inputRef.current?.focus();
      }
    } catch {
      setError('Connection failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="gate-container">
      <div className="gate-bg" />
      <form className="gate-card" onSubmit={handleSubmit}>
        <div className="gate-icon">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent)' }}>
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h1 className="gate-title">Private Room</h1>
        <p className="gate-subtitle">Enter the code to continue</p>
        <div className="gate-input-group">
          <input
            ref={inputRef}
            type="password"
            className={`gate-input ${error ? 'error' : ''}`}
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError('');
            }}
            placeholder="• • • •"
            autoFocus
            autoComplete="off"
            inputMode="text"
          />
          {error && <p className="gate-error">{error}</p>}
          <button
            type="submit"
            className="gate-btn"
            disabled={!code.trim() || loading}
          >
            {loading ? 'Verifying...' : 'Enter Room'}
          </button>
        </div>
      </form>
    </div>
  );
}
