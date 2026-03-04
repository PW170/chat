'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

interface Message {
    id: string;
    sender_name: string;
    content: string | null;
    image_url: string | null;
    created_at: string;
}

function timeAgo(dateStr: string) {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);

    if (diffMin < 1) return 'now';
    if (diffMin < 60) return `${diffMin}m ago`;

    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;

    const diffDays = Math.floor(diffHr / 24);
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDateSeparator(dateStr: string) {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

    return date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

function shouldShowDateSeparator(current: Message, previous: Message | null): boolean {
    if (!previous) return true;
    const currentDate = new Date(current.created_at).toDateString();
    const prevDate = new Date(previous.created_at).toDateString();
    return currentDate !== prevDate;
}

export default function ChatPage() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [username, setUsername] = useState('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
    const [onlineCount, setOnlineCount] = useState(1);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const messagesContainerRef = useRef<HTMLDivElement>(null);
    const router = useRouter();

    // Load username from localStorage
    useEffect(() => {
        const storedName = localStorage.getItem('chat_username');
        if (!storedName) {
            router.push('/name');
            return;
        }
        setUsername(storedName);
    }, [router]);

    // Scroll to bottom
    const scrollToBottom = useCallback(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, []);

    // Fetch existing messages
    useEffect(() => {
        const fetchMessages = async () => {
            const { data, error } = await supabase
                .from('messages')
                .select('*')
                .order('created_at', { ascending: true })
                .limit(200);

            if (!error && data) {
                setMessages(data);
                setTimeout(scrollToBottom, 100);
            }
        };

        fetchMessages();
    }, [scrollToBottom]);

    // Realtime subscription
    useEffect(() => {
        const channel = supabase
            .channel('messages-realtime')
            .on(
                'postgres_changes',
                { event: 'INSERT', schema: 'public', table: 'messages' },
                (payload) => {
                    const newMsg = payload.new as Message;
                    setMessages((prev) => {
                        // Avoid duplicates
                        if (prev.find((m) => m.id === newMsg.id)) return prev;
                        return [...prev, newMsg];
                    });
                    setTimeout(scrollToBottom, 100);
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [scrollToBottom]);

    // Presence channel for online count
    useEffect(() => {
        if (!username) return;

        const presenceChannel = supabase.channel('online-users', {
            config: { presence: { key: username } },
        });

        presenceChannel
            .on('presence', { event: 'sync' }, () => {
                const state = presenceChannel.presenceState();
                setOnlineCount(Object.keys(state).length);
            })
            .subscribe(async (status) => {
                if (status === 'SUBSCRIBED') {
                    await presenceChannel.track({ user: username, online_at: new Date().toISOString() });
                }
            });

        return () => {
            supabase.removeChannel(presenceChannel);
        };
    }, [username]);

    // Auto-resize textarea
    const handleTextareaInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setNewMessage(e.target.value);
        const textarea = e.target;
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
    };

    // Handle image selection
    const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) return;

        // Validate file size (5MB max)
        if (file.size > 5 * 1024 * 1024) {
            alert('Image must be under 5MB');
            return;
        }

        setImageFile(file);
        const reader = new FileReader();
        reader.onload = (ev) => setImagePreview(ev.target?.result as string);
        reader.readAsDataURL(file);

        // Reset input
        e.target.value = '';
    };

    const removeImage = () => {
        setImageFile(null);
        setImagePreview(null);
    };

    // Send message
    const handleSend = async () => {
        const text = newMessage.trim();
        if (!text && !imageFile) return;
        if (sending) return;

        setSending(true);
        let imageUrl: string | null = null;

        try {
            // Upload image if present
            if (imageFile) {
                const ext = imageFile.name.split('.').pop() || 'jpg';
                const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

                const { error: uploadError } = await supabase.storage
                    .from('chat-images')
                    .upload(fileName, imageFile, {
                        cacheControl: '3600',
                        upsert: false,
                    });

                if (uploadError) {
                    console.error('Upload error:', uploadError);
                } else {
                    const { data: urlData } = supabase.storage
                        .from('chat-images')
                        .getPublicUrl(fileName);
                    imageUrl = urlData.publicUrl;
                }
            }

            // Insert message
            const { error: insertError } = await supabase.from('messages').insert({
                sender_name: username,
                content: text || null,
                image_url: imageUrl,
            });

            if (insertError) {
                console.error('Insert error details:', JSON.stringify(insertError, null, 2));
                alert(`Error sending message: ${insertError.message || 'Unknown error. Did you run the SQL script?'}`);
                return;
            }

            // Clear inputs
            setNewMessage('');
            setImageFile(null);
            setImagePreview(null);

            if (textareaRef.current) {
                textareaRef.current.style.height = 'auto';
            }
        } catch (err) {
            console.error('Send error:', err);
        } finally {
            setSending(false);
        }
    };

    // Handle Enter key
    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    // Logout
    const handleLogout = async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        localStorage.removeItem('chat_username');
        router.push('/');
    };

    if (!username) return null;

    return (
        <div className="chat-wrapper">
            {/* Header */}
            <header className="chat-header">
                <div className="chat-header-left">
                    <div className="chat-header-dot" />
                    <div>
                        <div className="chat-header-title">The Room</div>
                        <div className="chat-header-subtitle">
                            {onlineCount} online
                        </div>
                    </div>
                </div>
                <button
                    className="chat-header-btn"
                    onClick={handleLogout}
                    title="Leave room"
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                </button>
            </header>

            {/* Messages */}
            <div className="chat-messages" ref={messagesContainerRef}>
                {messages.length === 0 ? (
                    <div className="chat-empty">
                        <div className="chat-empty-icon">💬</div>
                        <div className="chat-empty-text">No messages yet</div>
                        <div className="chat-empty-subtext">Be the first to say something!</div>
                    </div>
                ) : (
                    messages.map((msg, i) => {
                        const isMine = msg.sender_name === username;
                        const prevMsg = i > 0 ? messages[i - 1] : null;
                        const showDate = shouldShowDateSeparator(msg, prevMsg);
                        const showSender = !isMine; // Always show sender name for others

                        return (
                            <div key={msg.id}>
                                {showDate && (
                                    <div className="chat-date-separator">
                                        <span>{formatDateSeparator(msg.created_at)}</span>
                                    </div>
                                )}
                                <div className={`msg-group ${isMine ? 'mine' : 'theirs'}`}>
                                    {showSender && (
                                        <div className="msg-sender">{msg.sender_name}</div>
                                    )}
                                    <div className="msg-bubble">
                                        {msg.image_url && (
                                            <img
                                                src={msg.image_url}
                                                alt="Shared image"
                                                loading="lazy"
                                                onClick={() => setLightboxSrc(msg.image_url)}
                                            />
                                        )}
                                        {msg.content && <div>{msg.content}</div>}
                                    </div>
                                    <div className="msg-time">{timeAgo(msg.created_at)}</div>
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Image Preview */}
            {imagePreview && (
                <div className="image-preview-bar">
                    <img
                        src={imagePreview}
                        alt="Preview"
                        className="image-preview-thumb"
                    />
                    <span className="image-preview-name">{imageFile?.name}</span>
                    <button className="image-preview-remove" onClick={removeImage}>
                        ✕
                    </button>
                </div>
            )}

            {/* Input Bar */}
            <div className="chat-input-bar">
                <div className="chat-input-area">
                    <textarea
                        ref={textareaRef}
                        value={newMessage}
                        onChange={handleTextareaInput}
                        onKeyDown={handleKeyDown}
                        placeholder="Message..."
                        rows={1}
                    />
                    <button
                        className="chat-attach-btn"
                        onClick={() => fileInputRef.current?.click()}
                        title="Attach image"
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                            <circle cx="8.5" cy="8.5" r="1.5" />
                            <polyline points="21 15 16 10 5 21" />
                        </svg>
                    </button>
                </div>
                <button
                    className="chat-send-btn"
                    onClick={handleSend}
                    disabled={(!newMessage.trim() && !imageFile) || sending}
                    title="Send message"
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="22" y1="2" x2="11" y2="13" />
                        <polygon points="22 2 15 22 11 13 2 9 22 2" />
                    </svg>
                </button>
            </div>

            {/* Hidden file input */}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                style={{ display: 'none' }}
            />

            {/* Lightbox */}
            {lightboxSrc && (
                <div
                    className="lightbox-overlay"
                    onClick={() => setLightboxSrc(null)}
                >
                    <button
                        className="lightbox-close"
                        onClick={() => setLightboxSrc(null)}
                    >
                        ✕
                    </button>
                    <img src={lightboxSrc} alt="Full size" />
                </div>
            )}
        </div>
    );
}
