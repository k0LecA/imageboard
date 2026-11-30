import js from "@eslint/js";
import globals from "globals";
import { defineConfig } from "eslint/config";
import sonarjs from "eslint-plugin-sonarjs";

export default defineConfig([
  {
    files: ["**/*.{js,mjs,cjs}"],
    plugins: { js, sonarjs },
    extends: ["js/recommended"],
    languageOptions: {
      globals: globals.node
    },
    rules: {
      "complexity": ["warn", 0],
      "sonarjs/cognitive-complexity": ["warn", 0],
      "no-unused-vars": ["error", {
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_"
      }]
    }
  },
]);