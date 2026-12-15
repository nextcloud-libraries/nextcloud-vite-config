/**
 * SPDX-FileCopyrightText: 2023 Ferdinand Thiessen <opensource@fthiessen.de>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { OutputOptions } from 'rolldown'
import type { Plugin, UserConfig, UserConfigFn } from 'vite'
import type { BaseOptions, NodePolyfillsOptions } from './baseConfig.js'
import type { AssetsManifestPluginOptions } from './plugins/AssetsManifest.js'
import type { EmptyJSDirPluginOptions } from './plugins/EmptyJSDir.js'
import type { REUSELicensesPluginOptions } from './plugins/REUSELicensesPlugin.js'

import { readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { cwd } from 'node:process'
import { replacePlugin } from 'rolldown/plugins'
import { mergeConfig } from 'vite'
import injectCSSPlugin from 'vite-plugin-css-injected-by-js'
import { createBaseConfig } from './baseConfig.js'
import { AssetsManifestPlugin } from './plugins/AssetsManifest.js'
import { CSSEntryPointsPlugin } from './plugins/CSSEntryPoints.js'
import EmptyJSDirPlugin from './plugins/EmptyJSDir.js'
import { REUSELicensesPlugin } from './plugins/REUSELicensesPlugin.js'
import { findAppinfo } from './utils/appinfo.js'

type VitePluginInjectCSSOptions = Parameters<typeof injectCSSPlugin>[0]

export interface AppOptions extends Omit<BaseOptions, 'inlineCSS'> {
	/**
	 * Override the `appName`, by default the name from the `appinfo/info.xml` and if not found the name from `package.json` is used.
	 * But if that name differs from the app id used for the Nextcloud app you need to override it.
	 */
	appName?: string

	/**
	 * Prefix to use for assets and chunks
	 *
	 * @default '{appName}-'
	 */
	assetsPrefix?: string

	/**
	 * Inject all styles inside the javascript bundle instead of emitting a .css file
	 *
	 * @default false
	 */
	inlineCSS?: boolean | VitePluginInjectCSSOptions

	/**
	 * When not using inline css and using `cssCodeSplit` this option allows to create
	 * one CSS entry file for each JS entry point instead of only one for each JS entry point with styles.
	 *
	 * @default false
	 */
	createEmptyCSSEntryPoints?: boolean

	/**
	 * Whether to empty the 'js' directory
	 * Pass `false` to disable clearing the directory,
	 * it is also possible to pass options to the plugin.
	 *
	 * @default true
	 */
	emptyOutputDirectory?: boolean | EmptyJSDirPluginOptions

	/**
	 * Inject polyfills for node packages
	 * By default all node core modules are polyfilled, including prefixed with `node:` protocol
	 *
	 * @default '{ protocolImports: true }'
	 */
	nodePolyfills?: boolean | NodePolyfillsOptions

	/**
	 * Extract license information from built assets into `.license` files
	 * This is needed to be REUSE complient.
	 *
	 * @default {}
	 */
	extractLicenseInformation?: REUSELicensesPluginOptions | false

	/**
	 * Emit an assets manifest (by default `js/assets-manifest.json`, where the Nextcloud server looks for it).
	 * It lists for every JavaScript entry point and chunk its output file, its statically imported chunks and its stylesheets,
	 * so the Nextcloud server can preload the imports and load the styles of an entry point without probing the filesystem.
	 * Paths in the manifest are relative to the output directory (the app root).
	 *
	 * @default false
	 */
	assetsManifest?: boolean | AssetsManifestPluginOptions

	/**
	 * Override the default code splitting configuration for the app build.
	 * By default, code splitting is configured to create a `shared` chunk only for modules used by all entry points
	 * and to split everything else into chunks per group of entry points using them.
	 * You can provide your own configuration to customize how the code is split into chunks.
	 *
	 * @see https://rolldown.rs/reference/OutputOptions.codeSplitting
	 */
	codeSplitting?: OutputOptions['codeSplitting']
}

/**
 * Create a vite config for your nextcloud app
 *
 * @param entries Entry points of your app
 * @param options App related options for the vite config
 * @return The vite config
 * @example
 * export default createAppConfig({
 *   main: path.resolve(path.join('src', 'main.js')),
 *   settings: path.resolve(path.join('src', 'settings.js')),
 * })
 */
