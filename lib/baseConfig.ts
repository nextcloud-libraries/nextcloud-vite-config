/**
 * SPDX-FileCopyrightText: 2023 Ferdinand Thiessen <opensource@fthiessen.de>
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { CoreJSPluginOptions } from 'rollup-plugin-corejs'
import type { Plugin, Rolldown, UserConfig, UserConfigExport, UserConfigFn } from 'vite'

import vue from '@vitejs/plugin-vue'
import browserslistToEsbuild from 'browserslist-to-esbuild'
import { replacePlugin } from 'rolldown/plugins'
import { corejsPlugin } from 'rollup-plugin-corejs'
import { mergeConfig } from 'vite'
import { nodePolyfills } from 'vite-plugin-node-polyfills'
import { setNodeEnvFromMode } from './utils/nodeEnv.js'

export type NodePolyfillsOptions = Parameters<typeof nodePolyfills>[0]

export interface BaseOptions {
	/** Strings to replace within your code */
	replace?: Record<string, string>
	/**
	 * Inject all styles inside the javascript bundle instead of emitting a .css file
	 *
	 * @default false
	 */
	inlineCSS?: boolean
	/**
	 * Whether to minify the output
	 *
	 * @default isProduction Minify on production, do not on development
	 */
	minify?: boolean
	/**
	 * Inject polyfills for node packages
	 *
	 * @default false Disabled to reduce buildtime
	 */
	nodePolyfills?: boolean | NodePolyfillsOptions
	/**
	 * Enable and adjust settings for core-js polyfills
	 *
	 * By default disabled as Nextcloud core already includes the `core-js/stable` polyfills globally
	 */
	coreJS?: CoreJSPluginOptions
	/**
	 * Customize the asset file names.
	 * Similar to `output.assetFileNames` in rolldown config,
	 * but if returns undefined, then this config defaults is be used.
	 *
	 * @example Move CSS styles to `styles/style.css` instead of the default `css/[entrypoint-name].css`:
	 *          (chunkInfo) => chunkInfo.names[0].endsWith('.css') ? 'styles/style.css' : undefined
	 */
	assetFileNames?: (chunkInfo: Rolldown.PreRenderedAsset) => string | undefined
	/**
	 * Tell the Vue 3 template compiler which tags are custom elements, rather
	 * than components to resolve, e.g. `<nc-viewer-file>` from
	 * `@nextcloud/viewer`. Without it Vue tries to resolve such a tag as a
	 * component and warns on every render.
	 *
	 * Match tags explicitly: a prefix like `nc-` would also catch
	 * `<nc-button>` written for the `NcButton` component.
	 *
	 * @example (tag) => tag === 'nc-viewer-file'
	 */
	isCustomElement?: (tag: string) => boolean
	/**
	 * Vite config to override or extend the base config
	 */
	config?: UserConfigExport
}

/**
 * Create a basic configuration
 *
 * @param options Options to use
 */
export function createBaseConfig(options: BaseOptions = {}): UserConfigFn {
	return async (env) => {
		setNodeEnvFromMode(env)

		// get current build mode which is not necessary the same as the current `process.env`
		const { mode } = env
		const isDev = mode === 'development'
		// Set default values for optional options
		options = { minify: !isDev, replace: {}, config: {}, ...options }

		// This config is used to extend or override our base config
		// Make sure we get a user config and not a promise or a user config function
		const userConfig = await Promise.resolve(typeof options.config === 'function' ? options.config(env) : options.config)

		const plugins: Plugin[] = []
		// Add polyfills for node packages
		if (options?.nodePolyfills) {
			plugins.push(...nodePolyfills(typeof options.nodePolyfills === 'object' ? options.nodePolyfills : {}))
		}

		// Replace global variables, built-in `define` option does not work (replaces also strings in 'node_modules/')
		if (Object.keys(options.replace ?? {}).length > 0) {
			plugins.push(replacePlugin(options.replace, {
				preventAssignment: true,
				delimiters: ['\\b', '\\b'],
			}) as unknown as Plugin)
		}

		// Add required polyfills, by default browserslist config is used
		if (options.coreJS !== undefined) {
			plugins.push(corejsPlugin(options.coreJS) as unknown as Plugin)
		}

		return mergeConfig(
			{
				plugins: [
				// Add vue 3 support
					vue({
						isProduction: !isDev,
						style: {
							trim: true,
						},
						template: options.isCustomElement
							? { compilerOptions: { isCustomElement: options.isCustomElement } }
							: undefined,
					}),
					// Add custom plugins
					...plugins,
				],
				oxc: {
					target: browserslistToEsbuild(),
				},
				build: {
					minify: !!options.minify,
					cssTarget: browserslistToEsbuild(),
					sourcemap: true,
					target: browserslistToEsbuild(),
				},
			} satisfies UserConfig,
			// Add overrides from user config
			userConfig as UserConfig,
		)
	}
}
