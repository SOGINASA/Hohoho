/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_USE_MOCKS?: string;
  readonly VITE_FEATURE_GIFT_ASSISTANT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
