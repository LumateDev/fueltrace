<script setup lang="ts">
import { useBatchForm } from "@/composables/useBatchForm";
import { formatFuelGrade } from "@/modules/batches/formatters";

const {
  values,
  grades,
  formElement,
  isSubmitting,
  error,
  successMessage,
  selectPassport,
  submit,
} = useBatchForm();
</script>

<template>
  <section class="create-batch" aria-labelledby="create-title">
    <div class="form-heading">
      <h2 id="create-title">Новая партия</h2>
      <p>Заполните данные и приложите паспорт.</p>
    </div>
    <form ref="formElement" @submit.prevent="submit">
      <div class="field">
        <label for="batch-number">Номер партии</label>
        <input
          id="batch-number"
          v-model="values.number"
          name="number"
          required
          maxlength="31"
          autocomplete="off"
          aria-describedby="number-hint"
          :disabled="isSubmitting"
        />
        <p id="number-hint" class="field-hint">
          До 31 символа: A–Z, цифры и дефис.
        </p>
      </div>
      <div class="field">
        <label for="batch-grade">Марка бензина</label>
        <select
          id="batch-grade"
          v-model="values.grade"
          name="grade"
          required
          :disabled="isSubmitting"
        >
          <option value="" disabled>Выберите марку</option>
          <option v-for="grade in grades" :key="grade" :value="grade">
            {{ formatFuelGrade(grade) }}
          </option>
        </select>
      </div>
      <div class="field">
        <label for="batch-passport">Паспорт качества PDF</label>
        <input
          id="batch-passport"
          name="passport"
          type="file"
          accept=".pdf,application/pdf"
          required
          :disabled="isSubmitting"
          @change="selectPassport"
        />
      </div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button type="submit" class="create-button" :disabled="isSubmitting">
        {{ isSubmitting ? "Создание…" : "Создать партию" }}
        <span aria-hidden="true">→</span>
      </button>
    </form>
    <p class="success-message" role="status" aria-live="polite">
      {{ successMessage }}
    </p>
  </section>
</template>

<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;

.create-batch {
  padding: 26px;
  border-radius: 16px;
  background: $surface;
  border: 1px solid $border;
  box-shadow: 0 5px 16px #163b2304;
}
.form-heading {
  padding-bottom: 23px;
  border-bottom: 1px solid $subtle-border;
  margin-bottom: 23px;
  h2 {
    font-size: 21px;
    font-weight: 600;
    letter-spacing: -0.5px;
  }
  p {
    color: #88948c;
    font-size: 12px;
    margin-top: 6px;
  }
}
form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.field {
  min-width: 0;
}
label {
  display: block;
  font-size: 12px;
  font-weight: 550;
  color: #4a6053;
  margin-bottom: 8px;
}
input,
select {
  width: 100%;
  min-width: 0;
  min-height: 46px;
  padding: 10px 12px;
  border: 1px solid #dfe5e0;
  border-radius: 7px;
  background: #fbfcfb;
  color: #304e3c;
  font-size: 14px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
  &:hover {
    border-color: #bccbc0;
  }
  &:focus-visible {
    outline: none;
    border-color: #54856a;
    box-shadow: 0 0 0 3px #54856a13;
  }
  &:disabled {
    opacity: 0.6;
  }
}
.field-hint {
  color: #8d9991;
  font-size: 10px;
  margin-top: 6px;
}
input[type="file"] {
  padding: 13px 10px;
  font-size: 11px;
  border-style: dashed;
  background: #f8faf8;
  min-height: 61px;
  &::file-selector-button {
    font-family: inherit;
    font-size: 11px;
    color: #4b6c56;
    background: $surface;
    border: 1px solid #d8e2d9;
    border-radius: 5px;
    padding: 7px 10px;
    margin-right: 10px;
    cursor: pointer;
  }
}
.create-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 46px;
  padding: 11px 18px;
  border: 1px solid #1e503c;
  border-radius: 7px;
  background: $accent;
  color: white;
  cursor: pointer;
  font-size: 13px;
  font-weight: 550;
  margin-top: 4px;
  transition: background 0.15s;
  &:hover {
    background: #1c4734;
  }
  &:disabled {
    opacity: 0.6;
    cursor: wait;
  }
  > span {
    font-size: 18px;
    line-height: 1;
    font-weight: 400;
  }
}
.error {
  color: #a13630;
  background: #fff4f1;
  border-radius: 6px;
  padding: 10px 12px;
  font-size: 12px;
  overflow-wrap: anywhere;
}
.success-message {
  color: #356a49;
  background: #f0f7f1;
  border-radius: 6px;
  padding: 10px 12px;
  font-size: 12px;
  margin-top: 14px;
  overflow-wrap: anywhere;
  &:empty {
    display: none;
  }
}
@media (max-width: $small) {
  .create-batch {
    padding: 21px;
  }
}
</style>
