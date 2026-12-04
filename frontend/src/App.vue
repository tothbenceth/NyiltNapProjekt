
<script setup>
import { ref, computed, onMounted } from 'vue';

const API_BASE = '/api';

const currentUser = ref(null);
const authMode = ref('login');
const email = ref('');
const password = ref('');
const name = ref('');

const activeTab = ref('lessons');
const lessons = ref([]);
const mySchedule = ref([]);
const toast = ref(null);

const newLesson = ref({
  subject: '',
  teacher: '',
  room: '',
  startTime: '',
  endTime: '',
  capacity: 20,
});

function showToast(text, type = 'success') {
  toast.value = { text, type };
  setTimeout(() => {
    if (toast.value?.text === text) toast.value = null;
  }, 4000);
}

function formatRange(startStr, endStr) {
  const s = new Date(startStr);
  const e = new Date(endStr);
  const datePart = s.toLocaleDateString('hu-HU', { month: 'short', day: 'numeric', weekday: 'short' });
  const timeOpts = { hour: '2-digit', minute: '2-digit' };
  return `${datePart} · ${s.toLocaleTimeString('hu-HU', timeOpts)} – ${e.toLocaleTimeString('hu-HU', timeOpts)}`;
}

async function handleAuth() {
  const endpoint = authMode.value === 'login' ? '/auth/login' : '/auth/register';
  const payload =
    authMode.value === 'login'
      ? { email: email.value, password: password.value }
      : { email: email.value, password: password.value, name: name.value };

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();

  if (!res.ok) {
    showToast(data.message || 'Hitelesítési hiba.', 'error');
    return;
  }

  currentUser.value = data.user;
  activeTab.value = data.user.role === 'admin' ? 'admin' : 'lessons';
  showToast(`Üdvözlünk, ${data.user.name}!`);
  await refreshAll();
}

function logout() {
  currentUser.value = null;
  email.value = '';
  password.value = '';
  name.value = '';
  mySchedule.value = [];
}

async function fetchLessons() {
  const q = currentUser.value ? `?userId=${currentUser.value.id}` : '';
  const res = await fetch(`${API_BASE}/lessons${q}`);
  if (res.ok) lessons.value = await res.json();
}

async function fetchMySchedule() {
  if (!currentUser.value || currentUser.value.role !== 'visitor') return;
  const res = await fetch(`${API_BASE}/registrations/my?userId=${currentUser.value.id}`);
  if (res.ok) mySchedule.value = await res.json();
}

async function refreshAll() {
  await Promise.all([fetchLessons(), fetchMySchedule()]);
}

