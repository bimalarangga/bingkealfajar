<script>
    import { onMount } from 'svelte';
    import { fetchApi } from '$lib/stores/auth';
    import { fade, fly, slide } from 'svelte/transition';
    import { flip } from 'svelte/animate';
    import { 
        Search, 
        Clock, 
        Play, 
        CheckCircle, 
        XCircle, 
        MapPin, 
        User, 
        ShoppingBag, 
        AlertCircle
    } from 'lucide-svelte';

    let orders = $state([]);
    let loading = $state(true);
    let errorMessage = $state('');
    let searchQuery = $state('');

    // Action loading indicator
    let actionLoadingId = $state(null);

    // Toast Notification
    let toast = $state({
        show: false,
        message: '',
        type: 'success'
    });

    const showToast = (message, type = 'success') => {
        toast = { show: true, message, type };
        setTimeout(() => {
            toast.show = false;
        }, 3000);
    };

    const loadOrders = async () => {
        try {
            if (orders.length === 0) loading = true;
            errorMessage = '';
            const response = await fetchApi('/api/v1/orders/admin/list');
            const resData = await response.json();

            if (response.ok && resData.success) {
                orders = resData.data || [];
            } else {
                throw new Error(resData.error || 'Gagal memuat antrean pesanan.');
            }
        } catch (error) {
            console.error(error);
            errorMessage = error.message || 'Koneksi ke backend bermasalah.';
        } finally {
            loading = false;
        }
    };

    onMount(() => {
        loadOrders();
        // Set up polling for real-time order updates every 10 seconds
        const interval = setInterval(loadOrders, 10000);
        return () => clearInterval(interval);
    });

    const updateStatus = async (id, newStatus) => {
        try {
            actionLoadingId = id;
            const response = await fetchApi(`/api/v1/orders/${id}/status`, {
                method: 'PUT',
                body: JSON.stringify({ status: newStatus })
            });

            const resData = await response.json();

            if (response.ok && resData.success) {
                showToast(`Status pesanan #${id} berhasil diperbarui menjadi ${newStatus}`, 'success');
                // Update local state to trigger Svelte's reactive animations
                orders = orders.map(o => o.id === id ? { ...o, status: newStatus } : o);
            } else {
                throw new Error(resData.error || 'Gagal memperbarui status.');
            }
        } catch (error) {
            console.error(error);
            showToast(error.message || 'Terjadi kesalahan.', 'error');
        } finally {
            actionLoadingId = null;
        }
    };

    // Filtered orders computed based on search
    let pendingOrders = $derived(
        orders.filter(o => {
            const matchesSearch = 
                o.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                `#ORD-${o.id}`.toLowerCase().includes(searchQuery.toLowerCase()) || 
                o.id.toString().includes(searchQuery);
            return o.status === 'pending' && matchesSearch;
        })
    );

    let processingOrders = $derived(
        orders.filter(o => {
            const matchesSearch = 
                o.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                `#ORD-${o.id}`.toLowerCase().includes(searchQuery.toLowerCase()) || 
                o.id.toString().includes(searchQuery);
            return o.status === 'processing' && matchesSearch;
        })
    );

    const formatRupiah = (value) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(value);
    };
</script>

<svelte:head>
    <title>Antrean Kasir - Bingke Al-Fajar</title>
</svelte:head>

