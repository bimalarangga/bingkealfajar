<script>
    import { onMount, onDestroy } from "svelte";
    import { auth } from "$lib/stores/auth";
    import { chatStore, selectUser, sendChatMessage, clearChatHistory } from "$lib/stores/chat";
    import { fade, slide } from "svelte/transition";
    import {
        Send,
        User,
        Search,
        MessageSquare,
        MessageCircleWarning,
        Dot,
        Clock,
    } from "lucide-svelte";

    let currentUser = $state(null);

    // UI state
    let newMessageText = $state("");
    let searchQuery = $state("");
    let chatWindowEl = $state(null);

    // Subscribe to global chat store
    let chatState = $state({ users: [], messages: [], connectionStatus: 'disconnected', selectedUser: null, unread: false, toasts: [] });
    const unsubChat = chatStore.subscribe(state => {
        chatState = state;
        // Auto-scroll when messages update
        scrollToBottom();
    });

    // Derived: filtered users from global store
    let filteredUsers = $derived(
        chatState.users.filter(
            (u) =>
                u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                u.email.toLowerCase().includes(searchQuery.toLowerCase()),
        ),
    );

    // Subscribe to auth state
    const unsubscribeAuth = auth.subscribe((state) => {
        currentUser = state.user;
    });

    onMount(() => {
        // Clear unread badge since we are now on the chat page
        chatStore.update(s => ({ ...s, unread: false }));
    });

    onDestroy(() => {
        unsubscribeAuth();
        unsubChat();
        // Deselect user when leaving the chat page
        chatStore.update(s => ({ ...s, selectedUser: null, messages: [] }));
    });

    function handleSelectUser(user) {
        selectUser(user);
        // Clear unread badge when selecting a user
        chatStore.update(s => ({ ...s, unread: false }));
    }

    function sendMessage() {
        if (!newMessageText.trim() || !chatState.selectedUser) return;
        const success = sendChatMessage(chatState.selectedUser.id, newMessageText);
        if (success) {
            newMessageText = "";
        } else {
            alert("Gagal mengirim pesan. WebSocket terputus.");
        }
    }

    function handleKeyPress(event) {
        if (event.key === "Enter") {
            sendMessage();
        }
    }

    function scrollToBottom() {
        setTimeout(() => {
            if (chatWindowEl) {
                chatWindowEl.scrollTop = chatWindowEl.scrollHeight;
            }
        }, 50);
    }

    function formatTime(timestamp) {
        if (!timestamp) return "";
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
        });
    }
</script>

<div
    class="h-[calc(100vh-8.5rem)] flex bg-slate-900/40 rounded-2xl border border-slate-800/80 overflow-hidden backdrop-blur-md"