async function applyToLesson(lessonId) {
  if (!currentUser.value) return;
  const res = await fetch(`${API_BASE}/registrations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: currentUser.value.id, lessonId }),
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.message || 'Nem sikerült jelentkezni.', 'error');
    return;
  }
  showToast('Sikeresen jelentkeztél az órára!');
  await refreshAll();
}

async function cancelRegistration(registrationId) {
  const res = await fetch(`${API_BASE}/registrations/${registrationId}`, { method: 'DELETE' });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.message || 'Nem sikerült visszamondani.', 'error');
    return;
  }
  showToast(data.message || 'Jelentkezés visszamondva.');
  await refreshAll();
}

async function createLesson() {
  const res = await fetch(`${API_BASE}/lessons`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newLesson.value),
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.message || 'Hiba az óra létrehozásakor.', 'error');
    return;
  }
  newLesson.value = { subject: '', teacher: '', room: '', startTime: '', endTime: '', capacity: 20 };
  showToast('Új nyílt óra sikeresen létrehozva!');
  await refreshAll();
}

async function deleteLesson(lessonId) {
  const res = await fetch(`${API_BASE}/lessons/${lessonId}`, { method: 'DELETE' });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.message || 'Hiba a törlés során.', 'error');
    return;
  }
  showToast(data.message || 'Óra törölve.');
  await refreshAll();
}

const isAdmin = computed(() => currentUser.value?.role === 'admin');

onMounted(fetchLessons);
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-800">
    <div
      v-if="toast"
      :class="[
        'fixed bottom-4 right-4 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg transition',
        toast.type === 'error' ? 'bg-rose-600' : 'bg-emerald-600',
      ]"
      role="alert"
    >
      {{ toast.text }}
    </div>

    <header class="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div class="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <h1 class="text-lg font-bold text-indigo-700 sm:text-xl">Nyílt Nap · Órarend</h1>
          <p class="text-xs text-slate-500">Középiskolai óralátogatás regisztrációs rendszer</p>
        </div>

        <div v-if="currentUser" class="flex items-center gap-3">
          <span class="hidden text-sm text-slate-600 sm:inline">
            <strong>{{ currentUser.name }}</strong>
            <span class="ml-1 rounded bg-slate-100 px-2 py-0.5 text-xs uppercase text-slate-700">
              {{ isAdmin ? 'Admin' : 'Látogató' }}
            </span>
          </span>
          <button
            @click="logout"
            class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Kijelentkezés
          </button>
        </div>
      </div>

      <nav v-if="currentUser" class="mx-auto flex max-w-5xl gap-2 overflow-x-auto px-4 pb-2">
        <button
          @click="activeTab = 'lessons'"
          :class="[
            'rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap',
            activeTab === 'lessons' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
          ]"
        >
          Órák böngészése
        </button>
        <button
          v-if="!isAdmin"
          @click="activeTab = 'schedule'"
          :class="[
            'rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap',
            activeTab === 'schedule' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
          ]"
        >
          Saját menetrend ({{ mySchedule.length }})
        </button>
        <button
          v-if="isAdmin"
          @click="activeTab = 'admin'"
          :class="[
            'rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap',
            activeTab === 'admin' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
          ]"
        >
          Adminisztráció
        </button>
      </nav>
    </header>

    <main class="mx-auto max-w-5xl px-4 py-6">
      <!-- Bejelentkezés / Regisztráció -->
      <section v-if="!currentUser" class="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div class="mb-5 flex rounded-xl bg-slate-100 p-1">
          <button
            @click="authMode = 'login'"
            :class="[
              'w-1/2 rounded-lg py-2 text-sm font-medium',
              authMode === 'login' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600',
            ]"
          >
            Bejelentkezés
          </button>
          <button
            @click="authMode = 'register'"
            :class="[
              'w-1/2 rounded-lg py-2 text-sm font-medium',
              authMode === 'register' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600',
            ]"
          >
            Regisztráció
          </button>
        </div>

        <form @submit.prevent="handleAuth" class="space-y-4">
          <div v-if="authMode === 'register'">
            <label class="mb-1 block text-xs font-medium text-slate-700">Név</label>
            <input
              v-model="name"
              type="text"
              placeholder="Pl. Kovács Anna"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">E-mail cím</label>
            <input
              v-model="email"
              type="email"
              required
              placeholder="pelda@iskola.hu"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Jelszó</label>
            <input
              v-model="password"
              type="password"
              required
              placeholder="••••••••"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            class="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {{ authMode === 'login' ? 'Belépés' : 'Fiók létrehozása' }}
          </button>
        </form>
      </section>

      <section v-else-if="activeTab === 'lessons'" class="space-y-4">
        <h2 class="text-lg font-semibold text-slate-900">Meghirdetett nyílt órák</h2>

        <div v-if="lessons.length === 0" class="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Jelenleg nincs meghirdetett nyílt óra.
        </div>

        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <article
            v-for="lesson in lessons"
            :key="lesson.id"
            class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div>
              <div class="flex items-start justify-between gap-2">
                <h3 class="text-base font-bold text-slate-900">{{ lesson.subject }}</h3>
                <span class="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                  {{ lesson.room }}
                </span>
              </div>
              <p class="mt-1 text-sm text-slate-600">Tanár: {{ lesson.teacher }}</p>
              <p class="mt-2 text-xs font-medium text-slate-500">
                {{ formatRange(lesson.startTime, lesson.endTime) }}
              </p>
            </div>

            <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <span
                :class="[
                  'text-xs font-semibold',
                  lesson.freeSpots > 0 ? 'text-emerald-700' : 'text-rose-600',
                ]"
              >
                Szabad hely: {{ lesson.freeSpots }} / {{ lesson.capacity }}
              </span>

              <button
                v-if="!isAdmin"
                :disabled="lesson.isRegistered || lesson.freeSpots <= 0"
                @click="applyToLesson(lesson.id)"
                :class="[
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                  lesson.isRegistered
                    ? 'bg-slate-100 text-slate-500 cursor-default'
                    : lesson.freeSpots > 0
                      ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed',
                ]"
              >
                {{ lesson.isRegistered ? 'Jelentkezve' : lesson.freeSpots > 0 ? 'Jelentkezem' : 'Betelt' }}
              </button>
            </div>
          </article>
        </div>
      </section>

      <!-- 2. Saját menetrend -->
      <section v-else-if="activeTab === 'schedule'" class="space-y-4">
        <h2 class="text-lg font-semibold text-slate-900">Saját menetrendem</h2>

        <div v-if="mySchedule.length === 0" class="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Még nem jelentkeztél egyetlen nyílt órára sem.
        </div>

        <div class="space-y-3">
          <div
            v-for="item in mySchedule"
            :key="item.registrationId"
            class="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
          >
            <div>
              <h3 class="font-bold text-slate-900">{{ item.subject }}</h3>
              <p class="text-sm text-slate-600">
                {{ formatRange(item.startTime, item.endTime) }} · <strong>{{ item.room }}</strong> terem · {{ item.teacher }}
              </p>
            </div>
            <button
              @click="cancelRegistration(item.registrationId)"
              class="self-start rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 sm:self-center"
            >
              Jelentkezés visszamondása
            </button>
          </div>
        </div>
      </section>

      <section v-else-if="activeTab === 'admin'" class="grid gap-6 lg:grid-cols-3">
        <form
          @submit.prevent="createLesson"
          class="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1"
        >
          <h2 class="text-base font-bold text-slate-900">Új nyílt óra meghirdetése</h2>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Tantárgy neve</label>
            <input v-model="newLesson.subject" type="text" required placeholder="Pl. Matematika" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Tanár neve</label>
            <input v-model="newLesson.teacher" type="text" required placeholder="Pl. Nagy Péter" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Terem</label>
            <input v-model="newLesson.room" type="text" required placeholder="Pl. A1, C1, Gyakorló Terem" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Kezdés</label>
            <input v-model="newLesson.startTime" type="datetime-local" required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Befejezés</label>
            <input v-model="newLesson.endTime" type="datetime-local" required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Kapacitás (fő)</label>
            <input v-model.number="newLesson.capacity" type="number" min="1" required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <button type="submit" class="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Óra létrehozása
          </button>
        </form>

        <div class="space-y-3 lg:col-span-2">
          <h2 class="text-base font-bold text-slate-900">Meghirdetett órák kezelése</h2>
          <div
            v-for="lesson in lessons"
            :key="lesson.id"
            class="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
          >
            <div>
              <div class="font-bold text-slate-900">
                {{ lesson.subject }} <span class="text-xs font-semibold text-indigo-700">({{ lesson.room }})</span>
              </div>
              <div class="text-xs text-slate-600">
                {{ lesson.teacher }} · {{ formatRange(lesson.startTime, lesson.endTime) }} · Foglalt: {{ lesson.bookedCount }}/{{ lesson.capacity }}
              </div>
            </div>
            <button
              @click="deleteLesson(lesson.id)"
              class="self-start rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 sm:self-center"
            >
              Törlés
            </button>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>