<!-- Toast Message -->
{#if toast.show}
    <div 
        in:fly={{ y: -20, duration: 300 }}
        out:fade
        class="fixed top-20 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-semibold shadow-2xl {toast.type === 'success' ? 'bg-emerald-950/80 border-emerald-800 text-emerald-200' : 'bg-red-950/80 border-red-800 text-red-200'} backdrop-blur-md"
    >
        {#if toast.type === 'success'}
            <CheckCircle class="w-4.5 h-4.5 text-emerald-400" />
        {:else}
            <AlertCircle class="w-4.5 h-4.5 text-red-400" />
        {/if}
        <span>{toast.message}</span>
    </div>
{/if}

<div class="space-y-8">
    <!-- Header with Info & Search -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
            <h1 class="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                Antrean Pesanan Masuk
                <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    Live
                </span>
            </h1>
            <p class="text-slate-400 text-sm mt-1">Kelola dan proses pesanan pelanggan secara langsung di dapur.</p>
        </div>

        <!-- Search input -->
        <div class="relative w-full md:w-80">
            <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
            <input 
                type="text"
                bind:value={searchQuery}
                placeholder="Cari pelanggan / nomor pesanan..."
                class="w-full pl-10 pr-4 py-2 text-sm text-white placeholder-slate-500 bg-slate-900 border border-slate-800 rounded-lg focus:border-amber-500/80 outline-none"
            />
        </div>
    </div>

    <!-- Error State -->
    {#if errorMessage}
        <div in:fade class="p-4 border rounded-lg bg-red-950/20 border-red-900/50 text-red-200">
            <p class="text-sm font-medium">{errorMessage}</p>
        </div>
    {/if}

    {#if loading && orders.length === 0}
        <div class="p-12 flex flex-col items-center justify-center gap-3">
            <div class="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
            <p class="text-slate-400 text-sm font-medium">Memuat antrean pesanan...</p>
        </div>
    {:else}
        <!-- Two Column Kanban Board -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <!-- COLUMN 1: PENDING -->
            <div class="space-y-4">
                <div class="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div class="flex items-center gap-2">
                        <span class="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse"></span>
                        <h2 class="font-bold text-white text-base">Antrean Baru</h2>
                    </div>
                    <span class="text-xs font-bold text-slate-400 px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                        {pendingOrders.length} Pesanan
                    </span>
                </div>

                <div class="space-y-4 min-h-[400px]">
                    {#if pendingOrders.length === 0}
                        <div class="h-48 border border-dashed border-slate-800 rounded-2xl flex flex-col items-center justify-center text-slate-500">
                            <Clock class="w-10 h-10 mb-2 text-slate-650" />
                            <p class="text-sm">Tidak ada antrean pesanan baru.</p>
                        </div>
                    {:else}
                        {#each pendingOrders as order (order.id)}
                            <div 
                                in:fly={{ y: 20, duration: 300 }}
                                out:fade={{ duration: 250 }}
                                class="p-5 bg-slate-900/40 border border-slate-800 hover:border-amber-500/20 rounded-2xl space-y-4 shadow-lg shadow-black/20 group transition-all"
                            >
                                <!-- Card Header -->
                                <div class="flex items-center justify-between">
                                    <div>
                                        <span class="block font-mono text-sm font-bold text-amber-500">#ORD-{order.id}</span>
                                        <div class="flex items-center gap-1.5 mt-1 text-slate-300">
                                            <User class="w-3.5 h-3.5 text-slate-500" />
                                            <span class="text-xs font-semibold">{order.customer_name}</span>
                                        </div>
                                    </div>
                                    <div class="text-right">
                                        <span class="block text-xs text-slate-400">Total Bayar</span>
                                        <span class="block font-bold text-slate-200 mt-0.5">{formatRupiah(order.total_amount)}</span>
                                    </div>
                                </div>

                                <!-- Order Items List -->
                                <div class="p-3 bg-slate-950/35 border border-slate-800/60 rounded-xl divide-y divide-slate-800/40 text-xs">
                                    {#each order.items || [] as item}
                                        <div class="py-2.5 flex items-center justify-between">
                                            <div>
                                                <p class="font-bold text-white text-xs">{item.product_name || `Kue Bingke (ID: ${item.product_id})`}</p>
                                                <p class="text-[10px] text-slate-400 mt-0.5">{item.quantity} Pcs</p>
                                            </div>
                                            <span class="font-semibold text-slate-300">{formatRupiah(item.quantity * item.price)}</span>
                                        </div>
                                    {/each}
                                </div>

                                <!-- Shipping Address -->
                                <div class="flex items-start gap-2 text-xs text-slate-400">
                                    <MapPin class="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                                    <p class="leading-relaxed line-clamp-2">{order.shipping_address || 'Tidak ada alamat kirim.'}</p>
                                </div>

                                <!-- Actions buttons -->
                                <div class="flex items-center gap-2 pt-2 border-t border-slate-800/60">
                                    <button 
                                        disabled={actionLoadingId === order.id}
                                        onclick={() => updateStatus(order.id, 'processing')}
                                        class="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-lg transition-colors shadow-md active:scale-[0.98]"
                                    >
                                        <Play class="w-3.5 h-3.5 fill-slate-950" />
                                        Proses Pesanan
                                    </button>
                                    <button 
                                        disabled={actionLoadingId === order.id}
                                        onclick={() => updateStatus(order.id, 'cancelled')}
                                        class="p-2 text-red-400 hover:text-red-300 hover:bg-red-950/20 border border-slate-800 hover:border-red-900/50 rounded-lg transition-all"
                                        title="Batalkan Pesanan"
                                    >
                                        <XCircle class="w-4.5 h-4.5" />
                                    </button>
                                </div>
                            </div>
                        {/each}
                    {/if}
                </div>
            </div>

            <!-- COLUMN 2: PROCESSING -->
            <div class="space-y-4">
                <div class="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div class="flex items-center gap-2">
                        <span class="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                        <h2 class="font-bold text-white text-base">Sedang Diproses / Dipanggang</h2>
                    </div>
                    <span class="text-xs font-bold text-slate-400 px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                        {processingOrders.length} Pesanan
                    </span>
                </div>

                <div class="space-y-4 min-h-[400px]">
                    {#if processingOrders.length === 0}
                        <div class="h-48 border border-dashed border-slate-800 rounded-2xl flex flex-col items-center justify-center text-slate-500">
                            <ShoppingBag class="w-10 h-10 mb-2 text-slate-650" />
                            <p class="text-sm">Tidak ada pesanan yang sedang diproses.</p>
                        </div>
                    {:else}
                        {#each processingOrders as order (order.id)}
                            <div 
                                in:fly={{ y: 20, duration: 300 }}
                                out:fade={{ duration: 250 }}
                                class="p-5 bg-slate-900/40 border border-slate-800 hover:border-blue-500/20 rounded-2xl space-y-4 shadow-lg shadow-black/20 group transition-all"
                            >
                                <!-- Card Header -->
                                <div class="flex items-center justify-between">
                                    <div>
                                        <span class="block font-mono text-sm font-bold text-blue-400">#ORD-{order.id}</span>
                                        <div class="flex items-center gap-1.5 mt-1 text-slate-300">
                                            <User class="w-3.5 h-3.5 text-slate-500" />
                                            <span class="text-xs font-semibold">{order.customer_name}</span>
                                        </div>
                                    </div>
                                    <div class="text-right">
                                        <span class="block text-xs text-slate-400">Total Bayar</span>
                                        <span class="block font-bold text-slate-200 mt-0.5">{formatRupiah(order.total_amount)}</span>
                                    </div>
                                </div>

                                <!-- Order Items List -->
                                <div class="p-3 bg-slate-950/35 border border-slate-800/60 rounded-xl divide-y divide-slate-800/40 text-xs">
                                    {#each order.items || [] as item}
                                        <div class="py-2.5 flex items-center justify-between">
                                            <div>
                                                <p class="font-bold text-white text-xs">{item.product_name || `Kue Bingke (ID: ${item.product_id})`}</p>
                                                <p class="text-[10px] text-slate-400 mt-0.5">{item.quantity} Pcs</p>
                                            </div>
                                            <span class="font-semibold text-slate-300">{formatRupiah(item.quantity * item.price)}</span>
                                        </div>
                                    {/each}
                                </div>

                                <!-- Shipping Address -->
                                <div class="flex items-start gap-2 text-xs text-slate-400">
                                    <MapPin class="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                                    <p class="leading-relaxed line-clamp-2">{order.shipping_address || 'Tidak ada alamat kirim.'}</p>
                                </div>

                                <!-- Actions buttons -->
                                <div class="flex items-center gap-2 pt-2 border-t border-slate-800/60">
                                    <button 
                                        disabled={actionLoadingId === order.id}
                                        onclick={() => updateStatus(order.id, 'completed')}
                                        class="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold text-slate-950 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 rounded-lg transition-colors shadow-md active:scale-[0.98]"
                                    >
                                        <CheckCircle class="w-3.5 h-3.5" />
                                        Selesai & Kirim
                                    </button>
                                    <button 
                                        disabled={actionLoadingId === order.id}
                                        onclick={() => updateStatus(order.id, 'cancelled')}
                                        class="p-2 text-red-400 hover:text-red-300 hover:bg-red-950/20 border border-slate-800 hover:border-red-900/50 rounded-lg transition-all"
                                        title="Batalkan Pesanan"
                                    >
                                        <XCircle class="w-4.5 h-4.5" />
                                    </button>
                                </div>
                            </div>
                        {/each}
                    {/if}
                </div>
            </div>
        </div>
    {/if}
</div>
