<script>
    import { onMount } from 'svelte';
    import { fetchApi } from '$lib/stores/auth';
    import { fade, fly } from 'svelte/transition';
    import { 
        DollarSign, 
        ShoppingBag, 
        Cake, 
        Users, 
        TrendingUp,
        Clock,
        CheckCircle2,
        XCircle
    } from 'lucide-svelte';

    let stats = $state({
        totalRevenue: 0,
        pendingOrders: 0,
        productCount: 0,
        customerCount: 0
    });

    let recentOrders = $state([]);
    let loading = $state(true);
    let errorMessage = $state('');

    const formatRupiah = (value) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(value);
    };

    const loadDashboardData = async () => {
        try {
            loading = true;
            errorMessage = '';

            // Fetch products, orders, and users in parallel
            const [prodRes, orderRes, userRes] = await Promise.all([
                fetchApi('/api/v1/products'),
                fetchApi('/api/v1/orders/admin/list'),
                fetchApi('/api/v1/admin/users')
            ]);

            const prodData = await prodRes.json();
            const orderData = await orderRes.json();
            const userData = await userRes.json();

            if (prodData.success && orderData.success && userData.success) {
                const products = prodData.data || [];
                const orders = orderData.data || [];
                const users = userData.data || [];

                // Calculate statistics
                const revenue = orders
                    .filter(o => o.status === 'completed')
                    .reduce((sum, o) => sum + parseFloat(o.total_amount), 0);

                const pending = orders.filter(o => o.status === 'pending').length;
                const customers = users.filter(u => u.role === 'member').length;

                stats = {
                    totalRevenue: revenue,
                    pendingOrders: pending,
                    productCount: products.length,
                    customerCount: customers
                };

                // Get 5 most recent orders
                recentOrders = orders.slice(0, 5);
            } else {
                throw new Error('Gagal memuat beberapa data dari server.');
            }
        } catch (error) {
            console.error(error);
            errorMessage = 'Gagal memuat data dashboard. Pastikan backend server aktif.';
        } finally {
            loading = false;
        }
    };

    onMount(() => {
        loadDashboardData();
    });
</script>

<svelte:head>
    <title>Dashboard Admin - Bingke Al-Fajar</title>
</svelte:head>

