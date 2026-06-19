<script>
    import { onMount } from 'svelte';
    import { fetchApi } from '$lib/stores/auth';
    import { fade, fly } from 'svelte/transition';
    import { 
        Users, 
        Search, 
        UserCheck, 
        Mail, 
        Phone, 
        Calendar, 
        ShieldAlert, 
        CheckCircle, 
        AlertCircle, 
        Edit, 
        X,
        UserX
    } from 'lucide-svelte';

    // State Variables using Svelte 5 Runes
    let users = $state([]);
    let loading = $state(true);
    let errorMessage = $state('');
    let searchQuery = $state('');
    let roleFilter = $state('all');

    // Selected user for editing role
    let selectedUser = $state(null);
    let newRole = $state('member');
    let modalOpen = $state(false);
    let modalLoading = $state(false);

    // Toast notifications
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

    // Fetch users list
    const loadUsers = async () => {
        try {
            loading = true;
            errorMessage = '';
            const response = await fetchApi('/api/v1/admin/users');
            const data = await response.json();

            if (response.ok && data.success) {
                users = data.data || [];
            } else {
                throw new Error(data.message || 'Gagal mengambil data user.');
            }
        } catch (error) {
            console.error(error);
            errorMessage = error.message || 'Koneksi ke backend bermasalah.';
        } finally {
            loading = false;
        }
    };

    onMount(() => {
        loadUsers();
    });

    // Handle Open Edit Role Modal
    const openEditModal = (user) => {
        selectedUser = user;
        newRole = user.role;
        modalOpen = true;
    };

    // Close Modal
    const closeModal = () => {
        modalOpen = false;
        selectedUser = null;
    };

    // Submit New Role Update
    const handleUpdateRole = async () => {
        if (!selectedUser) return;
        
        try {
            modalLoading = true;
            const response = await fetchApi(`/api/v1/admin/update-role/${selectedUser.id}`, {
                method: 'PUT',
                body: JSON.stringify({ role: newRole })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                showToast(`Peran ${selectedUser.name} berhasil diubah menjadi ${newRole}`, 'success');
                // Update locally
                users = users.map(u => u.id === selectedUser.id ? { ...u, role: newRole } : u);
                closeModal();
            } else {
                throw new Error(data.message || 'Gagal memperbarui peran user.');
            }
        } catch (error) {
            console.error(error);
            showToast(error.message || 'Gagal mengubah peran.', 'error');
        } finally {
            modalLoading = false;
        }
    };

    // Derived filtered users list
    let filteredUsers = $derived(
        users.filter(u => {
            const matchesSearch = 
                u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (u.phone && u.phone.includes(searchQuery));
            
            const matchesRole = roleFilter === 'all' || u.role === roleFilter;

            return matchesSearch && matchesRole;
        })
    );

    // Initial letters for user avatar
    const getInitials = (name) => {
        return name
            .split(' ')
            .map(word => word[0])
            .slice(0, 2)
            .join('')
            .toUpperCase();
    };
</script>

<svelte:head>
    <title>Kelola User - Bingke Al-Fajar</title>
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
        <h1 class="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Users class="w-7 h-7 text-amber-500" />
            Kelola User
        </h1>
        <p class="text-slate-400 text-sm mt-1">Kelola hak akses, roles (admin, kasir, member), dan pantau pengguna sistem.</p>
    </div>

    <!-- Toolbar Filters -->
    <div class="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
        <!-- Search field -->
        <div class="relative flex-1 max-w-md">
            <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
            <input 
                type="text"
                bind:value={searchQuery}
                placeholder="Cari user berdasarkan nama, email, atau telepon..."
                class="w-full pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 bg-slate-900/60 border border-slate-800 rounded-lg focus:border-amber-500/80 outline-none focus:ring-1 focus:ring-amber-500/20"
            />
        </div>

        <!-- Role Filters -->
        <div class="flex items-center gap-2.5">
            <span class="text-xs font-semibold uppercase tracking-wider text-slate-450 shrink-0">Filter Peran:</span>
            <select
                bind:value={roleFilter}
                class="px-3 py-2 text-sm text-white bg-slate-900 border border-slate-800 rounded-lg focus:border-amber-500/80 outline-none cursor-pointer"
            >
                <option value="all">Semua Peran</option>
                <option value="admin">Admin</option>
                <option value="kasir">Kasir</option>
                <option value="member">Member</option>
            </select>
        </div>
    </div>

    <!-- Users Table Container -->
    <div class="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl">
        {#if loading}
            <div class="p-16 flex flex-col items-center justify-center gap-3">
                <div class="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
                <p class="text-slate-400 text-sm font-medium">Memuat data user...</p>
            </div>
        {:else if errorMessage}
            <div class="p-6 border rounded-lg bg-red-950/20 border-red-900/50 text-red-200 m-4 flex items-start gap-3">
                <ShieldAlert class="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div>
                    <p class="text-sm font-semibold">Gagal Memuat</p>
                    <p class="text-xs text-red-300/80 mt-1">{errorMessage}</p>
                </div>
            </div>
        {:else}
            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="border-b border-slate-800/80 text-[10px] uppercase tracking-wider text-slate-400 font-semibold bg-slate-950/20">
                            <th class="py-4 pl-6">Pengguna</th>
                            <th class="py-4">No. Telepon</th>
                            <th class="py-4">Peran (Role)</th>
                            <th class="py-4">Terdaftar Pada</th>
                            <th class="py-4 pr-6 text-right">Aksi</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-800/40 text-sm">
                        {#if filteredUsers.length === 0}
                            <tr>
                                <td colspan="5" class="py-16 text-center text-slate-500">
                                    <UserX class="w-12 h-12 mx-auto mb-3 opacity-20 text-slate-400" />
                                    Tidak ada pengguna yang ditemukan.
                                </td>
                            </tr>
                        {:else}
                            {#each filteredUsers as user}
                                <tr class="hover:bg-slate-800/10 transition-colors group">
                                    <!-- User Avatar, Name, Email -->
                                    <td class="py-4 pl-6">
                                        <div class="flex items-center gap-3">
                                            <div class="w-10 h-10 rounded-full bg-slate-800 border border-slate-700/80 flex items-center justify-center font-bold text-xs text-amber-500 shadow-inner group-hover:border-amber-500/40 transition-colors">
                                                {getInitials(user.name)}
                                            </div>
                                            <div>
                                                <span class="block font-semibold text-white group-hover:text-amber-400 transition-colors">{user.name}</span>
                                                <span class="flex items-center gap-1 text-xs text-slate-450 mt-0.5">
                                                    <Mail class="w-3 h-3 text-slate-500" />
                                                    {user.email}
                                                </span>
                                            </div>
                                        </div>
                                    </td>
                                    
                                    <!-- Phone -->
                                    <td class="py-4 text-slate-300 font-mono text-xs">
                                        {#if user.phone}
                                            <span class="flex items-center gap-1.5">
                                                <Phone class="w-3.5 h-3.5 text-slate-500" />
                                                {user.phone}
                                            </span>
                                        {:else}
                                            <span class="text-slate-600">-</span>
                                        {/if}
                                    </td>

                                    <!-- Role Badge -->
                                    <td class="py-4">
                                        {#if user.role === 'admin'}
                                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                                Admin
                                            </span>
                                        {:else if user.role === 'kasir'}
                                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20">
                                                Kasir
                                            </span>
                                        {:else}
                                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                                Member
                                            </span>
                                        {/if}
                                    </td>

                                    <!-- Registered date -->
                                    <td class="py-4 text-slate-400 text-xs font-medium">
                                        <span class="flex items-center gap-1.5">
                                            <Calendar class="w-3.5 h-3.5 text-slate-500" />
                                            {new Date(user.created_at).toLocaleDateString('id-ID', {
                                                day: 'numeric',
                                                month: 'short',
                                                year: 'numeric'
                                            })}
                                        </span>
                                    </td>

                                    <!-- Actions -->
                                    <td class="py-4 pr-6 text-right">
                                        <button
                                            onclick={() => openEditModal(user)}
                                            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white bg-slate-800/80 hover:bg-amber-500 hover:text-slate-950 rounded-lg border border-slate-700/60 hover:border-amber-400 transition-all active:scale-[0.97]"
                                        >
                                            <Edit class="w-3.5 h-3.5" />
                                            Ubah Peran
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
</div>

<!-- Edit Role Modal -->
{#if modalOpen && selectedUser}
    <div 
        transition:fade={{ duration: 150 }}
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
        <div 
            in:fly={{ y: 20, duration: 250 }}
            class="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
        >
            <!-- Modal Header -->
            <div class="px-6 py-4 bg-slate-950/60 border-b border-slate-800/80 flex items-center justify-between">
                <h3 class="font-bold text-white tracking-tight flex items-center gap-2">
                    <UserCheck class="w-5 h-5 text-amber-500" />
                    Ubah Peran Pengguna
                </h3>
                <button 
                    onclick={closeModal}
                    class="text-slate-400 hover:text-slate-200 transition-colors"
                >
                    <X class="w-5 h-5" />
                </button>
            </div>

            <!-- Modal Content -->
            <div class="p-6 space-y-4">
                <!-- User Info Info Card -->
                <div class="p-4 rounded-xl bg-slate-950/40 border border-slate-850 flex items-center gap-3">
                    <div class="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-sm text-amber-500 shadow-inner">
                        {getInitials(selectedUser.name)}
                    </div>
                    <div class="min-w-0 flex-1">
                        <p class="font-bold text-white truncate text-sm leading-none">{selectedUser.name}</p>
                        <p class="text-xs text-slate-450 mt-1 truncate">{selectedUser.email}</p>
                        <span class="inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700 leading-none">
                            Peran Saat Ini: {selectedUser.role}
                        </span>
                    </div>
                </div>

                <!-- Select New Role Options -->
                <div class="space-y-2.5">
                    <span class="block text-xs font-bold uppercase tracking-wider text-slate-450">Pilih Peran Baru</span>
                    
                    <div class="space-y-2">
                        <!-- Admin Option -->
                        <label class="flex items-center gap-3 p-3 rounded-xl border {newRole === 'admin' ? 'border-amber-500/30 bg-amber-500/5' : 'border-slate-800/80 bg-slate-950/20'} cursor-pointer hover:border-slate-750 transition-all">
                            <input 
                                type="radio" 
                                name="role" 
                                value="admin" 
                                bind:group={newRole}
                                class="w-4 h-4 accent-amber-500"
                            />
                            <div class="min-w-0 flex-1">
                                <span class="block font-semibold text-xs text-white">Admin</span>
                                <span class="block text-[10px] text-slate-450 mt-0.5">Memiliki akses penuh untuk mengelola statistik, produk, transaksi, dan peran user.</span>
                            </div>
                        </label>

                        <!-- Kasir Option -->
                        <label class="flex items-center gap-3 p-3 rounded-xl border {newRole === 'kasir' ? 'border-sky-500/30 bg-sky-500/5' : 'border-slate-800/80 bg-slate-950/20'} cursor-pointer hover:border-slate-750 transition-all">
                            <input 
                                type="radio" 
                                name="role" 
                                value="kasir" 
                                bind:group={newRole}
                                class="w-4 h-4 accent-sky-500"
                            />
                            <div class="min-w-0 flex-1">
                                <span class="block font-semibold text-xs text-white">Kasir</span>
                                <span class="block text-[10px] text-slate-450 mt-0.5">Memproses antrean pesanan masuk, melayani pembelian toko lewat POS, dan update status.</span>
                            </div>
                        </label>

                        <!-- Member Option -->
                        <label class="flex items-center gap-3 p-3 rounded-xl border {newRole === 'member' ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-slate-800/80 bg-slate-950/20'} cursor-pointer hover:border-slate-750 transition-all">
                            <input 
                                type="radio" 
                                name="role" 
                                value="member" 
                                bind:group={newRole}
                                class="w-4 h-4 accent-emerald-500"
                            />
                            <div class="min-w-0 flex-1">
                                <span class="block font-semibold text-xs text-white">Member</span>
                                <span class="block text-[10px] text-slate-450 mt-0.5">Pelanggan terdaftar yang memesan makanan lewat aplikasi mobile Android.</span>
                            </div>
                        </label>
                    </div>
                </div>
            </div>

            <!-- Modal Actions -->
            <div class="px-6 py-4 bg-slate-950/40 border-t border-slate-800/80 flex items-center justify-end gap-3">
                <button
                    onclick={closeModal}
                    disabled={modalLoading}
                    class="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all"
                >
                    Batal
                </button>
                <button
                    onclick={handleUpdateRole}
                    disabled={modalLoading}
                    class="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-md shadow-orange-500/10 active:scale-[0.98] transition-all"
                >
                    {#if modalLoading}
                        <div class="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></div>
                    {:else}
                        Simpan Perubahan
                    {/if}
                </button>
            </div>
        </div>
    </div>
{/if}
