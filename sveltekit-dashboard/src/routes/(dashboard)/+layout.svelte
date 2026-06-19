<script>
    import { onMount, onDestroy } from 'svelte';
    import { page } from '$app/stores';
    import { goto } from '$app/navigation';
    import { auth, logout } from '$lib/stores/auth';
    import { chatStore, connectChat, disconnectChat, dismissToast } from '$lib/stores/chat';
    import { fade, fly } from 'svelte/transition';
    import { 
        LayoutDashboard, 
        Package, 
        Receipt, 
        LogOut, 
        User, 
        ShieldAlert,
        Menu,
        X,
        Cake,
        Users,
        MessageSquare,
        BellRing
    } from 'lucide-svelte';

    let { children } = $props();

    let currentUser = $state(null);
    let token = $state(null);
    let loading = $state(true);
    let accessDenied = $state(false);
    let sidebarOpen = $state(false);

    // Global chat state
    let chatState = $state({ unread: false, toasts: [], connectionStatus: 'disconnected' });
    const unsubChat = chatStore.subscribe(state => {
        chatState = state;
    });

    // Subscribe to auth state
    auth.subscribe(state => {
        currentUser = state.user;
        token = state.token;
    });

    onMount(() => {
        // Run auth and route protection check
        if (!token || !currentUser) {
            goto('/login');
            return;
        }

        const path = $page.url.pathname;
        const isAdminRoute = path.startsWith('/admin');
        const isKasirRoute = path.startsWith('/kasir');

        if (isAdminRoute && currentUser.role !== 'admin' && currentUser.role !== 'superadmin') {
            accessDenied = true;
            setTimeout(() => {
                goto('/kasir');
                accessDenied = false;
            }, 3000);
        } else if (isKasirRoute && currentUser.role !== 'kasir') {
            if (currentUser.role !== 'admin' && currentUser.role !== 'superadmin') {
                goto('/login');
            }
        }

        // Connect global WebSocket for admin/superadmin
        if (currentUser.role === 'admin' || currentUser.role === 'superadmin') {
            connectChat(currentUser, token);
        }

        loading = false;
    });

    onDestroy(() => {
        unsubChat();
        disconnectChat();
    });

    // Check path changes for reactive route protection
    $effect(() => {
        const path = $page.url.pathname;
        if (!loading && token && currentUser) {
            if (path.startsWith('/admin') && currentUser.role !== 'admin' && currentUser.role !== 'superadmin') {
                goto('/kasir');
            }
            // Clear unread badge when navigating to chat page
            if (path.startsWith('/admin/chat') && chatState.unread) {
                chatStore.update(s => ({ ...s, unread: false }));
            }
        }
    });

    const toggleSidebar = () => {
        sidebarOpen = !sidebarOpen;
    };
</script>

