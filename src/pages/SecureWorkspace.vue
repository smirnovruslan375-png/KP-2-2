<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../services/secureApi.js';
import { useAuthStore } from '../store/auth.js';

const auth = useAuthStore();

const kind = ref('tasks');
const rows = ref([]);
const projects = ref([]);
const editing = ref(null);

const title = ref('');
const description = ref('');
const status = ref('todo');
const priority = ref('medium');
const projectId = ref(null);

const error = ref('');
const busy = ref(false);

const statuses = {
  todo: 'До виконання',
  in_progress: 'У роботі',
  done: 'Виконано',
};

const priorities = {
  low: 'Низький',
  medium: 'Середній',
  high: 'Високий',
};

function reset() {
  editing.value = null;
  title.value = '';
  description.value = '';
  status.value = 'todo';
  priority.value = 'medium';
  projectId.value = null;
}

async function load() {
  projects.value = await api('/projects');

  rows.value = kind.value === 'projects'
    ? projects.value
    : await api('/tasks');
}

async function run(action) {
  if (busy.value) return;

  busy.value = true;
  error.value = '';

  try {
    await action();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}

function edit(row) {
  editing.value = row.id;
  title.value = row.title ?? row.name;
  description.value = row.description ?? '';
  status.value = row.status ?? 'todo';
  priority.value = row.priority ?? 'medium';
  projectId.value = row.projectId ?? null;
}

function save() {
  return run(async () => {
    const data = kind.value === 'projects'
      ? {
          name: title.value,
          description: description.value,
        }
      : {
          title: title.value,
          description: description.value,
          status: status.value,
          priority: priority.value,
          projectId: projectId.value,
        };

    const base = `/${kind.value}`;

    await api(
      editing.value === null
        ? base
        : `${base}/${editing.value}`,
      editing.value === null ? 'POST' : 'PUT',
      data
    );

    reset();
    await load();
  });
}

function remove(id) {
  if (!window.confirm('Видалити запис?')) return;

  return run(async () => {
    await api(`/${kind.value}/${id}`, 'DELETE');
    reset();
    await load();
  });
}

function projectName(id) {
  return projects.value.find(p => p.id === id)?.name
    ?? 'Без проєкту';
}

function changeSection() {
  rows.value = [];
  reset();
  run(load);
}

onMounted(() => run(load));
</script>

<template>
  <div class="workspace">
    <section class="card header">
      <div>
        <h1>Особистий кабінет</h1>
        <p>{{ auth.user?.email }}</p>
      </div>

      <button
        class="danger"
        :disabled="busy"
        @click="run(() => auth.logout())"
      >
        Вийти
      </button>
    </section>

    <section class="card">
      <label>Розділ</label>

      <select
        v-model="kind"
        :disabled="busy"
        @change="changeSection"
      >
        <option value="tasks">Завдання</option>
        <option value="projects">Проєкти</option>
      </select>
    </section>

    <section class="card">
      <h2>
        {{ editing === null
          ? 'Створення запису'
          : 'Редагування запису' }}
      </h2>

      <form @submit.prevent="save">
        <fieldset :disabled="busy">
          <label>Назва</label>

          <input
            v-model="title"
            :maxlength="kind === 'tasks' ? 150 : 100"
            required
          />

          <label>Опис</label>

          <textarea
            v-model="description"
            maxlength="2000"
          />

          <template v-if="kind === 'tasks'">
            <label>Статус</label>

            <select v-model="status">
              <option value="todo">До виконання</option>
              <option value="in_progress">У роботі</option>
              <option value="done">Виконано</option>
            </select>

            <label>Пріоритет</label>

            <select v-model="priority">
              <option value="low">Низький</option>
              <option value="medium">Середній</option>
              <option value="high">Високий</option>
            </select>

            <label>Проєкт</label>

            <select v-model="projectId">
              <option :value="null">Без проєкту</option>

              <option
                v-for="p in projects"
                :key="p.id"
                :value="p.id"
              >
                {{ p.name }}
              </option>
            </select>
          </template>

          <button class="primary" type="submit">
            {{ editing === null
              ? 'Створити'
              : 'Зберегти зміни' }}
          </button>

          <button
            class="secondary"
            type="button"
            @click="reset"
          >
            Скасувати
          </button>
        </fieldset>
      </form>

      <p v-if="error" class="error" role="alert">
        {{ error }}
      </p>
    </section>

    <h2>
      {{ kind === 'tasks' ? 'Мої завдання' : 'Мої проєкти' }}
    </h2>

    <p v-if="busy">Завантаження...</p>
    <p v-else-if="!rows.length">Немає записів</p>

    <section
      v-for="row in rows"
      :key="row.id"
      class="card"
    >
      <h3>{{ row.title ?? row.name }}</h3>

      <p>{{ row.description }}</p>

      <template v-if="kind === 'tasks'">
        <p>Статус: {{ statuses[row.status] }}</p>
        <p>Пріоритет: {{ priorities[row.priority] }}</p>
        <p>Проєкт: {{ projectName(row.projectId) }}</p>
      </template>

      <div class="actions">
        <button
          class="secondary"
          :disabled="busy"
          @click="edit(row)"
        >
          Редагувати
        </button>

        <button
          class="danger"
          :disabled="busy"
          @click="remove(row.id)"
        >
          Видалити
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.workspace {
  max-width: 1000px;
  margin: auto;
  padding: 20px;
}

.card {
  padding: 22px;
  margin-bottom: 18px;
  background: var(--f7-card-bg-color, #fff);
  border: 1px solid #dce3ec;
  border-radius: 16px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  background: var(--f7-card-bg-color, #eff6ff);
}

fieldset {
  border: none;
  padding: 0;
}

label {
  display: block;
  font-weight: 600;
  margin-bottom: 8px;
}

input,
textarea,
select {
  box-sizing: border-box;
  display: block;
  width: 100%;
  padding: 13px;
  margin-bottom: 16px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
}

textarea {
  min-height: 90px;
}

button {
  padding: 12px 18px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-weight: 600;
  cursor: pointer;
}

.primary {
  background: #2563eb;
  color: white;
}

.secondary {
  background: #eff6ff;
  color: #2563eb;
}

.danger {
  background: #fee2e2;
  color: #b91c1c;
}

.actions {
  display: flex;
  gap: 12px;
}

.error {
  color: #dc2626;
}

form button {
  margin-right: 10px;
  margin-top: 8px;
}
</style>