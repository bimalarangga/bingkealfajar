<script>
    import { onMount } from 'svelte';
    import { goto } from '$app/navigation';
    import { auth } from '$lib/stores/auth';

    onMount(() => {
        auth.subscribe(state => {
            if (state.token && state.user) {
                if (state.user.role === 'admin' || state.user.role === 'superadmin') {
                    goto('/admin');
                } else if (state.user.role === 'kasir') {
                    goto('/kasir');
                } else {
                    goto('/login');
                }
            } else {
                goto('/login');
            }
        })();
    });
</script>

<div class="flex items-center justify-center min-h-screen bg-slate-950 text-slate-200">
    <div class="flex flex-col items-center gap-3">
        <div class="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
        <p class="text-sm font-medium tracking-wide">Loading Bingke Al-Fajar Dashboard...</p>
    </div>
</div>
