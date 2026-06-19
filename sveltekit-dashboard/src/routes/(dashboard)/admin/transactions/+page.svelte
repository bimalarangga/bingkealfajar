<script>
    import { onMount } from 'svelte';
    import { page } from '$app/stores';
    import { fetchApi } from '$lib/stores/auth';
    import { fade, fly } from 'svelte/transition';
    import { 
        Search, 
        Filter, 
        X, 
        Receipt, 
        Calendar, 
        MapPin, 
        User,
        CheckCircle2,
        Clock,
        XCircle,
        AlertCircle,
        CheckCircle
    } from 'lucide-svelte';

    let orders = $state([]);
    let loading = $state(true);
    let errorMessage = $state('');

    // Filters
    let searchQuery = $state('');
    let statusFilter = $state('all');

    // Modal State
    let selectedOrder = $state(null);
    let isModalOpen = $state(false);
    let updateStatusLoading = $state(false);

    // Toast Notification
    let toast = $state({
        show: false,
        message: '',
        type: 'success'
    });

    // Derived filtered orders (replaces $effect + applyFilters)
    let filteredOrders = $derived(
        orders.filter(order => {
            const matchesSearch = 
                order.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                `#ORD-${order.id}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
                order.id.toString().includes(searchQuery);
            const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
            return matchesSearch && matchesStatus;
        })
    );

    const showToast = (message, type = 'success') => {
        toast = { show: true, message, type };
        setTimeout(() => {
            toast.show = false;
        }, 3000);
    };

    const loadOrders = async () => {
        try {
            loading = true;
            errorMessage = '';
            const response = await fetchApi('/api/v1/orders/admin/list');
            const resData = await response.json();

            if (response.ok && resData.success) {
                orders = resData.data || [];
                
                // If there's an ID in search query (redirected from dashboard), auto-open it
                const autoOpenId = $page.url.searchParams.get('id');
                if (autoOpenId) {
                    const orderToOpen = orders.find(o => o.id.toString() === autoOpenId);
                    if (orderToOpen) {
                        openDetails(orderToOpen);
                    }
                }
            } else {
                throw new Error(resData.error || 'Gagal memuat daftar transaksi.');
            }
        } catch (error) {
            console.error(error);
            errorMessage = error.message || 'Terjadi kesalahan sistem saat memuat data.';
        } finally {
            loading = false;
        }
    };

    onMount(() => {
        loadOrders();
    });

    const openDetails = (order) => {
        selectedOrder = order;
        isModalOpen = true;
    };

    const closeDetails = () => {
        selectedOrder = null;
        isModalOpen = false;
    };

    const handleUpdateStatus = async (status) => {
        if (!selectedOrder) return;
        
        try {
            updateStatusLoading = true;
            const response = await fetchApi(`/api/v1/orders/${selectedOrder.id}/status`, {
                method: 'PUT',
                body: JSON.stringify({ status })
            });

            const resData = await response.json();

            if (response.ok && resData.success) {
                showToast(`Status pesanan #${selectedOrder.id} diperbarui menjadi ${status}`, 'success');
                // Update local state
                selectedOrder = { ...selectedOrder, status };
                orders = orders.map(o => o.id === selectedOrder.id ? { ...o, status } : o);
            } else {
                throw new Error(resData.error || 'Gagal memperbarui status.');
            }
        } catch (error) {
            console.error(error);
            showToast(error.message || 'Terjadi kesalahan.', 'error');
        } finally {
            updateStatusLoading = false;
        }
    };

    const formatRupiah = (value) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(value);
    };
</script>

