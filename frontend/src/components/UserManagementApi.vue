<script setup>
</script>

<script>
</script>

<template>
    <div class="mt-8 grid gap-8 lg:grid-cols-5">
      <div class="lg:col-span-2">
        <div class="rounded-2xl border border-slate-200/60 bg-slate-50/50 p-5 dark:border-slate-800/80 dark:bg-slate-800/40">
          <h3 class="text-base font-semibold text-slate-900 dark:text-white">
            Create User via Drizzle ORM
          </h3>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Sends <code class="font-mono text-emerald-600 dark:text-emerald-400">POST /api/users</code> to the Express API.
          </p>

          <form class="mt-4 space-y-4" @submit.prevent="createUser">
            <div>
              <label for="name" class="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                id="name"
                v-model="newUser.name"
                type="text"
                placeholder="Jane Doe"
                class="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 shadow-xs focus:border-emerald-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
              />
            </div>

            <div>
              <label for="email" class="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Email Address <span class="text-rose-500">*</span>
              </label>
              <input
                id="email"
                v-model="newUser.email"
                type="email"
                required
                placeholder="jane@example.com"
                class="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 shadow-xs focus:border-emerald-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
              />
            </div>

            <button
              type="submit"
              :disabled="!isFormValid || loading"
              class="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Add User to MySQL
            </button>
          </form>
        </div>
      </div>
    </div>
</template>