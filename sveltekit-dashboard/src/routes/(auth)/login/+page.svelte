<script>
    import { login } from '$lib/stores/auth';
    import { goto } from '$app/navigation';
    import { fade, fly } from 'svelte/transition';
    import { API_BASE_URL } from '$lib/stores/auth';

    let email = $state('');
    let password = $state('');
    let loading = $state(false);
    let errorMessage = $state('');

    const handleLogin = async () => {
        if (!email || !password) {
            errorMessage = 'Email dan password wajib diisi.';
            return;
        }

        loading = true;
        errorMessage = '';

        try {
            const response = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'ngrok-skip-browser-warning': 'true'
                },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Login gagal. Periksa kembali email dan password Anda.');
            }

            // Save token and user info
            login(data.token, data.user);

            // Redirect based on role
            if (data.user.role === 'admin' || data.user.role === 'superadmin') {
                goto('/admin');
            } else if (data.user.role === 'kasir') {
                goto('/kasir');
            } else {
                errorMessage = 'Anda tidak memiliki akses ke Dashboard.';
            }
        } catch (error) {
            errorMessage = error.message || 'Terjadi kesalahan sistem. Coba lagi nanti.';
        } finally {
            loading = false;
        }
    };
</script>

<svelte:head>
    <title>Login - Bingke Al-Fajar</title>
</svelte:head>

<div class="relative flex items-center justify-center min-h-screen overflow-hidden bg-slate-950">
    <!-- Warm baked-bingke gradient backgrounds -->
    <div class="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-amber-600/10 blur-[120px]"></div>
    <div class="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] rounded-full bg-orange-700/10 blur-[150px]"></div>

    <div 
        in:fly={{ y: 20, duration: 800 }} 
        class="w-full max-w-md p-8 mx-4 transition-all duration-300 border rounded-2xl bg-slate-900/40 backdrop-blur-xl border-slate-800/80 shadow-2xl shadow-black/50"
    >
        <!-- Logo and Header -->
        <div class="flex flex-col items-center mb-8 text-center">
            <div class="flex items-center justify-center w-16 h-16 mb-4 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 shadow-lg shadow-orange-600/20">
                <span class="text-3xl font-black text-slate-950">B</span>
            </div>
            <h1 class="text-2xl font-bold tracking-tight text-white">Bingke Al-Fajar</h1>
            <p class="mt-2 text-sm text-slate-400">Dashboard Manajemen & Kasir</p>
        </div>

        <!-- Alert Message -->
        {#if errorMessage}
            <div 
                in:fade
                class="flex items-center p-3 mb-6 border rounded-lg text-sm bg-red-950/40 border-red-900/50 text-red-200"
            >
                <svg class="w-5 h-5 mr-2 text-red-400 flex-shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                </svg>
                <span>{errorMessage}</span>
            </div>
        {/if}

        <!-- Form -->
        <form onsubmit={(e) => { e.preventDefault(); handleLogin(); }} class="space-y-5">
            <div>
                <label for="email" class="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Email Address</label>
                <input 
                    id="email"
                    type="email" 
                    bind:value={email}
                    placeholder="nama@bingke.com" 
                    required
                    class="w-full px-4 py-3 text-sm text-white placeholder-slate-500 transition-all rounded-lg outline-none bg-slate-950/50 border border-slate-800 focus:border-amber-500/80 focus:ring-1 focus:ring-amber-500/30"
                />
            </div>

            <div>
                <label for="password" class="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Password</label>
                <input 
                    id="password"
                    type="password" 
                    bind:value={password}
                    placeholder="••••••••" 
                    required
                    class="w-full px-4 py-3 text-sm text-white placeholder-slate-500 transition-all rounded-lg outline-none bg-slate-950/50 border border-slate-800 focus:border-amber-500/80 focus:ring-1 focus:ring-amber-500/30"
                />
            </div>

            <button 
                type="submit" 
                disabled={loading}
                class="relative flex items-center justify-center w-full px-4 py-3 mt-2 text-sm font-semibold tracking-wide text-slate-950 transition-all duration-200 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-orange-500/10 active:scale-[0.98]"
            >
                {#if loading}
                    <div class="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></div>
                {:else}
                    Masuk ke Dashboard
                {/if}
            </button>
        </form>

        <div class="mt-8 text-center border-t border-slate-800/60 pt-6">
            <span class="text-xs text-slate-500">
                Punya kendala login? Hubungi Superadmin
            </span>
        </div>
    </div>
</div>