<svelte:head>
    <title>Semua Transaksi - Admin Bingke Al-Fajar</title>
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
    <!-- Header -->
    <div>
        <h1 class="text-2xl font-bold tracking-tight text-white">Semua Transaksi</h1>
        <p class="text-slate-400 text-sm mt-1">Kelola status, filter pesanan masuk, dan pantau histori belanja pelanggan.</p>
    </div>

    <!-- Filters Toolbar -->
    <div class="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
        <!-- Search bar -->
        <div class="relative flex-1 max-w-md">
            <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
            <input 
                type="text"
                bind:value={searchQuery}
                placeholder="Cari pelanggan atau nomor transaksi..."
                class="w-full pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 bg-slate-900/60 border border-slate-800 rounded-lg focus:border-amber-500/80 outline-none focus:ring-1 focus:ring-amber-500/20"
            />
        </div>

        <!-- Dropdown status -->
        <div class="flex items-center gap-3">
            <span class="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 shrink-0">
                <Filter class="w-4 h-4 text-slate-500" />
                Filter Status:
            </span>
            <select
                bind:value={statusFilter}
                class="px-3 py-2 text-sm text-white bg-slate-900 border border-slate-800 rounded-lg focus:border-amber-500/80 outline-none"
            >
                <option value="all">Semua Status</option>
                <option value="pending">Pending</option>
                <option value="processed">Diproses</option>
                <option value="completed">Selesai</option>
                <option value="failed">Gagal</option>
            </select>
        </div>
    </div>

    <!-- Table Container -->
    <div class="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl">
        {#if loading}
            <div class="p-12 flex flex-col items-center justify-center gap-3">
                <div class="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
                <p class="text-slate-400 text-sm font-medium">Memuat daftar transaksi...</p>
            </div>
        {:else if errorMessage}
            <div class="p-6 border rounded-lg bg-red-950/20 border-red-900/50 text-red-200 m-4">
                <p class="text-sm font-medium">{errorMessage}</p>
            </div>
        {:else}
            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="border-b border-slate-800/80 text-[10px] uppercase tracking-wider text-slate-400 font-semibold bg-slate-950/20">
                            <th class="py-4 pl-6">No. Transaksi</th>
                            <th class="py-4">Tanggal</th>
                            <th class="py-4">Pelanggan</th>
                            <th class="py-4">Total Belanja</th>
                            <th class="py-4">Status</th>
                            <th class="py-4 pr-6 text-right">Detail</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-800/40 text-sm">
                        {#if filteredOrders.length === 0}
                            <tr>
                                <td colspan="6" class="py-12 text-center text-slate-500">
                                    <Receipt class="w-12 h-12 mx-auto mb-3 opacity-20 text-slate-400" />
                                    Tidak ada transaksi yang cocok dengan filter.
                                </td>
                            </tr>
                        {:else}
                            {#each filteredOrders as order}
                                <tr class="hover:bg-slate-800/10 transition-colors">
                                    <td class="py-4 pl-6 font-mono font-medium text-amber-500">#ORD-{order.id}</td>
                                    <td class="py-4 text-slate-300">
                                        {new Date(order.created_at).toLocaleDateString('id-ID', {
                                            day: 'numeric',
                                            month: 'short',
                                            year: 'numeric',
                                            hour: '2-digit',
                                            minute: '2-digit'
                                        })}
                                    </td>
                                    <td class="py-4 font-semibold text-white">{order.customer_name}</td>
                                    <td class="py-4 font-bold text-slate-200">{formatRupiah(order.total_amount)}</td>
                                    <td class="py-4">
                                        {#if order.status === 'completed'}
                                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 animate-pulse">
                                                <CheckCircle2 class="w-3.5 h-3.5" />
                                                Selesai
                                            </span>
                                        {:else if order.status === 'processed' || order.status === 'processing'}
                                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                                <Clock class="w-3.5 h-3.5" />
                                                Diproses
                                            </span>
                                        {:else if order.status === 'pending'}
                                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                                <Clock class="w-3.5 h-3.5" />
                                                Pending
                                            </span>
                                        {:else if order.status === 'failed' || order.status === 'cancelled'}
                                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                                                <XCircle class="w-3.5 h-3.5" />
                                                {order.status === 'failed' ? 'Gagal' : 'Batal'}
                                            </span>
                                        {:else}
                                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">
                                                <AlertCircle class="w-3.5 h-3.5" />
                                                {order.status}
                                            </span>
                                        {/if}
                                    </td>
                                    <td class="py-4 pr-6 text-right">
                                        <button 
                                            onclick={() => openDetails(order)}
                                            class="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                                        >
                                            Periksa
                                        </button>
                                    </td>
                                </tr>
                            {/each}
                        {/if}
                    </tbody>
                </table>
            </div>
        {/if}
    </div>

    <!-- Modal Transaction Detail -->
    {#if isModalOpen && selectedOrder}
        <!-- Backdrop -->
        <button 
            onclick={closeDetails} 
            class="fixed inset-0 bg-black/70 z-40 backdrop-blur-sm"
            aria-label="Close modal"
        ></button>

        <!-- Dialog Container -->
        <div 
            in:fly={{ y: 20, duration: 300 }}
            class="fixed inset-x-4 top-[8%] max-w-2xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 z-50 shadow-2xl text-slate-200"
        >
            <!-- Header -->
            <div class="flex items-center justify-between mb-6 pb-4 border-b border-slate-800">
                <div>
                    <h3 class="text-lg font-bold text-white font-mono flex items-center gap-2">
                        <Receipt class="w-5 h-5 text-amber-500" />
                        Detail Transaksi #ORD-{selectedOrder.id}
                    </h3>
                    <p class="text-xs text-slate-400 mt-1">Midtrans Snap: <span class="font-mono text-slate-300">{selectedOrder.snap_token || 'Tidak Ada'}</span></p>
                </div>
                <button onclick={closeDetails} class="text-slate-400 hover:text-slate-200">
                    <X class="w-5 h-5" />
                </button>
            </div>

            <!-- Content Grid -->
            <div class="space-y-6">
                <!-- Meta Info Grid -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <!-- Customer Details -->
                    <div class="p-4 rounded-xl bg-slate-950/40 border border-slate-800/60 flex items-start gap-3">
                        <User class="w-4.5 h-4.5 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                            <span class="block font-bold text-slate-400 uppercase tracking-wider mb-1">Informasi Pelanggan</span>
                            <span class="block text-sm font-semibold text-white">{selectedOrder.customer_name}</span>
                            <span class="block text-slate-400 mt-0.5">User ID: {selectedOrder.user_id}</span>
                        </div>
                    </div>

                    <!-- Date & Status -->
                    <div class="p-4 rounded-xl bg-slate-950/40 border border-slate-800/60 flex items-start gap-3">
                        <Calendar class="w-4.5 h-4.5 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                            <span class="block font-bold text-slate-400 uppercase tracking-wider mb-1">Informasi Waktu</span>
                            <span class="block text-sm font-semibold text-white">
                                {new Date(selectedOrder.created_at).toLocaleDateString('id-ID', {
                                    day: 'numeric',
                                    month: 'long',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                })}
                            </span>
                            <span class="block text-slate-400 mt-0.5">Status Aktif: <strong class="text-amber-500 uppercase">{selectedOrder.status}</strong></span>
                        </div>
                    </div>

                    <!-- Shipping Address -->
                    <div class="md:col-span-2 p-4 rounded-xl bg-slate-950/40 border border-slate-800/60 flex items-start gap-3">
                        <MapPin class="w-4.5 h-4.5 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                            <span class="block font-bold text-slate-400 uppercase tracking-wider mb-1">Alamat Pengiriman</span>
                            <p class="text-slate-300 text-xs leading-relaxed">{selectedOrder.shipping_address || 'Tidak ada alamat.'}</p>
                        </div>
                    </div>
                </div>

                <!-- Order Items list -->
                <div class="space-y-3">
                    <h4 class="text-xs font-bold text-slate-400 uppercase tracking-wider">Item Kue Yang Dibeli</h4>
                    <div class="max-h-36 overflow-y-auto divide-y divide-slate-800/60 border border-slate-800/60 rounded-xl bg-slate-950/20 px-4">
                        {#if !selectedOrder.items || selectedOrder.items.length === 0}
                            <p class="py-4 text-center text-slate-500 text-xs">Tidak ada detail item.</p>
                        {:else}
                            {#each selectedOrder.items as item}
                                <div class="py-3 flex items-center justify-between text-xs">
                                    <div>
                                        <p class="font-bold text-white text-sm">{item.product_name || `Kue Bingke (ID: ${item.product_id})`}</p>
                                        <p class="text-slate-400 mt-0.5">Jumlah: {item.quantity} x {formatRupiah(item.price)}</p>
                                    </div>
                                    <span class="font-bold text-slate-200 text-sm">{formatRupiah(item.quantity * item.price)}</span>
                                </div>
                            {/each}
                        {/if}
                    </div>
                </div>

                <!-- Total Amount Summary -->
                <div class="flex items-center justify-between p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
                    <span class="text-sm font-bold text-slate-300">Total Pembayaran</span>
                    <span class="text-lg font-black text-amber-400">{formatRupiah(selectedOrder.total_amount)}</span>
                </div>
            </div>

            <!-- Footer Actions for updating status -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-8 pt-4 border-t border-slate-800">
                <div class="flex flex-col">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Perbarui Status</span>
                    <div class="flex flex-wrap gap-1.5">
                        <button 
                            disabled={updateStatusLoading || selectedOrder.status === 'processed'}
                            onclick={() => handleUpdateStatus('processed')}
                            class="px-2.5 py-1.5 text-xs font-semibold rounded bg-blue-950 text-blue-300 border border-blue-900/50 hover:bg-blue-900/40 disabled:opacity-50 transition-colors"
                        >
                            Proses Pesanan
                        </button>
                        <button 
                            disabled={updateStatusLoading || selectedOrder.status === 'completed'}
                            onclick={() => handleUpdateStatus('completed')}
                            class="px-2.5 py-1.5 text-xs font-semibold rounded bg-emerald-950 text-emerald-300 border border-emerald-900/50 hover:bg-emerald-900/40 disabled:opacity-50 transition-colors"
                        >
                            Selesaikan Pesanan
                        </button>
                        <button 
                            disabled={updateStatusLoading || selectedOrder.status === 'failed'}
                            onclick={() => handleUpdateStatus('failed')}
                            class="px-2.5 py-1.5 text-xs font-semibold rounded bg-red-950 text-red-300 border border-red-900/50 hover:bg-red-900/40 disabled:opacity-50 transition-colors"
                        >
                            Tandai Gagal
                        </button>
                    </div>
                </div>

                <button 
                    onclick={closeDetails}
                    class="px-4 py-2 text-sm font-semibold rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                >
                    Tutup
                </button>
            </div>
        </div>
    {/if}
</div>
