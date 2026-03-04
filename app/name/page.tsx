'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function NamePage() {
    const [name, setName] = useState('');
    const router = useRouter();

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;

        localStorage.setItem('chat_username', trimmed);
        router.push('/chat');
    };

    return (
        <div className="name-container">
            <div className="gate-bg" />
            <form className="name-card" onSubmit={handleSubmit}>
                <div className="name-emoji">👋</div>
                <h1 className="name-title">What should we call you?</h1>
                <input
                    type="text"
                    className="name-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name..."
                    autoFocus
                    maxLength={24}
                    autoComplete="off"
                />
                <button
                    type="submit"
                    className="name-btn"
                    disabled={!name.trim()}
                >
                    Join the Room
                </button>
            </form>
        </div>
    );
}
