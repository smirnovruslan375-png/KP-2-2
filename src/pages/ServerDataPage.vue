<template>
  <f7-page name="server-data">
    <f7-navbar
      title="Серверні дані"
      back-link="Назад"
    />

    <f7-block class="server-data">

      <div class="d1-hero">
        <h1>Серверні дані</h1>
        <p>Керування проєктами та завданнями Cloudflare D1</p>

        <button
          :disabled="busy"
          @click="load"
        >
          Оновити дані
        </button>
      </div>

      <p v-if="error" class="d1-error" role="alert">
        {{ error }}
      </p>

      <p v-if="busy" role="status">
        Завантаження...
      </p>

      <h2>Проєкти</h2>

      <form @submit.prevent="saveProject">
        <label>Назва проєкту</label>

        <input
          v-model="project.name"
          required
          maxlength="100"
          placeholder="Введіть назву проєкту"
          aria-label="Назва проєкту"
        />

        <label>Опис проєкту</label>

        <textarea
          v-model="project.description"
          maxlength="2000"
          placeholder="Опис проєкту"
          aria-label="Опис проєкту"
        />

        <button
          class="d1-primary"
          :disabled="busy"
        >
          {{ projectId ? 'Зберегти зміни' : 'Додати проєкт' }}
        </button>

        <button
          type="button"
          :disabled="busy"
          @click="resetProject"
        >
          Скасувати
        </button>
      </form>

      <p v-if="!projects.length">
        Проєкти відсутні.
      </p>

      <article
        v-for="p in projects"
        :key="p.id"
      >
        <strong>{{ p.name }}</strong>

        <p>{{ p.description }}</p>

        <div class="d1-actions">
          <button
            :disabled="busy"
            @click="editProject(p)"
          >
            Редагувати
          </button>

          <button
            class="d1-delete"
            :disabled="busy"
            @click="removeProject(p)"
          >
            Видалити
          </button>
        </div>
      </article>

      <h2>Завдання</h2>

      <form @submit.prevent="saveTask">
        <label>Назва завдання</label>

        <input
          v-model="task.title"
          required
          maxlength="150"
          placeholder="Введіть назву завдання"
          aria-label="Назва завдання"
        />

        <label>Опис завдання</label>

        <textarea
          v-model="task.description"
          maxlength="2000"
          placeholder="Опис завдання"
          aria-label="Опис завдання"
        />

        <label>
          Статус

          <select v-model="task.status">
            <option value="todo">До виконання</option>
            <option value="in_progress">У роботі</option>
            <option value="done">Виконано</option>
          </select>
        </label>

        <label>
          Пріоритет

          <select v-model="task.priority">
            <option value="low">Низький</option>
            <option value="medium">Середній</option>
            <option value="high">Високий</option>
          </select>
        </label>

        <label>
          Проєкт

          <select v-model="task.projectId">
            <option :value="null">
              Без проєкту
            </option>

            <option
              v-for="p in projects"
              :key="p.id"
              :value="p.id"
            >
              {{ p.name }}
            </option>
          </select>
        </label>

        <button
          class="d1-primary"
          :disabled="busy"
        >
          {{ taskId ? 'Зберегти зміни' : 'Додати завдання' }}
        </button>

        <button
          type="button"
          :disabled="busy"
          @click="resetTask"
        >
          Скасувати
        </button>
      </form>

      <h2>Список завдань</h2>

      <form @submit.prevent="load">
        <input
          v-model="search"
          placeholder="Пошук за назвою"
          aria-label="Пошук за назвою"
        />

        <select
          v-model="filterStatus"
          aria-label="Фільтр за статусом"
        >
          <option value="">Усі статуси</option>
          <option value="todo">До виконання</option>
          <option value="in_progress">У роботі</option>
          <option value="done">Виконано</option>
        </select>

        <button
          class="d1-primary"
          :disabled="busy"
        >
          Застосувати фільтри
        </button>

        <button
          type="button"
          :disabled="busy"
          @click="resetFilters"
        >
          Скинути фільтри
        </button>
      </form>

      <p>
        Знайдено завдань: {{ tasks.length }}
      </p>

      <article
        v-for="t in tasks"
        :key="t.id"
      >
        <strong>{{ t.title }}</strong>

        <p>{{ t.description }}</p>

        <p>
          Статус: {{ statusLabels[t.status] }}
        </p>

        <p>
          Пріоритет: {{ priorityLabels[t.priority] }}
        </p>

        <p>
          Проєкт: {{ projectName(t.projectId) }}
        </p>

        <div class="d1-actions">
          <button
            :disabled="busy"
            @click="editTask(t)"
          >
            Редагувати
          </button>

          <button
            class="d1-delete"
            :disabled="busy"
            @click="removeTask(t)"
          >
            Видалити
          </button>
        </div>
      </article>

    </f7-block>
  </f7-page>
</template>

<script setup>
import { onMounted, ref } from 'vue';

import {
  projectsApi,
  tasksApi,
} from '../services/d1-client.js';