export function createAppConfig(entries: { [entryAlias: string]: string }, options: AppOptions = {}): UserConfigFn {
	// Add default options
	options = {
		config: {},
		nodePolyfills: {
			protocolImports: true,
		},
		...options,
	}

	let appVersion: string

	const appinfo = findAppinfo(cwd())
	if (appinfo) {
		const content = String(readFileSync(appinfo))
		const version = content.match(/<version>([^<]+)<\/version>/i)![1]
		const id = content.match(/<id>([^<]+)<\/id>/i)![1]

		if (version) {
			appVersion = version
		}
		if (id && !options.appName) {
			options.appName = id
		}
	} else {
		appVersion = process.env.npm_package_version ?? '0.0.0'
	}

	if (!options.appName) {
		console.warn('No app name configured, falling back to name from `package.json`')
		options.appName = process.env.npm_package_name ?? 'unknown'
	}

	return createBaseConfig({
		...(options as BaseOptions),
		config: async (env) => {
			console.info(`Building ${options.appName} for ${env.mode}`)

			const assetsPrefix = (options.assetsPrefix ?? `${options.appName}-`).replaceAll(/[/\\]/g, '-')

			// This config is used to extend or override our base config
			// Make sure we get a user config and not a promise or a user config function
			const userConfig = await Promise.resolve(typeof options.config === 'function' ? options.config(env) : options.config) ?? {}

			const plugins = [] as Plugin[]
			// Inject all imported styles into the javascript bundle by creating dynamic styles on the document
			if (options.inlineCSS) {
				const plugin = injectCSSPlugin({
					dev: {
						enableDev: env.mode === 'development',
					},
					...(typeof options.inlineCSS === 'object' ? options.inlineCSS : {}),
				})
				plugins.push(...[plugin].flat())
			} else if (userConfig.build?.cssCodeSplit !== false) {
				// If not inlining CSS and using `cssCodeSplit` we need this plugin to fix https://github.com/vitejs/vite/issues/17527
				plugins.push(CSSEntryPointsPlugin({ createEmptyEntryPoints: options.createEmptyCSSEntryPoints }))
			}

			if (options.extractLicenseInformation !== false && env.mode !== 'development') {
				plugins.push(REUSELicensesPlugin(typeof options.extractLicenseInformation === 'object'
					? options.extractLicenseInformation
					: {}))
			}

			if (options.assetsManifest) {
				plugins.push(AssetsManifestPlugin({
					fileName: 'js/assets-manifest.json',
					licenseFile: options.extractLicenseInformation !== false && env.mode !== 'development',
					...(typeof options.assetsManifest === 'object' ? options.assetsManifest : {}),
				}))
			}

			// defaults to true so only not adding if explicitly set to false
			if (options?.emptyOutputDirectory !== false) {
				// Ensure `js/` is empty as we can not use the build in option (see below)
				plugins.push(EmptyJSDirPlugin(typeof options.emptyOutputDirectory === 'object'
					? options.emptyOutputDirectory
					: undefined))
			}

			// When building in serve mode (e.g. unit tests with vite) the intro option below will be ignored, so we must replace that values
			if (env.command === 'serve') {
				plugins.push(replacePlugin({
					appName: JSON.stringify(options.appName),
					appVersion: JSON.stringify(appVersion),
				}, {
					delimiters: ['\\b', '\\b'],
					preventAssignment: true,
				}))
			}

			// Extended config for apps
			const overrides: UserConfig = {
				plugins,
				// we need to set the base path, so module preloading works correctly
				// currently this is hidden behind the `experimental` options.
				experimental: {
					renderBuiltUrl(filename, { hostType }) {
						if (hostType === 'css') {
							// CSS `url()` does not support any dynamic path, so we use relative path to the css files
							return relative('../css', `../${filename}`)
						}
						return {
							// already contains the "js/" prefix as it is our output file configuration
							runtime: `window.OC.filePath('${options.appName}', '', '${filename}')`,
						}
					},
				},
				define: {
					appName: JSON.stringify(options.appName),
					appVersion: JSON.stringify(appVersion),
				},
				build: {
					// Output dir is the project root to allow main style to be generated within `/css`
					outDir: '',
					emptyOutDir: false, // ensure project root is NOT emptied!
					rolldownOptions: {
						input: {
							...entries,
						},
						output: {
							assetFileNames: (assetInfo) => {
								// Allow to customize the asset file names
								if (options.assetFileNames) {
									const customName = options.assetFileNames(assetInfo)
									if (customName) {
										return customName
									}
								}

								const [name] = assetInfo.names
								const extType = name.split('.').pop()!
								if (/png|jpe?g|svg|gif|tiff|bmp|ico|webp/i.test(extType)) {
									return 'img/[name][extname]'
								} else if (/css/i.test(extType)) {
									if (userConfig.build?.cssCodeSplit !== false) {
										// we need hashed css name for css chunks as a cache buster
										if (env.mode === 'production') {
											return 'css/[hash].css'
										}
										return 'css/[name]-[hash].css'
									}
									return `css/${assetsPrefix}[name].css`
								} else if (/woff2?|ttf|otf/i.test(extType)) {
									return 'css/fonts/[name][extname]'
								}
								return 'dist/[name]-[hash][extname]'
							},
							entryFileNames: () => {
								return `js/${assetsPrefix}[name].mjs`
							},
							chunkFileNames: () => {
								if (env.mode === 'production') {
									// shorter names in production reduce also imports and so filesize
									return 'js/[hash].chunk.mjs'
								}
								return 'js/[name]-[hash].chunk.mjs'
							},
							comments: !(options.minify ?? env.mode === 'production'),
							strictExecutionOrder: true,
							// Grouped for one entry point too: `false` would inline its dynamic imports
							codeSplitting: options.codeSplitting ?? {
								// No `maxSize` here because of rolldown bug: https://github.com/rolldown/rolldown/issues/10718
								// `maxSize` chunking is applied before tree shaking -> adds unnecessary chunks and increases the size of the final build
								groups: [
									// Only modules used by all entry points go into the `shared` chunk, so that
									// light entry points (e.g. settings sections) do not load the code of all other entries.
									// At least 2, so that for a single entry point modules of dynamic imports stay in their own chunks.
									{ name: 'shared', minShareCount: Math.max(2, Object.keys(entries).length) },
									{ name: 'common', entriesAware: true },
								],
							},
						},
					},
				},
			}

			return mergeConfig(overrides, userConfig)
		},
	})
}
