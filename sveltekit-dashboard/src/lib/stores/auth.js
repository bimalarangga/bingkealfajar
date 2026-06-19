import { writable } from 'svelte/store';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';

export const API_BASE_URL = 'https://resident-pry-sitcom.ngrok-free.dev';

const initialAuth = {
    token: null,
    user: null
};

// Create the store
export const auth = writable(initialAuth);

// Load auth from localStorage on browser init
if (browser) {
    const token = localStorage.getItem('token');
    const userJson = localStorage.getItem('user');
    if (token && userJson) {
        try {
            auth.set({
                token,
                user: JSON.parse(userJson)
            });
        } catch (e) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
        }
    }
}

// Auth actions
export const login = (token, user) => {
    if (browser) {
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
    }
    auth.set({ token, user });
};

export const logout = () => {
    if (browser) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        goto('/login');
    }
    auth.set(initialAuth);
};

// API Fetch Helper
export const fetchApi = async (path, options = {}) => {
    let token = null;
    auth.subscribe(state => {
        token = state.token;
    })();

    const headers = {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
        ...(options.headers || {})
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers
    });

    if (response.status === 401) {
        // Unauthorized - trigger logout and redirect
        logout();
        throw new Error('Unauthorized');
    }

    return response;
};
