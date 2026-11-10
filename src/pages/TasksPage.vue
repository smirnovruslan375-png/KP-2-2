<script setup>
import { computed, nextTick, ref } from 'vue'

import AppTabbar from '../components/AppTabbar.vue'
import TaskCard from '../components/TaskCard.vue'
import TaskForm from '../components/TaskForm.vue'
import TaskListControls from '../components/TaskListControls.vue'

import {
  taskState,
  addTask,
  updateTask,
  deleteTask,
  setTaskStatus,
  setTaskPriority,
} from '../store/tasks'

import '../css/task-components.css'
import '../css/task-form.css'
import '../css/task-list.css'

// Пошук, фільтри та сортування
const searchText = ref('')
const selectedStatus = ref('all')
const selectedPriority = ref('all')
const sortOrder = ref('newest')

// Форма завдання
const formVisible = ref(false)
const editingId = ref(null)
const formAnchor = ref(null)
const feedback = ref('')

const editingTask = computed(() =>
  taskState.tasks.find(
    (task) => task.id === editingId.value
  ) ?? null
)

// Пошук, комбінована фільтрація та сортування
const visibleTasks = computed(() => {
  const term = searchText.value
    .trim()
    .toLocaleLowerCase('uk-UA')

  const priorityWeight = {
    high: 3,
    medium: 2,
    low: 1,
  }

  const result = taskState.tasks.filter((task) => {
    const text =
      `${task.title} ${task.description ?? ''}`
        .toLocaleLowerCase('uk-UA')

    const matchesSearch =
      !term || text.includes(term)

    const matchesStatus =
      selectedStatus.value === 'all' ||
      task.status === selectedStatus.value

    const matchesPriority =
      selectedPriority.value === 'all' ||
      task.priority === selectedPriority.value

    return (
      matchesSearch &&
      matchesStatus &&
      matchesPriority
    )
  })

  // Сортуємо результат filter(), а не вихідний масив
  return result.sort((a, b) => {
    if (sortOrder.value === 'title') {
      return (
        a.title.localeCompare(b.title, 'uk-UA') ||
        a.id - b.id
      )
    }

    if (sortOrder.value === 'priority') {
      return (
        priorityWeight[b.priority] -
          priorityWeight[a.priority] ||
        b.id - a.id
      )
    }

    if (sortOrder.value === 'dueDate') {
      const first = a.dueDate || '9999-12-31'
      const second = b.dueDate || '9999-12-31'

      return (
        first.localeCompare(second) ||
        b.id - a.id
      )
    }

    // Спочатку нові
    return b.id - a.id
  })
})

// Скидання пошуку та фільтрів
function resetFilters() {
  searchText.value = ''
  selectedStatus.value = 'all'
  selectedPriority.value = 'all'
  sortOrder.value = 'newest'
}

// Прокручування до форми
async function scrollToForm() {
  await nextTick()

  formAnchor.value?.scrollIntoView({
    behavior: 'smooth',
    block: 'start',
  })
}

// Створення завдання
async function createTask() {
  editingId.value = null
  formVisible.value = true
  feedback.value = ''

  await scrollToForm()
}

// Редагування завдання
async function editTask(id) {
  editingId.value = Number(id)
  formVisible.value = true
  feedback.value = ''

  await scrollToForm()
}

// Закриття форми
function cancelForm() {
  formVisible.value = false
  editingId.value = null
}

// Збереження завдання
function saveTask(data) {
  const isEditing = editingId.value !== null

  const saved = isEditing
    ? updateTask({
        ...data,
        id: editingId.value,
      })
    : addTask(data)

  if (!saved) {
    feedback.value =
      'Не вдалося зберегти завдання. Перевірте дані форми.'
    return
  }

  feedback.value = isEditing
    ? 'Завдання успішно оновлено.'
    : 'Нове завдання успішно створено.'

  cancelForm()
  resetFilters()
}

// Видалення з підтвердженням
function handleDelete(id) {
  const task = taskState.tasks.find(
    (item) => item.id === Number(id)
  )

  if (!task) return

  const confirmed = window.confirm(
    `Видалити завдання «${task.title}»?`
  )

  if (!confirmed) return

  const deleted = deleteTask(id)

  if (deleted) {
    feedback.value =
      `Завдання «${task.title}» видалено.`

    if (editingId.value === Number(id)) {
      cancelForm()
    }
  }
}
</script>

<template>
  <f7-page name="tasks" class="tf3-page">
    <f7-navbar title="Мої завдання" />

    <div class="tf3-container">
      <!-- Заголовок -->
      <section class="tf3-hero">
        <div class="tf3-eyebrow">
          TASKFLOW / TASK MANAGER
        </div>

        <h1>Керування завданнями</h1>

        <p>
          Створюйте, редагуйте, знаходьте,
          сортуйте та видаляйте завдання.
        </p>

        <button
          type="button"
          class="tf5-btn tf5-btn--primary tf5-new"
          @click="createTask"
        >
          + Додати завдання
        </button>
      </section>

      <!-- Повідомлення -->
      <p
        v-if="feedback"
        class="tf4-feedback"
        role="status"
      >
        {{ feedback }}
      </p>

      <!-- Форма створення / редагування -->
      <section
        v-if="formVisible"
        ref="formAnchor"
        class="tf4-form-section"
      >
        <TaskForm
          :key="editingId ?? 'new'"
          :task="editingTask"
          @save="saveTask"
          @cancel="cancelForm"
        />
      </section>

      <!-- Новий компонент з методички -->
      <TaskListControls
        v-model:search="searchText"
        v-model:status="selectedStatus"
        v-model:priority="selectedPriority"
        v-model:sort="sortOrder"
        @reset="resetFilters"
      />

      <!-- Список завдань -->
      <section class="tf3-section">
        <div class="tf3-section-heading">
          <div>
            <div class="tf3-eyebrow">
              TASK LIST
            </div>

            <h2>Список завдань</h2>
          </div>

          <div class="tf3-counter">
            Показано:
            {{ visibleTasks.length }}
            із
            {{ taskState.tasks.length }}
          </div>
        </div>

        <!-- Картки завдань -->
        <div
          v-if="visibleTasks.length"
          class="tf3-task-grid"
        >
          <TaskCard
            v-for="task in visibleTasks"
            :key="task.id"
            :task="task"
            :editable="true"
            @status-change="setTaskStatus"
            @priority-change="setTaskPriority"
            @edit="editTask"
            @delete="handleDelete"
          />
        </div>

        <!-- Немає результатів -->
        <div v-else class="tf5-empty">
          <p>
            За поточними умовами завдань
            не знайдено.
          </p>

          <button
            type="button"
            class="tf5-btn"
            @click="resetFilters"
          >
            Показати всі завдання
          </button>
        </div>
      </section>
    </div>

    <AppTabbar active="tasks" />
  </f7-page>
</template>