>
    <!-- Sidebar / Chat List -->
    <aside
        class="w-80 border-r border-slate-800/80 flex flex-col bg-slate-950/20 shrink-0"
    >
        <!-- Search bar & status -->
        <div class="p-4 border-b border-slate-800/60 flex flex-col gap-3">
            <div class="flex items-center justify-between">
                <h3
                    class="font-bold text-slate-200 text-base flex items-center gap-2"
                >
                    Obrolan Pelanggan
                </h3>
                <span
                    class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider
                    {chatState.connectionStatus === 'connected'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : chatState.connectionStatus === 'connecting'
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse'
                          : 'bg-red-500/10 text-red-400 border border-red-500/20'}"
                >
                    <Dot class="w-3.5 h-3.5 -mx-1" />
                    {chatState.connectionStatus === "connected"
                        ? "Online"
                        : chatState.connectionStatus === "connecting"
                          ? "Menghubungkan"
                          : "Offline"}
                </span>
            </div>

            <div class="relative">
                <Search
                    class="absolute left-3 top-2.5 w-4 h-4 text-slate-500"
                />
                <input
                    type="text"
                    placeholder="Cari pelanggan..."
                    bind:value={searchQuery}
                    class="w-full bg-slate-950/60 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500/40 transition-colors"
                />
            </div>
        </div>

        <!-- Chat thread list -->
        <div class="flex-1 overflow-y-auto p-2 space-y-1">
            {#if filteredUsers.length === 0}
                <div
                    class="flex flex-col items-center justify-center h-48 text-slate-500 px-4 text-center"
                >
                    <MessageSquare class="w-8 h-8 opacity-40 mb-2" />
                    <p class="text-xs font-medium">Belum ada obrolan</p>
                    <p class="text-[10px] text-slate-600 mt-0.5">
                        Pesan dari pelanggan akan muncul di sini
                    </p>
                </div>
            {:else}
                {#each filteredUsers as user}
                    <button
                        onclick={() => handleSelectUser(user)}
                        class="w-full text-left p-3 rounded-xl flex items-center gap-3 transition-all border
                            {chatState.selectedUser && chatState.selectedUser.id === user.id
                            ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                            : 'border-transparent hover:bg-slate-800/40 text-slate-400 hover:text-slate-200'}"
                    >
                        <div
                            class="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300"
                        >
                            <User class="w-5 h-5" />
                        </div>
                        <div class="min-w-0 flex-1">
                            <p
                                class="text-xs font-semibold truncate text-slate-100"
                            >
                                {user.name}
                            </p>
                            <p class="text-[10px] truncate text-slate-500">
                                {user.email}
                            </p>
                        </div>
                    </button>
                {/each}
            {/if}
        </div>
    </aside>

    <!-- Chat Area -->
    <main class="flex-1 flex flex-col bg-slate-950/10">
        {#if chatState.selectedUser}
            <!-- Chat Header -->
            <header
                class="h-16 px-6 border-b border-slate-800/80 bg-slate-900/20 flex items-center justify-between"
            >
                <div class="flex items-center gap-3">
                    <div
                        class="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-200"
                    >
                        <User class="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <h4
                            class="text-sm font-bold text-slate-200 leading-tight"
                        >
                            {chatState.selectedUser.name}
                        </h4>
                        <span
                            class="text-[10px] text-amber-500 font-semibold uppercase tracking-wider"
                            >Pelanggan</span
                        >
                    </div>
                </div>
            </header>

            <!-- Conversation Window -->
            <div
                bind:this={chatWindowEl}
                class="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-950/5 scroll-smooth"
            >
                {#if chatState.messages.length === 0}
                    <div
                        class="flex flex-col items-center justify-center h-full text-slate-500"
                    >
                        <Clock class="w-8 h-8 opacity-40 mb-2 animate-bounce" />
                        <p class="text-xs font-medium">
                            Kirim pesan pembuka ke {chatState.selectedUser.name}
                        </p>
                    </div>
                {:else}
                    {#each chatState.messages as msg}
                        <div
                            class="flex {msg.sender_id === currentUser.id
                                ? 'justify-end'
                                : 'justify-start'}"
                        >
                            <div class="flex flex-col max-w-[70%] gap-1">
                                <div
                                    class="px-4 py-2.5 rounded-2xl text-xs leading-relaxed border shadow-md
                                    {msg.sender_id === currentUser.id
                                        ? 'bg-gradient-to-br from-amber-500 to-orange-500 text-slate-950 border-amber-600/30 rounded-tr-none'
                                        : 'bg-slate-800 border-slate-700 text-slate-100 rounded-tl-none'}"
                                >
                                    {msg.message}
                                </div>
                                <span
                                    class="text-[9px] text-slate-500 self-end px-1"
                                >
                                    {formatTime(msg.created_at)}
                                </span>
                            </div>
                        </div>
                    {/each}
                {/if}
            </div>

            <!-- Message Input panel -->
            <footer class="p-4 border-t border-slate-800/80 bg-slate-900/10">
                <div
                    class="flex items-center gap-3 bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-2"
                >
                    <input
                        type="text"
                        placeholder="Ketik balasan pesan..."
                        bind:value={newMessageText}
                        onkeypress={handleKeyPress}
                        class="flex-1 bg-transparent border-none text-slate-200 placeholder-slate-500 text-xs focus:outline-none focus:ring-0"
                    />
                    <button
                        onclick={sendMessage}
                        disabled={!newMessageText.trim()}
                        class="p-2 rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-40 disabled:hover:bg-amber-500 transition-colors flex items-center justify-center cursor-pointer"
                    >
                        <Send class="w-4 h-4" />
                    </button>
                </div>
            </footer>
        {:else}
            <!-- Empty state when no user selected -->
            <div
                class="flex-1 flex flex-col items-center justify-center text-slate-500 p-8 text-center"
                in:fade
            >
                <div
                    class="w-16 h-16 rounded-full bg-slate-900/60 border border-slate-800 flex items-center justify-center mb-4"
                >
                    <MessageSquare class="w-7 h-7 text-amber-500" />
                </div>
                <h4 class="text-sm font-bold text-slate-200 mb-1">
                    Mulai Obrolan
                </h4>
                <p class="text-xs text-slate-400 max-w-sm">
                    Pilih salah satu pelanggan dari daftar di sebelah kiri untuk
                    melihat percakapan dan membalas pesan secara real-time.
                </p>
            </div>
        {/if}
    </main>
</div>
