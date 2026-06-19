<script>
    import { onMount } from 'svelte';
    import { fetchApi } from '$lib/stores/auth';
    import { fade, fly } from 'svelte/transition';
    import { 
        Plus, 
        Edit, 
        Trash2, 
        X, 
        Package,
        Layers,
        AlertCircle,
        CheckCircle
    } from 'lucide-svelte';

    let products = $state([]);
    let categories = $state([]);
    let loading = $state(true);
    let errorMessage = $state('');
    
    // Notification Toast State
    let toast = $state({
        show: false,
        message: '',
        type: 'success' // 'success' | 'error'
    });

    // Modal State
    let isModalOpen = $state(false);
    let modalMode = $state('add'); // 'add' | 'edit'
    let currentProductId = $state(null);

    // Form inputs
    let form = $state({
        name: '',
        description: '',
        category_id: '',
        price: '',
        stock: '',
        image_url: ''
    });

    const showToast = (message, type = 'success') => {
        toast = { show: true, message, type };
        setTimeout(() => {
            toast.show = false;
        }, 3000);
    };

    const loadData = async () => {
        try {
            loading = true;
            errorMessage = '';

            const [prodRes, catRes] = await Promise.all([
                fetchApi('/api/v1/products'),
                fetchApi('/api/v1/products/categories/list')
            ]);

            const prodData = await prodRes.json();
            const catData = await catRes.json();

            if (prodData.success && catData.success) {
                products = prodData.data || [];
                categories = catData.data || [];
            } else {
                throw new Error('Gagal memuat produk atau kategori.');
            }
        } catch (error) {
            console.error(error);
            errorMessage = 'Terjadi kesalahan saat memuat data. Silakan coba lagi.';
        } finally {
            loading = false;
        }
    };

    onMount(() => {
        loadData();
    });

    const openAddModal = () => {
        modalMode = 'add';
        currentProductId = null;
        form = {
            name: '',
            description: '',
            category_id: categories.length > 0 ? categories[0].id.toString() : '',
            price: '',
            stock: '',
            image_url: ''
        };
        isModalOpen = true;
    };

    const openEditModal = (product) => {
        modalMode = 'edit';
        currentProductId = product.id;
        form = {
            name: product.name,
            description: product.description || '',
            category_id: product.category_id ? product.category_id.toString() : '',
            price: product.price.toString(),
            stock: product.stock.toString(),
            image_url: product.image_url || ''
        };
        isModalOpen = true;
    };

    const closeModal = () => {
        isModalOpen = false;
    };

    const handleSubmit = async () => {
        try {
            // Validation
            if (!form.name || !form.price || form.stock === '') {
                showToast('Mohon isi field utama (Nama, Harga, Stok)', 'error');
                return;
            }

            const payload = {
                name: form.name,
                description: form.description,
                category_id: form.category_id ? parseInt(form.category_id) : null,
                price: parseFloat(form.price),
                stock: parseInt(form.stock),
                image_url: form.image_url
            };

            let response;
            if (modalMode === 'add') {
                response = await fetchApi('/api/v1/products', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
            } else {
                response = await fetchApi(`/api/v1/products/${currentProductId}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });
            }

            const resData = await response.json();

            if (response.ok && resData.success) {
                showToast(
                    modalMode === 'add' ? 'Produk berhasil ditambahkan!' : 'Produk berhasil diperbarui!',
                    'success'
                );
                closeModal();
                loadData();
            } else {
                throw new Error(resData.error || 'Terjadi kesalahan.');
            }
        } catch (error) {
            console.error(error);
            showToast(error.message || 'Gagal menyimpan produk.', 'error');
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Apakah Anda yakin ingin menghapus produk ini?')) return;

        try {
            const response = await fetchApi(`/api/v1/products/${id}`, {
                method: 'DELETE'
            });
            const resData = await response.json();

            if (response.ok && resData.success) {
                showToast('Produk berhasil dihapus!', 'success');
                loadData();
            } else {
                throw new Error(resData.error || 'Gagal menghapus.');
            }
        } catch (error) {
            console.error(error);
            showToast(error.message || 'Gagal menghapus produk.', 'error');
        }
    };

    const getCategoryName = (catId) => {
        if (!catId) return 'Tanpa Kategori';
        const found = categories.find(c => c.id === catId);
        return found ? found.name : 'Kategori Tidak Dikenal';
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
    <title>Kelola Produk - Bingke Al-Fajar</title>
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
    <!-- Header Section -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
            <h1 class="text-2xl font-bold tracking-tight text-white">Kelola Menu & Produk</h1>
            <p class="text-slate-400 text-sm mt-1">Tambah, ubah, dan pantau ketersediaan stok kue Bingke Anda.</p>
        </div>
        <button 
            onclick={openAddModal}
            class="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-950 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 rounded-lg shadow-md shadow-orange-500/10 transition-all active:scale-[0.98]"
        >
            <Plus class="w-4.5 h-4.5" />
            Tambah Produk
        </button>
    </div>

    <!-- Error State -->
    {#if errorMessage}
        <div in:fade class="p-4 border rounded-lg bg-red-950/20 border-red-900/50 text-red-200">
            <p class="text-sm font-medium">{errorMessage}</p>
        </div>
    {/if}

    <!-- Table Card -->
    <div class="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl">
        {#if loading}
            <div class="p-12 flex flex-col items-center justify-center gap-3">
                <div class="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
                <p class="text-slate-400 text-sm font-medium">Memuat data produk...</p>
            </div>
        {:else}
            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="border-b border-slate-800/80 text-[10px] uppercase tracking-wider text-slate-400 font-semibold bg-slate-950/20">
                            <th class="py-4 pl-6">Foto</th>
                            <th class="py-4">Nama Produk</th>
                            <th class="py-4">Kategori</th>
                            <th class="py-4">Harga</th>
                            <th class="py-4">Stok</th>
                            <th class="py-4 pr-6 text-right">Aksi</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-800/40 text-sm">
                        {#if products.length === 0}
                            <tr>
                                <td colspan="6" class="py-12 text-center text-slate-500">
                                    <Package class="w-12 h-12 mx-auto mb-3 opacity-20 text-slate-400" />
                                    Belum ada produk terdaftar. Klik "Tambah Produk" untuk memulai.
                                </td>
                            </tr>
                        {:else}
                            {#each products as product}
                                <tr class="hover:bg-slate-800/10 transition-colors">
                                    <!-- Image Column -->
                                    <td class="py-4 pl-6">
                                        <div class="w-12 h-12 rounded-lg bg-slate-800 border border-slate-700/80 overflow-hidden flex items-center justify-center">
                                            {#if product.image_url}
                                                <img src={product.image_url} alt={product.name} class="w-full h-full object-cover" onerror={(e) => { e.currentTarget.src = 'https://via.placeholder.com/150'; }} />
                                            {:else}
                                                <Package class="w-6 h-6 text-slate-500" />
                                            {/if}
                                        </div>
                                    </td>
                                    <!-- Name and Desc Column -->
                                    <td class="py-4 max-w-xs">
                                        <div>
                                            <p class="font-semibold text-white truncate">{product.name}</p>
                                            <p class="text-xs text-slate-400 mt-1 line-clamp-2">{product.description || 'Tidak ada deskripsi.'}</p>
                                        </div>
                                    </td>
                                    <!-- Category Column -->
                                    <td class="py-4">
                                        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-800 border border-slate-700/60 text-slate-300">
                                            <Layers class="w-3.5 h-3.5 text-slate-400" />
                                            {getCategoryName(product.category_id)}
                                        </span>
                                    </td>
                                    <!-- Price Column -->
                                    <td class="py-4 font-semibold text-slate-200">
                                        {formatRupiah(product.price)}
                                    </td>
                                    <!-- Stock Column -->
                                    <td class="py-4">
                                        <div class="flex items-center gap-2">
                                            <span class="font-bold text-white">{product.stock}</span>
                                            {#if product.stock === 0}
                                                <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-red-500/15 text-red-400 border border-red-500/20">Habis</span>
                                            {:else if product.stock <= 10}
                                                <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-amber-500/15 text-amber-400 border border-amber-500/20">Menipis</span>
                                            {/if}
                                        </div>
                                    </td>
                                    <!-- Actions Column -->
                                    <td class="py-4 pr-6 text-right">
                                        <div class="flex items-center justify-end gap-2">
                                            <button 
                                                onclick={() => openEditModal(product)}
                                                class="p-1.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                                                title="Ubah Produk"
                                            >
                                                <Edit class="w-4 h-4" />
                                            </button>
                                            <button 
                                                onclick={() => handleDelete(product.id)}
                                                class="p-1.5 rounded bg-red-950/40 text-red-400 hover:bg-red-900/40 hover:text-red-200 transition-colors"
                                                title="Hapus Produk"
                                            >
                                                <Trash2 class="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            {/each}
                        {/if}
                    </tbody>
                </table>
            </div>
        {/if}
    </div>

    <!-- Modal Form (Add & Edit) -->
    {#if isModalOpen}
        <!-- Backdrop -->
        <button 
            onclick={closeModal} 
            class="fixed inset-0 bg-black/70 z-40 backdrop-blur-sm"
            aria-label="Close modal"
        ></button>

        <!-- Dialog Container -->
        <div 
            in:fly={{ y: 20, duration: 300 }}
            class="fixed inset-x-4 top-[10%] max-w-lg mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 z-50 shadow-2xl text-slate-200"
        >
            <div class="flex items-center justify-between mb-6 pb-4 border-b border-slate-800">
                <h3 class="text-lg font-bold text-white flex items-center gap-2">
                    <Package class="w-5 h-5 text-amber-500" />
                    {modalMode === 'add' ? 'Tambah Produk Baru' : 'Ubah Detail Produk'}
                </h3>
                <button onclick={closeModal} class="text-slate-400 hover:text-slate-200">
                    <X class="w-5 h-5" />
                </button>
            </div>

            <form onsubmit={(e) => { e.preventDefault(); handleSubmit(); }} class="space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <!-- Name -->
                    <div class="sm:col-span-2">
                        <label for="name" class="block text-xs font-semibold uppercase text-slate-400 tracking-wider mb-1">Nama Kue Bingke <span class="text-red-500">*</span></label>
                        <input 
                            id="name"
                            type="text" 
                            bind:value={form.name}
                            placeholder="Contoh: Bingke Keju Panggang"
                            required
                            class="w-full px-3 py-2 text-sm text-white bg-slate-950/60 border border-slate-850 rounded-lg focus:border-amber-500/80 outline-none focus:ring-1 focus:ring-amber-500/20"
                        />
                    </div>

                    <!-- Category -->
                    <div>
                        <label for="category_id" class="block text-xs font-semibold uppercase text-slate-400 tracking-wider mb-1">Kategori</label>
                        <select 
                            id="category_id"
                            bind:value={form.category_id}
                            class="w-full px-3 py-2 text-sm text-white bg-slate-950/60 border border-slate-850 rounded-lg focus:border-amber-500/80 outline-none focus:ring-1 focus:ring-amber-500/20"
                        >
                            {#each categories as category}
                                <option value={category.id.toString()}>{category.name}</option>
                            {/each}
                            <option value="">Tanpa Kategori</option>
                        </select>
                    </div>

                    <!-- Image URL -->
                    <div>
                        <label for="image_url" class="block text-xs font-semibold uppercase text-slate-400 tracking-wider mb-1">URL Gambar</label>
                        <input 
                            id="image_url"
                            type="text" 
                            bind:value={form.image_url}
                            placeholder="https://link.com/gambar.jpg"
                            class="w-full px-3 py-2 text-sm text-white bg-slate-950/60 border border-slate-850 rounded-lg focus:border-amber-500/80 outline-none focus:ring-1 focus:ring-amber-500/20"
                        />
                    </div>

                    <!-- Price -->
                    <div>
                        <label for="price" class="block text-xs font-semibold uppercase text-slate-400 tracking-wider mb-1">Harga (IDR) <span class="text-red-500">*</span></label>
                        <input 
                            id="price"
                            type="number" 
                            bind:value={form.price}
                            placeholder="25000"
                            required
                            min="0"
                            class="w-full px-3 py-2 text-sm text-white bg-slate-950/60 border border-slate-850 rounded-lg focus:border-amber-500/80 outline-none focus:ring-1 focus:ring-amber-500/20"
                        />
                    </div>

                    <!-- Stock -->
                    <div>
                        <label for="stock" class="block text-xs font-semibold uppercase text-slate-400 tracking-wider mb-1">Jumlah Stok <span class="text-red-500">*</span></label>
                        <input 
                            id="stock"
                            type="number" 
                            bind:value={form.stock}
                            placeholder="50"
                            required
                            min="0"
                            class="w-full px-3 py-2 text-sm text-white bg-slate-950/60 border border-slate-850 rounded-lg focus:border-amber-500/80 outline-none focus:ring-1 focus:ring-amber-500/20"
                        />
                    </div>

                    <!-- Description -->
                    <div class="sm:col-span-2">
                        <label for="description" class="block text-xs font-semibold uppercase text-slate-400 tracking-wider mb-1">Deskripsi Produk</label>
                        <textarea 
                            id="description"
                            bind:value={form.description}
                            placeholder="Jelaskan detail varian kue bingke ini..."
                            rows="3"
                            class="w-full px-3 py-2 text-sm text-white bg-slate-950/60 border border-slate-850 rounded-lg focus:border-amber-500/80 outline-none focus:ring-1 focus:ring-amber-500/20 resize-none"
                        ></textarea>
                    </div>
                </div>

                <!-- Footer Actions -->
                <div class="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-800">
                    <button 
                        type="button"
                        onclick={closeModal}
                        class="px-4 py-2 text-sm font-semibold rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                    >
                        Batal
                    </button>
                    <button 
                        type="submit"
                        class="px-4 py-2 text-sm font-semibold text-slate-950 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 rounded-lg shadow-md transition-all"
                    >
                        {modalMode === 'add' ? 'Tambahkan' : 'Simpan Perubahan'}
                    </button>
                </div>
            </form>
        </div>
    {/if}
</div>