<div class="space-y-8">
    <!-- Welcome Header -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
            <h1 class="text-2xl font-bold tracking-tight text-white">Ringkasan Bisnis</h1>
            <p class="text-slate-400 text-sm mt-1">Pantau performa penjualan Kue Bingke Al-Fajar Anda hari ini.</p>
        </div>
        <button 
            onclick={loadDashboardData}
            class="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold transition-all rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white"
        >
            Segarkan Data
        </button>
    </div>

    {#if loading}
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {#each Array(4) as _}
                <div class="h-32 bg-slate-900/50 border border-slate-800/80 rounded-xl animate-pulse"></div>
            {/each}
        </div>
        <div class="h-96 bg-slate-900/50 border border-slate-800/80 rounded-xl animate-pulse"></div>
    {:else if errorMessage}
        <div in:fade class="p-4 border rounded-lg bg-red-950/20 border-red-900/50 text-red-200">
            <p class="text-sm font-medium">{errorMessage}</p>
            <button 
                onclick={loadDashboardData} 
                class="mt-2 text-xs font-semibold underline text-red-400 hover:text-red-300"
            >
                Coba Lagi
            </button>
        </div>
    {:else}
        <!-- Statistics Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <!-- Revenue -->
            <div 
                in:fly={{ y: 15, duration: 400, delay: 50 }}
                class="p-6 bg-slate-900/40 border border-slate-800/80 rounded-2xl relative overflow-hidden group hover:border-amber-500/30 transition-all duration-300"
            >
                <div class="absolute right-0 bottom-0 w-24 h-24 bg-amber-500/5 rounded-full blur-xl group-hover:bg-amber-500/10 transition-colors"></div>
                <div class="flex items-center justify-between">
                    <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Pendapatan</span>
                    <div class="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                        <DollarSign class="w-5 h-5" />
                    </div>
                </div>
                <div class="mt-4">
                    <h3 class="text-2xl font-bold text-white tracking-tight">{formatRupiah(stats.totalRevenue)}</h3>
                    <p class="text-[10px] text-emerald-400 font-semibold flex items-center gap-1 mt-1">
                        <TrendingUp class="w-3.5 h-3.5" />
                        Dari transaksi selesai
                    </p>
                </div>
            </div>

            <!-- Pending Orders -->
            <div 
                in:fly={{ y: 15, duration: 400, delay: 100 }}
                class="p-6 bg-slate-900/40 border border-slate-800/80 rounded-2xl relative overflow-hidden group hover:border-orange-500/30 transition-all duration-300"
            >
                <div class="absolute right-0 bottom-0 w-24 h-24 bg-orange-500/5 rounded-full blur-xl group-hover:bg-orange-500/10 transition-colors"></div>
                <div class="flex items-center justify-between">
                    <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">Pesanan Baru</span>
                    <div class="p-2 rounded-lg bg-orange-500/10 text-orange-400">
                        <ShoppingBag class="w-5 h-5" />
                    </div>
                </div>
                <div class="mt-4">
                    <h3 class="text-2xl font-bold text-white tracking-tight">{stats.pendingOrders}</h3>
                    <p class="text-[10px] text-slate-400 font-medium flex items-center gap-1 mt-1">
                        <Clock class="w-3.5 h-3.5" />
                        Menunggu diproses kasir
                    </p>
                </div>
            </div>

            <!-- Product Count -->
            <div 
                in:fly={{ y: 15, duration: 400, delay: 150 }}
                class="p-6 bg-slate-900/40 border border-slate-800/80 rounded-2xl relative overflow-hidden group hover:border-amber-500/30 transition-all duration-300"
            >
                <div class="absolute right-0 bottom-0 w-24 h-24 bg-amber-500/5 rounded-full blur-xl group-hover:bg-amber-500/10 transition-colors"></div>
                <div class="flex items-center justify-between">
                    <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">Varian Bingke</span>
                    <div class="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                        <Cake class="w-5 h-5" />
                    </div>
                </div>
                <div class="mt-4">
                    <h3 class="text-2xl font-bold text-white tracking-tight">{stats.productCount}</h3>
                    <p class="text-[10px] text-slate-400 font-medium flex items-center gap-1 mt-1">
                        Terdaftar di menu aktif
                    </p>
                </div>
            </div>

            <!-- Customer Count -->
            <div 
                in:fly={{ y: 15, duration: 400, delay: 200 }}
                class="p-6 bg-slate-900/40 border border-slate-800/80 rounded-2xl relative overflow-hidden group hover:border-orange-500/30 transition-all duration-300"
            >
                <div class="absolute right-0 bottom-0 w-24 h-24 bg-orange-500/5 rounded-full blur-xl group-hover:bg-orange-500/10 transition-colors"></div>
                <div class="flex items-center justify-between">
                    <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">Pelanggan Terdaftar</span>
                    <div class="p-2 rounded-lg bg-orange-500/10 text-orange-400">
                        <Users class="w-5 h-5" />
                    </div>
                </div>
                <div class="mt-4">
                    <h3 class="text-2xl font-bold text-white tracking-tight">{stats.customerCount}</h3>
                    <p class="text-[10px] text-slate-400 font-medium flex items-center gap-1 mt-1">
                        Akun member aktif
                    </p>
                </div>
            </div>
        </div>

        <!-- Recent Transactions -->
        <div 
            in:fly={{ y: 20, duration: 500, delay: 250 }}
            class="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-6 shadow-xl"
        >
            <div class="flex items-center justify-between mb-6">
                <div>
                    <h2 class="text-lg font-bold text-white tracking-tight">Transaksi Terbaru</h2>
                    <p class="text-xs text-slate-400 mt-0.5">Daftar transaksi masuk terakhir pada sistem.</p>
                </div>
                <a 
                    href="/admin/transactions" 
                    class="text-xs font-semibold text-amber-500 hover:text-amber-400 transition-colors"
                >
                    Lihat Semua
                </a>
            </div>

            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="border-b border-slate-800/80 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                            <th class="pb-3 pl-4">No. Transaksi</th>
                            <th class="pb-3">Tanggal</th>
                            <th class="pb-3">Pelanggan</th>
                            <th class="pb-3">Total Belanja</th>
                            <th class="pb-3">Status</th>
                            <th class="pb-3 pr-4 text-right">Aksi</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-800/50 text-sm">
                        {#if recentOrders.length === 0}
                            <tr>
                                <td colspan="6" class="py-8 text-center text-slate-500">
                                    Belum ada transaksi pada sistem.
                                </td>
                            </tr>
                        {:else}
                            {#each recentOrders as order}
                                <tr class="hover:bg-slate-800/20 transition-colors">
                                    <td class="py-4 pl-4 font-mono font-medium text-amber-500">#ORD-{order.id}</td>
                                    <td class="py-4 text-slate-300">
                                        {new Date(order.created_at).toLocaleDateString('id-ID', {
                                            day: 'numeric',
                                            month: 'short',
                                            year: 'numeric',
                                            hour: '2-digit',
                                            minute: '2-digit'
                                        })}
                                    </td>
                                    <td class="py-4 text-white font-medium">{order.customer_name}</td>
                                    <td class="py-4 font-semibold text-slate-200">{formatRupiah(order.total_amount)}</td>
                                    <td class="py-4">
                                        {#if order.status === 'completed'}
                                            <span class="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                                <CheckCircle2 class="w-3.5 h-3.5" />
                                                Selesai
                                            </span>
                                        {:else if order.status === 'processing'}
                                            <span class="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                                <Clock class="w-3.5 h-3.5" />
                                                Diproses
                                            </span>
                                        {:else if order.status === 'pending'}
                                            <span class="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                                <Clock class="w-3.5 h-3.5" />
                                                Pending
                                            </span>
                                        {:else}
                                            <span class="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                                                <XCircle class="w-3.5 h-3.5" />
                                                Batal
                                            </span>
                                        {/if}
                                    </td>
                                    <td class="py-4 pr-4 text-right">
                                        <a 
                                            href="/admin/transactions?id={order.id}" 
                                            class="text-xs font-semibold px-3 py-1.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                                        >
                                            Detail
                                        </a>
                                    </td>
                                </tr>
                            {/each}
                        {/if}
                    </tbody>
                </table>
            </div>
        </div>
    {/if}
</div>
