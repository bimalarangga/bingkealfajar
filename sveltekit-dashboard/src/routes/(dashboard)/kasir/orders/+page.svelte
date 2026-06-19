<script>
    import { onMount } from 'svelte';
    import { fetchApi } from '$lib/stores/auth';
    import { fade, fly, slide } from 'svelte/transition';
    import { 
        ShoppingBag, 
        Plus, 
        Minus, 
        Trash2, 
        User, 
        MapPin, 
        Phone, 
        Mail, 
        CreditCard,
        CheckCircle,
        AlertCircle,
        History,
        CheckCircle2,
        XCircle
    } from 'lucide-svelte';

    let products = $state([]);
    let pastOrders = $state([]);
    let loading = $state(true);
    let productsLoading = $state(false);
    let checkoutLoading = $state(false);
    let activeTab = $state('pos'); // 'pos' | 'history'

    // POS Cart State
    let cart = $state([]);
    let customerName = $state('');
    let customerEmail = $state('');
    let customerPhone = $state('');
    let shippingAddress = $state('');

    // Notification State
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

    const loadProducts = async () => {
        try {
            productsLoading = true;
            const response = await fetchApi('/api/v1/products');
            const data = await response.json();
            if (response.ok && data.success) {
                products = data.data || [];
            }
        } catch (error) {
            console.error(error);
            showToast('Gagal memuat daftar kue.', 'error');
        } finally {
            productsLoading = false;
        }
    };

    const loadPastOrders = async () => {
        try {
            const response = await fetchApi('/api/v1/orders/admin/list');
            const data = await response.json();
            if (response.ok && data.success) {
                // Show completed or cancelled orders for cashier history
                pastOrders = data.data.filter(o => o.status === 'completed' || o.status === 'cancelled') || [];
            }
        } catch (error) {
            console.error(error);
        }
    };

    onMount(async () => {
        loading = true;
        await Promise.all([loadProducts(), loadPastOrders()]);
        loading = false;
    });

    const addToCart = (product) => {
        if (product.stock <= 0) {
            showToast('Stok kue habis!', 'error');
            return;
        }

        const existingItem = cart.find(item => item.id === product.id);
        
        if (existingItem) {
            if (existingItem.quantity >= product.stock) {
                showToast('Tidak bisa menambah lebih dari stok yang tersedia.', 'error');
                return;
            }
            cart = cart.map(item => 
                item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
            );
        } else {
            cart = [...cart, {
                id: product.id,
                name: product.name,
                price: parseFloat(product.price),
                image_url: product.image_url,
                stock: product.stock,
                quantity: 1
            }];
        }
        showToast(`Menambahkan ${product.name} ke keranjang`, 'success');
    };

    const updateQuantity = (id, delta) => {
        const item = cart.find(i => i.id === id);
        if (!item) return;

        const newQty = item.quantity + delta;
        if (newQty <= 0) {
            cart = cart.filter(i => i.id !== id);
        } else if (newQty > item.stock) {
            showToast('Batas maksimum stok tercapai.', 'error');
        } else {
            cart = cart.map(i => i.id === id ? { ...i, quantity: newQty } : i);
        }
    };

    const removeFromCart = (id) => {
        cart = cart.filter(item => item.id !== id);
    };

    let cartTotal = $derived(cart.reduce((sum, item) => sum + (item.price * item.quantity), 0));

    const handleCheckout = async () => {
        if (cart.length === 0) {
            showToast('Keranjang masih kosong!', 'error');
            return;
        }

        if (!customerName || !shippingAddress) {
            showToast('Nama pelanggan dan alamat wajib diisi.', 'error');
            return;
        }

        try {
            checkoutLoading = true;

            const items = cart.map(item => ({
                product_id: item.id,
                quantity: item.quantity,
                price: item.price
            }));

            const payload = {
                items,
                shipping_address: shippingAddress,
                total_amount: cartTotal,
                customer_details: {
                    name: customerName,
                    email: customerEmail || 'cashier@bingke.com',
                    phone: customerPhone || '0812'
                }
            };

            const response = await fetchApi('/api/v1/orders/checkout', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (response.ok && data.success) {
                showToast('Transaksi berhasil dibuat! Silakan bayar.', 'success');
                
                // If snapToken is available, we could trigger Midtrans Snap popup
                if (data.snapRedirectUrl) {
                    window.open(data.snapRedirectUrl, '_blank');
                }

                // Clear POS state
                cart = [];
                customerName = '';
                customerEmail = '';
                customerPhone = '';
                shippingAddress = '';

                // Reload data
                await Promise.all([loadProducts(), loadPastOrders()]);
            } else {
                throw new Error(data.error || 'Checkout gagal.');
            }
        } catch (error) {
            console.error(error);
            showToast(error.message || 'Terjadi kesalahan saat POS checkout.', 'error');
        } finally {
            checkoutLoading = false;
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
    <title>Kasir POS & Riwayat - Bingke Al-Fajar</title>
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
    <!-- Tabs Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-2">
        <div>
            <h1 class="text-2xl font-bold tracking-tight text-white">Kasir Area</h1>
            <p class="text-slate-400 text-sm mt-1">Layani pembeli langsung di toko (POS) atau periksa riwayat order.</p>
        </div>
        
        <div class="flex p-1 rounded-lg bg-slate-900 border border-slate-800">
            <button 
                onclick={() => activeTab = 'pos'}
                class="flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold tracking-wide transition-all {activeTab === 'pos' ? 'bg-amber-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-slate-200'}"
            >
                <ShoppingBag class="w-4 h-4" />
                POS (Kasir Toko)
            </button>
            <button 
                onclick={() => activeTab = 'history'}
                class="flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold tracking-wide transition-all {activeTab === 'history' ? 'bg-amber-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-slate-200'}"
            >
                <History class="w-4 h-4" />
                Riwayat Selesai
            </button>
        </div>
    </div>

    {#if loading}
        <div class="p-12 flex flex-col items-center justify-center gap-3">
            <div class="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
            <p class="text-slate-400 text-sm font-medium">Memuat data kasir...</p>
        </div>
    {:else}
        {#if activeTab === 'pos'}
            <!-- TAB: POS -->
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                <!-- Products Menu Grid (Col 7) -->
                <div class="lg:col-span-7 space-y-6">
                    <h2 class="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                        Pilih Kue Bingke
                    </h2>
                    
                    {#if productsLoading}
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {#each Array(4) as _}
                                <div class="h-28 bg-slate-900/50 rounded-xl animate-pulse"></div>
                            {/each}
                        </div>
                    {:else if products.length === 0}
                        <div class="p-8 border border-dashed border-slate-800 rounded-xl text-center text-slate-500">
                            Tidak ada produk aktif.
                        </div>
                    {:else}
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {#each products as product}
                                <button 
                                    onclick={() => addToCart(product)}
                                    disabled={product.stock <= 0}
                                    class="p-4 bg-slate-900/40 border border-slate-800/80 hover:border-amber-500/30 rounded-xl flex items-center gap-4 text-left disabled:opacity-50 disabled:cursor-not-allowed group transition-all"
                                >
                                    <div class="w-16 h-16 rounded-lg bg-slate-800 border border-slate-700 overflow-hidden flex-shrink-0 flex items-center justify-center">
                                        {#if product.image_url}
                                            <img src={product.image_url} alt={product.name} class="w-full h-full object-cover" onerror={(e) => { e.currentTarget.src = 'https://via.placeholder.com/150'; }} />
                                        {:else}
                                            <ShoppingBag class="w-7 h-7 text-slate-500" />
                                        {/if}
                                    </div>
                                    <div class="min-w-0 flex-1">
                                        <h3 class="font-bold text-white text-sm group-hover:text-amber-400 transition-colors truncate">{product.name}</h3>
                                        <p class="text-xs text-amber-500 font-bold mt-1">{formatRupiah(product.price)}</p>
                                        <p class="text-[10px] text-slate-450 mt-1">Stok: {product.stock}</p>
                                    </div>
                                </button>
                            {/each}
                        </div>
                    {/if}
                </div>

                <!-- POS Cart & Checkout Forms (Col 5) -->
                <div 
                    in:fly={{ x: 20, duration: 400 }}
                    class="lg:col-span-5 bg-slate-900/50 border border-slate-800 rounded-2xl p-6 space-y-6 shadow-xl sticky top-24"
                >
                    <h2 class="text-lg font-bold text-white tracking-tight flex items-center justify-between">
                        Keranjang Belanja
                        <span class="text-xs font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            {cart.reduce((sum, i) => sum + i.quantity, 0)} Item
                        </span>
                    </h2>

                    <!-- Cart List -->
                    <div class="space-y-3 max-h-48 overflow-y-auto pr-1">
                        {#if cart.length === 0}
                            <div class="py-8 text-center text-slate-500 text-xs">
                                Keranjang kosong. Silakan pilih kue di samping.
                            </div>
                        {:else}
                            {#each cart as item (item.id)}
                                <div 
                                    in:slide={{ duration: 150 }} 
                                    class="flex items-center gap-3 p-2 bg-slate-950/40 rounded-xl border border-slate-850"
                                >
                                    <div class="min-w-0 flex-1">
                                        <span class="block font-semibold text-xs text-white truncate">{item.name}</span>
                                        <span class="block text-[10px] text-amber-500 font-bold mt-0.5">{formatRupiah(item.price)}</span>
                                    </div>
                                    
                                    <!-- Qty Selector -->
                                    <div class="flex items-center gap-1.5 border border-slate-800 bg-slate-900 rounded-lg p-1">
                                        <button 
                                            onclick={() => updateQuantity(item.id, -1)}
                                            class="p-1 rounded text-slate-400 hover:text-white transition-colors"
                                        >
                                            <Minus class="w-3 h-3" />
                                        </button>
                                        <span class="text-xs font-bold text-white px-1.5">{item.quantity}</span>
                                        <button 
                                            onclick={() => updateQuantity(item.id, 1)}
                                            class="p-1 rounded text-slate-400 hover:text-white transition-colors"
                                        >
                                            <Plus class="w-3 h-3" />
                                        </button>
                                    </div>

                                    <!-- Trash btn -->
                                    <button 
                                        onclick={() => removeFromCart(item.id)}
                                        class="p-1.5 text-red-400 hover:text-red-300 transition-colors"
                                    >
                                        <Trash2 class="w-4.5 h-4.5" />
                                    </button>
                                </div>
                            {/each}
                        {/if}
                    </div>

                    <!-- Customer details form -->
                    <div class="space-y-4 border-t border-slate-800/80 pt-4">
                        <h3 class="text-xs font-bold text-slate-400 uppercase tracking-wider">Data Pelanggan Toko</h3>
                        
                        <div class="space-y-3 text-xs">
                            <!-- Name -->
                            <div>
                                <label for="cust-name" class="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">Nama Pembeli <span class="text-red-500">*</span></label>
                                <div class="relative">
                                    <User class="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-650" />
                                    <input 
                                        id="cust-name"
                                        type="text" 
                                        bind:value={customerName}
                                        placeholder="Contoh: Ibu Rina"
                                        required
                                        class="w-full pl-9 pr-3 py-2 bg-slate-950/60 border border-slate-850 rounded-lg text-white focus:border-amber-500/80 outline-none"
                                    />
                                </div>
                            </div>

                            <!-- Phone -->
                            <div>
                                <label for="cust-phone" class="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">Nomor WhatsApp</label>
                                <div class="relative">
                                    <Phone class="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-650" />
                                    <input 
                                        id="cust-phone"
                                        type="text" 
                                        bind:value={customerPhone}
                                        placeholder="0812..."
                                        class="w-full pl-9 pr-3 py-2 bg-slate-950/60 border border-slate-850 rounded-lg text-white focus:border-amber-500/80 outline-none"
                                    />
                                </div>
                            </div>

                            <!-- Email (Optional) -->
                            <div>
                                <label for="cust-email" class="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">Email (Opsional)</label>
                                <div class="relative">
                                    <Mail class="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-650" />
                                    <input 
                                        id="cust-email"
                                        type="email" 
                                        bind:value={customerEmail}
                                        placeholder="rina@gmail.com"
                                        class="w-full pl-9 pr-3 py-2 bg-slate-950/60 border border-slate-850 rounded-lg text-white focus:border-amber-500/80 outline-none"
                                    />
                                </div>
                            </div>

                            <!-- Address -->
                            <div>
                                <label for="cust-address" class="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">Alamat Kirim / Ambil Toko <span class="text-red-500">*</span></label>
                                <div class="relative">
                                    <MapPin class="absolute left-2.5 top-2.5 w-4 h-4 text-slate-650" />
                                    <textarea 
                                        id="cust-address"
                                        bind:value={shippingAddress}
                                        placeholder="Alamat kirim, atau tulis 'Ambil di Toko'"
                                        rows="2"
                                        required
                                        class="w-full pl-9 pr-3 py-2 bg-slate-950/60 border border-slate-850 rounded-lg text-white focus:border-amber-500/80 outline-none resize-none"
                                    ></textarea>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Total Amount & Checkout button -->
                    <div class="space-y-4 border-t border-slate-800/80 pt-4">
                        <div class="flex items-center justify-between">
                            <span class="text-sm font-semibold text-slate-300">Total Pembayaran</span>
                            <span class="text-xl font-bold text-amber-450">{formatRupiah(cartTotal)}</span>
                        </div>

                        <button 
                            disabled={checkoutLoading || cart.length === 0}
                            onclick={handleCheckout}
                            class="w-full flex items-center justify-center gap-2 py-3 px-4 text-sm font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-md shadow-orange-500/10 active:scale-[0.98] transition-all"
                        >
                            {#if checkoutLoading}
                                <div class="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></div>
                            {:else}
                                <CreditCard class="w-4.5 h-4.5" />
                                Proses Checkout & Bayar
                            {/if}
                        </button>
                    </div>

                </div>
            </div>
        {:else}
            <!-- TAB: HISTORY -->
            <div 
                in:fly={{ y: 20, duration: 300 }}
                class="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 shadow-xl"
            >
                <h2 class="text-lg font-bold text-white tracking-tight mb-4">Riwayat Selesai & Batal</h2>
                
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                                <th class="pb-3 pl-4">No. Transaksi</th>
                                <th class="pb-3">Tanggal</th>
                                <th class="pb-3">Nama Pelanggan</th>
                                <th class="pb-3">Total Belanja</th>
                                <th class="pb-3 pr-4 text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-800/50 text-sm text-slate-350">
                            {#if pastOrders.length === 0}
                                <tr>
                                    <td colspan="5" class="py-8 text-center text-slate-500">
                                        Belum ada riwayat pesanan diselesaikan/dibatalkan.
                                    </td>
                                </tr>
                            {:else}
                                {#each pastOrders as order}
                                    <tr class="hover:bg-slate-800/20 transition-colors">
                                        <td class="py-4 pl-4 font-mono font-medium text-amber-500">#ORD-{order.id}</td>
                                        <td class="py-4">
                                            {new Date(order.created_at).toLocaleDateString('id-ID', {
                                                day: 'numeric',
                                                month: 'short',
                                                year: 'numeric'
                                            })}
                                        </td>
                                        <td class="py-4 text-white font-medium">{order.customer_name}</td>
                                        <td class="py-4 font-bold text-slate-200">{formatRupiah(order.total_amount)}</td>
                                        <td class="py-4 pr-4 text-right">
                                            {#if order.status === 'completed'}
                                                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                                    <CheckCircle2 class="w-3.5 h-3.5" />
                                                    Selesai
                                                </span>
                                            {:else}
                                                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                                                    <XCircle class="w-3.5 h-3.5" />
                                                    Batal
                                                </span>
                                            {/if}
                                        </td>
                                    </tr>
                                {/each}
                            {/if}
                        </tbody>
                    </table>
                </div>
            </div>
        {/if}
    {/if}
</div>