{#if loading}
    <div class="flex items-center justify-center min-h-screen bg-slate-950 text-slate-200">
        <div class="flex flex-col items-center gap-3">
            <div class="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
            <p class="text-sm font-medium tracking-wide">Memvalidasi Sesi...</p>
        </div>
    </div>
{:else}
    {#if accessDenied}
        <div in:fade class="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-slate-200 px-4 text-center">
            <ShieldAlert class="w-16 h-16 text-red-500 mb-4 animate-bounce" />
            <h1 class="text-2xl font-bold mb-2">Akses Ditolak</h1>
            <p class="text-slate-400 max-w-md">Anda tidak memiliki hak akses untuk halaman Admin. Mengalihkan Anda kembali ke dashboard Kasir...</p>
        </div>
    {:else}
        <div class="min-h-screen bg-slate-950 text-slate-100 flex font-sans">
            <!-- Sidebar Desktop -->
            <aside class="hidden md:flex flex-col w-64 bg-slate-900 border-r border-slate-800/80 shrink-0">
                <!-- Sidebar Header -->
                <div class="h-16 flex items-center px-6 border-b border-slate-800/80 gap-3">
                    <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 font-black">
                        B
                    </div>
                    <div>
                        <h2 class="font-bold text-sm tracking-tight text-white leading-none">Bingke Al-Fajar</h2>
                        <span class="text-[10px] text-amber-500 font-semibold tracking-wider uppercase">Pontianak</span>
                    </div>
                </div>

                <!-- Navigation List -->
                <nav class="flex-1 py-6 px-4 space-y-1.5">
                    {#if currentUser.role === 'admin' || currentUser.role === 'superadmin'}
                        <!-- Admin Nav -->
                        <a 
                            href="/admin" 
                            class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname === '/admin' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'}"
                        >
                            <LayoutDashboard class="w-4 h-4" />
                            Dashboard
                        </a>
                        <a 
                            href="/admin/products" 
                            class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname.startsWith('/admin/products') ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'}"
                        >
                            <Cake class="w-4 h-4" />
                            Kelola Produk
                        </a>
                        <a 
                            href="/admin/transactions" 
                            class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname.startsWith('/admin/transactions') ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'}"
                        >
                            <Receipt class="w-4 h-4" />
                            Semua Transaksi
                        </a>
                        <a 
                            href="/admin/users" 
                            class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname.startsWith('/admin/users') ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'}"
                        >
                            <Users class="w-4 h-4" />
                            Kelola User
                        </a>
                        <a 
                            href="/admin/chat" 
                            class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors relative {$page.url.pathname.startsWith('/admin/chat') ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'}"
                        >
                            <div class="relative">
                                <MessageSquare class="w-4 h-4" />
                                {#if chatState.unread && !$page.url.pathname.startsWith('/admin/chat')}
                                    <span class="absolute -top-1 -right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-slate-900 animate-pulse"></span>
                                {/if}
                            </div>
                            Obrolan
                            {#if chatState.unread && !$page.url.pathname.startsWith('/admin/chat')}
                                <span class="ml-auto inline-flex items-center justify-center w-5 h-5 text-[9px] font-bold bg-red-500 text-white rounded-full animate-bounce">!</span>
                            {/if}
                        </a>
                    {:else if currentUser.role === 'kasir'}
                        <!-- Cashier Nav -->
                        <a 
                            href="/kasir" 
                            class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname === '/kasir' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'}"
                        >
                            <LayoutDashboard class="w-4 h-4" />
                            Antrean Pesanan
                        </a>
                        <a 
                            href="/kasir/orders" 
                            class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname.startsWith('/kasir/orders') ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'}"
                        >
                            <Receipt class="w-4 h-4" />
                            Update Status & POS
                        </a>
                    {/if}

                    <button 
                        onclick={logout}
                        class="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-red-400 hover:bg-red-950/20 hover:text-red-300 border border-transparent transition-colors mt-8"
                    >
                        <LogOut class="w-4 h-4" />
                        Keluar
                    </button>
                </nav>

                <!-- Sidebar Footer User Profile -->
                <div class="p-4 border-t border-slate-800/80 bg-slate-950/40">
                    <div class="flex items-center gap-3">
                        <div class="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center text-slate-300 border border-slate-700">
                            <User class="w-4 h-4" />
                        </div>
                        <div class="min-w-0 flex-1">
                            <p class="text-xs font-semibold text-slate-200 truncate">{currentUser.name}</p>
                            <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30 leading-none mt-1">
                                {currentUser.role}
                            </span>
                        </div>
                    </div>
                </div>
            </aside>

            <!-- Sidebar Mobile Dialog -->
            {#if sidebarOpen}
                <!-- Backdrop -->
                <button 
                    onclick={toggleSidebar} 
                    class="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-sm"
                    aria-label="Close sidebar"
                ></button>

                <div 
                    in:fade={{ duration: 200 }} 
                    class="fixed top-0 bottom-0 left-0 w-64 bg-slate-900 border-r border-slate-800 z-50 flex flex-col md:hidden"
                >
                    <div class="h-16 flex items-center justify-between px-6 border-b border-slate-800/80">
                        <div class="flex items-center gap-3">
                            <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 font-black">
                                B
                            </div>
                            <h2 class="font-bold text-sm tracking-tight text-white">Bingke Al-Fajar</h2>
                        </div>
                        <button onclick={toggleSidebar} class="text-slate-400 hover:text-slate-200">
                            <X class="w-5 h-5" />
                        </button>
                    </div>

                    <nav class="flex-1 py-6 px-4 space-y-1.5">
                        {#if currentUser.role === 'admin' || currentUser.role === 'superadmin'}
                            <a 
                                href="/admin" 
                                onclick={toggleSidebar}
                                class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname === '/admin' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}"
                            >
                                <LayoutDashboard class="w-4 h-4" />
                                Dashboard
                            </a>
                            <a 
                                href="/admin/products" 
                                onclick={toggleSidebar}
                                class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname.startsWith('/admin/products') ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}"
                            >
                                <Cake class="w-4 h-4" />
                                Kelola Produk
                            </a>
                            <a 
                                href="/admin/transactions" 
                                onclick={toggleSidebar}
                                class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname.startsWith('/admin/transactions') ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}"
                            >
                                <Receipt class="w-4 h-4" />
                                Semua Transaksi
                            </a>
                            <a 
                                href="/admin/users" 
                                onclick={toggleSidebar}
                                class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname.startsWith('/admin/users') ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}"
                            >
                                <Users class="w-4 h-4" />
                                Kelola User
                            </a>
                            <a 
                                href="/admin/chat" 
                                onclick={toggleSidebar}
                                class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors relative {$page.url.pathname.startsWith('/admin/chat') ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}"
                            >
                                <div class="relative">
                                    <MessageSquare class="w-4 h-4" />
                                    {#if chatState.unread && !$page.url.pathname.startsWith('/admin/chat')}
                                        <span class="absolute -top-1 -right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-slate-900 animate-pulse"></span>
                                    {/if}
                                </div>
                                Obrolan
                                {#if chatState.unread && !$page.url.pathname.startsWith('/admin/chat')}
                                    <span class="ml-auto inline-flex items-center justify-center w-5 h-5 text-[9px] font-bold bg-red-500 text-white rounded-full animate-bounce">!</span>
                                {/if}
                            </a>
                        {:else if currentUser.role === 'kasir'}
                            <a 
                                href="/kasir" 
                                onclick={toggleSidebar}
                                class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname === '/kasir' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}"
                            >
                                <LayoutDashboard class="w-4 h-4" />
                                Antrean Pesanan
                            </a>
                            <a 
                                href="/kasir/orders" 
                                onclick={toggleSidebar}
                                class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors {$page.url.pathname.startsWith('/kasir/orders') ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}"
                            >
                                <Receipt class="w-4 h-4" />
                                Update Status & POS
                            </a>
                        {/if}

                        <button 
                            onclick={() => { logout(); toggleSidebar(); }}
                            class="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-red-400 hover:bg-red-950/20 hover:text-red-300 transition-colors mt-8"
                        >
                            <LogOut class="w-4 h-4" />
                            Keluar
                        </button>
                    </nav>

                    <div class="p-4 border-t border-slate-800 bg-slate-950/40">
                        <div class="flex items-center gap-3">
                            <div class="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center text-slate-300 border border-slate-700">
                                <User class="w-4 h-4" />
                            </div>
                            <div class="min-w-0 flex-1">
                                <p class="text-xs font-semibold text-slate-200 truncate">{currentUser.name}</p>
                                <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase bg-amber-500/20 text-amber-400 mt-1">
                                    {currentUser.role}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            {/if}

            <!-- Main Content Area -->
            <div class="flex-1 flex flex-col min-w-0">
                <!-- Header -->
                <header class="h-16 border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-30">
                    <div class="flex items-center gap-4">
                        <button 
                            onclick={toggleSidebar}
                            class="md:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                        >
                            <Menu class="w-5 h-5" />
                        </button>
                        <h1 class="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                            {#if currentUser.role === 'admin' || currentUser.role === 'superadmin'}
                                <span class="text-slate-400 font-medium text-sm hidden sm:inline">Panel Admin /</span> 
                            {:else}
                                <span class="text-slate-400 font-medium text-sm hidden sm:inline">Panel Kasir /</span>
                            {/if}
                            {#if $page.url.pathname === '/admin' || $page.url.pathname === '/kasir'}
                                Ringkasan
                            {:else if $page.url.pathname.includes('/products')}
                                Kelola Produk
                            {:else if $page.url.pathname.includes('/transactions') || $page.url.pathname.includes('/orders')}
                                Transaksi
                            {:else if $page.url.pathname.includes('/users')}
                                Kelola User
                            {:else if $page.url.pathname.includes('/chat')}
                                Obrolan Pelanggan
                            {/if}
                        </h1>
                    </div>

                    <div class="flex items-center gap-4">
                        <!-- Role Badge & User Name info in header -->
                        <div class="hidden sm:flex flex-col items-end">
                            <span class="text-xs font-semibold text-slate-200">{currentUser.name}</span>
                            <span class="text-[9px] text-amber-500 font-bold uppercase tracking-wider">{currentUser.role}</span>
                        </div>
                        <div class="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-300 border border-slate-700">
                            <User class="w-4.5 h-4.5" />
                        </div>
                    </div>
                </header>

                <!-- Page Content -->
                <main class="flex-1 p-6 md:p-8 overflow-y-auto max-w-7xl w-full mx-auto">
                    {@render children()}
                </main>
            </div>
        </div>
    {/if}
{/if}

<!-- Global Toast Notification Overlay -->
{#if chatState.toasts.length > 0}
    <div class="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 max-w-sm w-full pointer-events-none">
        {#each chatState.toasts as toast (toast.id)}
            <div 
                in:fly={{ x: 300, duration: 400 }}
                out:fly={{ x: 300, duration: 300 }}
                class="pointer-events-auto bg-slate-900/95 backdrop-blur-xl border border-amber-500/30 rounded-2xl shadow-2xl shadow-amber-900/20 p-4 flex items-start gap-3 cursor-pointer hover:border-amber-500/50 transition-all group"
                onclick={() => { if (toast.onClick) toast.onClick(); dismissToast(toast.id); }}
                role="alert"
            >
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/20">
                    <BellRing class="w-5 h-5 text-slate-950" />
                </div>
                <div class="min-w-0 flex-1">
                    <p class="text-xs font-bold text-amber-400 truncate">{toast.title}</p>
                    <p class="text-[11px] text-slate-300 mt-0.5 line-clamp-2 leading-relaxed">{toast.message}</p>
                </div>
                <button 
                    onclick={(e) => { e.stopPropagation(); dismissToast(toast.id); }} 
                    class="text-slate-500 hover:text-slate-200 shrink-0 p-0.5 rounded transition-colors"
                    aria-label="Tutup notifikasi"
                >
                    <X class="w-3.5 h-3.5" />
                </button>
            </div>
        {/each}
    </div>
{/if}
