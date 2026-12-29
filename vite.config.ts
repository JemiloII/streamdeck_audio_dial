import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin, type UserConfig } from 'vite';

const PLUGIN_FOLDER = 'com.shibiko.audiodial.sdPlugin';

const modulePackageFile: Plugin = {
  name: 'module-package-file',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'package.json',
      source: '{ "type": "module" }\n',
    });
  },
};

const pluginBuild: UserConfig = {
  plugins: [modulePackageFile],
  ssr: { noExternal: true },
  build: {
    ssr: 'src/plugin/plugin.ts',
    target: 'node24',
    outDir: `${PLUGIN_FOLDER}/bin`,
    emptyOutDir: false,
    minify: false,
    rolldownOptions: { output: { entryFileNames: 'plugin.js', format: 'es' } },
  },
};

const inspectorBuild: UserConfig = {
  plugins: [react()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: `${PLUGIN_FOLDER}/ui`,
    emptyOutDir: false,
    lib: {
      entry: 'src/inspector/main.tsx',
      formats: ['iife'],
      name: 'AudioDialInspector',
      fileName: () => 'output_switch.js',
      cssFileName: 'output_switch',
    },
  },
};

export default defineConfig(({ mode }) => (mode === 'plugin' ? pluginBuild : inspectorBuild));
