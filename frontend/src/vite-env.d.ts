/// <reference types="vite/client" />
/// <reference types="@testing-library/jest-dom/vitest" />

interface ImportMetaEnv {
  readonly VITE_METIS_PREVIEW?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
