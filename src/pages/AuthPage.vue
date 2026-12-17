<script setup>
import { ref } from 'vue';
import { useAuthStore } from '../store/auth.js';

const auth = useAuthStore();

const mode = ref('login');
const email = ref('');
const password = ref('');
const error = ref('');
const busy = ref(false);

function toggleMode() {
  mode.value = mode.value === 'login'
    ? 'register'
    : 'login';

  error.value = '';
  password.value = '';
}

async function submit() {
  if (busy.value) return;

  error.value = '';
  busy.value = true;

  try {
    await auth.authenticate(
      mode.value,
      email.value,
      password.value
    );
  } catch (e) {
    const messages = {
      'Invalid credentials': 'Неправильний email або пароль.',
      'Email already registered': 'Цей email уже зареєстрований.',
      'Invalid email or password': 'Перевірте email та пароль.',
    };

    error.value = messages[e.message] ?? e.message;
  } finally {
    busy.value = false;
    password.value = '';
  }
}
</script>

<template>
  <div class="auth-container">
    <div class="auth-card">
      <h1>TaskFlow</h1>

      <h2>
        {{ mode === 'login'
          ? 'Вхід до акаунта'
          : 'Створення акаунта' }}
      </h2>

      <p v-if="auth.notice" class="notice">
        {{ auth.notice }}
      </p>

      <form @submit.prevent="submit">
        <fieldset :disabled="busy">
          <label>Email</label>

          <input
            v-model="email"
            type="email"
            placeholder="name@example.test"
            autocomplete="email"
            maxlength="254"
            required
          />

          <label>Пароль</label>

          <input
            v-model="password"
            type="password"
            placeholder="Не менше 12 символів"
            :autocomplete="mode === 'login'
              ? 'current-password'
              : 'new-password'"
            minlength="12"
            maxlength="128"
            required
          />

          <p v-if="error" class="error" role="alert">
            {{ error }}
          </p>

          <button class="primary" type="submit">
            {{ busy
              ? 'Зачекайте...'
              : mode === 'login'
                ? 'Увійти'
                : 'Зареєструватися' }}
          </button>

          <button
            class="secondary"
            type="button"
            @click="toggleMode"
          >
            {{ mode === 'login'
              ? 'Створити акаунт'
              : 'Вже маю акаунт' }}
          </button>
        </fieldset>
      </form>
    </div>
  </div>
</template>

<style scoped>
.auth-container {
  max-width: 440px;
  margin: 70px auto;
  padding: 20px;
}

.auth-card {
  padding: 30px;
  background: var(--f7-card-bg-color, #fff);
  border: 1px solid #dce3ec;
  border-radius: 20px;
  box-shadow: 0 10px 35px #152b4a12;
}

h1 {
  color: #2563eb;
  font-size: 32px;
}

h2 {
  font-size: 23px;
  margin-bottom: 25px;
}

fieldset {
  padding: 0;
  border: 0;
}

label {
  display: block;
  margin-bottom: 8px;
  font-weight: 600;
}

input {
  display: block;
  box-sizing: border-box;
  width: 100%;
  height: 48px;
  padding: 12px;
  margin-bottom: 20px;
  border: 1px solid #cbd5e1;
  border-radius: 9px;
}

button {
  width: 100%;
  padding: 14px;
  margin-top: 10px;
  border-radius: 9px;
  font-weight: 600;
  cursor: pointer;
}

.primary {
  background: #2563eb;
  border: none;
  color: white;
}

.secondary {
  background: #eff6ff;
  color: #2563eb;
  border: 1px solid #bfdbfe;
}

.error {
  color: #dc2626;
}

.notice {
  color: #b45309;
}
</style>