const projects = ref([]);
const tasks = ref([]);
const busy = ref(false);
const error = ref('');

const projectId = ref(null);
const taskId = ref(null);

const search = ref('');
const filterStatus = ref('');

const statusLabels = {
  todo: 'До виконання',
  in_progress: 'У роботі',
  done: 'Виконано',
};

const priorityLabels = {
  low: 'Низький',
  medium: 'Середній',
  high: 'Високий',
};

const newProject = () => ({
  name: '',
  description: '',
});

const newTask = () => ({
  title: '',
  description: '',
  status: 'todo',
  priority: 'medium',
  projectId: null,
});

const project = ref(newProject());
const task = ref(newTask());

async function execute(action) {
  if (busy.value) return;

  busy.value = true;
  error.value = '';

  try {
    await action();
  } catch (e) {
    error.value = e.message || 'Сталася помилка';
  } finally {
    busy.value = false;
  }
}

async function refresh() {
  const [projectList, taskList] = await Promise.all([
    projectsApi.list(),
    tasksApi.list({
      q: search.value,
      status: filterStatus.value,
    }),
  ]);

  projects.value = projectList;
  tasks.value = taskList;

  if (
    task.value.projectId &&
    !projects.value.some(p => p.id === task.value.projectId)
  ) {
    task.value.projectId = null;
  }
}

const load = () => execute(refresh);

onMounted(load);

function resetProject() {
  projectId.value = null;
  project.value = newProject();
}

function resetTask() {
  taskId.value = null;
  task.value = newTask();
}

function resetFilters() {
  search.value = '';
  filterStatus.value = '';

  return load();
}

function editProject(p) {
  projectId.value = p.id;

  project.value = {
    name: p.name,
    description: p.description,
  };
}

function editTask(t) {
  taskId.value = t.id;

  task.value = {
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    projectId: t.projectId,
  };
}

function projectName(id) {
  return (
    projects.value.find(p => p.id === id)?.name ||
    'Без проєкту'
  );
}

const saveProject = () =>
  execute(async () => {
    if (projectId.value) {
      await projectsApi.update(
        projectId.value,
        project.value
      );
    } else {
      await projectsApi.create(project.value);
    }

    resetProject();

    await refresh();
  });

const saveTask = () =>
  execute(async () => {
    if (taskId.value) {
      await tasksApi.update(
        taskId.value,
        task.value
      );
    } else {
      await tasksApi.create(task.value);
    }

    resetTask();

    search.value = '';
    filterStatus.value = '';

    await refresh();
  });

function removeProject(p) {
  if (!window.confirm(`Видалити проєкт ${p.name}?`)) {
    return;
  }

  return execute(async () => {
    await projectsApi.remove(p.id);

    if (projectId.value === p.id) {
      resetProject();
    }

    await refresh();
  });
}

function removeTask(t) {
  if (!window.confirm(`Видалити завдання ${t.title}?`)) {
    return;
  }

  return execute(async () => {
    await tasksApi.remove(t.id);

    if (taskId.value === t.id) {
      resetTask();
    }

    await refresh();
  });
}
</script>

<style scoped>
.server-data {
  max-width: 960px;
  margin: 20px auto;
  padding: 16px;
  color: #172b4d;
}

.d1-hero {
  background: #edf4ff;
  border: 1px solid #dce7f5;
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 24px;
}

.d1-hero h1 {
  margin: 0 0 12px;
}

.server-data h2 {
  margin-top: 24px;
  font-size: 22px;
}

.server-data form,
.server-data article {
  display: grid;
  gap: 10px;
  padding: 18px;
  margin: 12px 0;
  border: 1px solid #d7e1ee;
  border-radius: 14px;
  background: #fff;
}

.server-data label {
  font-size: 14px;
  font-weight: 600;
}

.server-data input,
.server-data textarea,
.server-data select,
.server-data button {
  box-sizing: border-box;
  width: 100%;
  min-height: 42px;
  padding: 10px 12px;
  border: 1px solid #cad6e3;
  border-radius: 8px;
  font: inherit;
  color: #172b4d;
  background: #f8fafc;
}

.server-data textarea {
  min-height: 80px;
  resize: vertical;
}

.server-data select {
  margin-top: 7px;
}

.server-data button {
  font-weight: 600;
  cursor: pointer;
}

.server-data button:hover {
  background: #eaf0fa;
}

.server-data .d1-primary {
  background: #2563eb;
  color: #fff;
  border-color: #2563eb;
}

.server-data .d1-primary:hover {
  background: #1d4ed8;
}

.server-data .d1-delete {
  background: #fee2e2;
  border-color: #fecaca;
  color: #b91c1c;
}

.server-data button:disabled {
  opacity: 0.5;
  cursor: default;
}

.d1-actions {
  display: flex;
  gap: 10px;
}

.server-data article strong {
  font-size: 18px;
}

.server-data p {
  overflow-wrap: anywhere;
  margin: 5px 0;
}

.d1-error {
  padding: 12px;
  background: #fee2e2;
  border-radius: 8px;
  color: #b91c1c;
}
</style>