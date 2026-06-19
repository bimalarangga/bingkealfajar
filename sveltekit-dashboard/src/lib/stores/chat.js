import { writable, get } from 'svelte/store';
import { browser } from '$app/environment';
import { API_BASE_URL } from './auth';

// Helper to synthesize a premium dual-tone chime sound
export function playNotificationSound() {
    if (!browser) return;
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        
        // Chime Note 1: D5
        const osc1 = audioCtx.createOscillator();
        const gain1 = audioCtx.createGain();
        osc1.connect(gain1);
        gain1.connect(audioCtx.destination);
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(587.33, audioCtx.currentTime);
        gain1.gain.setValueAtTime(0, audioCtx.currentTime);
        gain1.gain.linearRampToValueAtTime(0.12, audioCtx.currentTime + 0.05);
        gain1.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);
        osc1.start(audioCtx.currentTime);
        osc1.stop(audioCtx.currentTime + 0.4);
        
        // Chime Note 2: A5 (delayed by 100ms)
        const osc2 = audioCtx.createOscillator();
        const gain2 = audioCtx.createGain();
        osc2.connect(gain2);
        gain2.connect(audioCtx.destination);
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(880.00, audioCtx.currentTime + 0.1);
        gain2.gain.setValueAtTime(0, audioCtx.currentTime + 0.1);
        gain2.gain.linearRampToValueAtTime(0.12, audioCtx.currentTime + 0.15);
        gain2.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6);
        osc2.start(audioCtx.currentTime + 0.1);
        osc2.stop(audioCtx.currentTime + 0.6);
    } catch (e) {
        console.warn('[Audio] Chime blocked or unsupported:', e);
    }
}

// Initial state of the chat store
const initialState = {
    users: [],
    messages: [],
    connectionStatus: 'disconnected',
    unread: false,
    selectedUser: null,
    toasts: []
};

export const chatStore = writable(initialState);

let ws = null;
let reconnectTimer = null;
let activeUser = null;
let activeToken = null;

// Global Toast notification trigger
export function addToast(title, message, onClick) {
    const id = Date.now() + Math.random();
    chatStore.update(state => ({
        ...state,
        toasts: [...state.toasts, { id, title, message, onClick }]
    }));

    // Auto-dismiss after 6 seconds
    setTimeout(() => {
        chatStore.update(state => ({
            ...state,
            toasts: state.toasts.filter(t => t.id !== id)
        }));
    }, 6000);
}

export function dismissToast(id) {
    chatStore.update(state => ({
        ...state,
        toasts: state.toasts.filter(t => t.id !== id)
    }));
}

export function connectChat(user, token) {
    if (!browser || !user || !token) return;
    if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return;

    activeUser = user;
    activeToken = token;

    chatStore.update(state => ({ ...state, connectionStatus: 'connecting' }));

    const wsBaseUrl = API_BASE_URL.replace('http', 'ws');
    const wsUrl = `${wsBaseUrl}/ws/chat?userId=${user.id}&role=${user.role}&token=${encodeURIComponent(token)}`;

    console.log('[Global Chat WS] Connecting to:', wsUrl);
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
        console.log('[Global Chat WS] Connected successfully.');
        chatStore.update(state => ({ ...state, connectionStatus: 'connected' }));
        if (reconnectTimer) {
            clearTimeout(reconnectTimer);
            reconnectTimer = null;
        }
    };

    ws.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);
            console.log('[Global Chat WS] Received event:', data);

            if (data.type === 'connected') {
                // Handshake success
            } else if (data.type === 'chat_users') {
                chatStore.update(state => ({ ...state, users: data.users }));
            } else if (data.type === 'history') {
                chatStore.update(state => ({ ...state, messages: data.messages }));
            } else if (data.type === 'message') {
                const msg = data.message;
                const state = get(chatStore);

                // Determine if we should append to current conversation
                let isCurrentChat = false;
                if (state.selectedUser && 
                    (msg.sender_id === state.selectedUser.id || msg.receiver_id === state.selectedUser.id)) {
                    isCurrentChat = true;
                    // Append if not already present
                    if (!state.messages.some(m => m.id === msg.id)) {
                        chatStore.update(s => ({ ...s, messages: [...s.messages, msg] }));
                    }
                }

                // If message is from a customer, trigger alerts
                if (msg.sender_id !== activeUser.id) {
                    // 1. Play premium chime sound
                    playNotificationSound();

                    // 2. Mark unread badge if we are not actively viewing this sender's chat
                    const onChatPage = window.location.pathname.startsWith('/admin/chat');
                    if (!onChatPage || !isCurrentChat) {
                        chatStore.update(s => ({ ...s, unread: true }));

                        // Find customer details in thread list or create fallback
                        const sender = state.users.find(u => u.id === msg.sender_id) || {
                            name: 'Pelanggan Baru',
                            email: 'Member'
                        };

                        // 3. Show modern visual toast notification
                        addToast(
                            `Pesan Baru dari ${sender.name}`,
                            msg.message,
                            () => {
                                // Click to go to chat page
                                window.location.href = '/admin/chat';
                            }
                        );
                    }
                }

                // Trigger reload of user threads list by sending get_history_with or requesting list
                // (Backend will automatically broadcast the new 'chat_users' list anyway!)
            }
        } catch (e) {
            console.error('[Global Chat WS] Error parsing message:', e);
        }
    };

    ws.onclose = (event) => {
        console.log('[Global Chat WS] Disconnected. Code:', event.code, 'Reason:', event.reason);
        chatStore.update(state => ({ ...state, connectionStatus: 'disconnected' }));
        
        // Auto-reconnect after 4 seconds if session is still active
        if (activeUser && activeToken) {
            reconnectTimer = setTimeout(() => {
                connectChat(activeUser, activeToken);
            }, 4000);
        }
    };

    ws.onerror = (err) => {
        console.error('[Global Chat WS] Socket error:', err);
        chatStore.update(state => ({ ...state, connectionStatus: 'disconnected' }));
    };
}

export function disconnectChat() {
    activeUser = null;
    activeToken = null;
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }
    if (ws) {
        ws.close();
        ws = null;
    }
    chatStore.set(initialState);
}

export function selectUser(user) {
    chatStore.update(state => ({ ...state, selectedUser: user, messages: [] }));
    if (ws && ws.readyState === WebSocket.OPEN && user) {
        ws.send(JSON.stringify({ type: 'get_history_with', userId: user.id }));
    }
}

export function sendChatMessage(receiverId, message) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
            type: 'message',
            receiverId,
            message
        }));
        return true;
    }
    return false;
}

export function clearChatHistory(targetUserId) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
            type: 'clear_chat',
            targetUserId
        }));
        return true;
    }
    return false;
}
