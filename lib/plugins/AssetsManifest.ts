/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { Manifest, ManifestChunk, Plugin } from 'vite'

import { mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

export interface AssetsManifestPluginOptions {
	/**
	 * Path of the assets manifest, relative to the build output directory
	 *
	 * @default 'assets-manifest.json'
	 */
	fileName?: string

	/**
	 * Write a REUSE `.license` file next to the assets manifest
	 *
	 * @default false
	 */
	licenseFile?: boolean
}

/**
 * Fields of a manifest record that the Nextcloud server reads.
 * Everything else is dropped, so any bundler emitting this shape can provide an assets manifest.
 */
const CONTRACT_FIELDS = ['file', 'isEntry', 'imports', 'css'] as const

export type AssetsManifestRecord = Pick<ManifestChunk, typeof CONTRACT_FIELDS[number]>

/**
 * Vite plugin to emit an assets manifest for the Nextcloud server.
 *
 * The assets manifest is a slimmed down version of the Vite build manifest:
 * Only the JavaScript chunk records with the `file`, `isEntry`, `imports` and `css` fields are kept.
 * The server uses it to resolve the scripts to preload and the stylesheets to load for an entry point.
 *
 * The raw Vite manifest is removed after the build, unless the build was already configured to emit it.
 *
 * @param options Options for the plugin
 */
export function AssetsManifestPlugin(options: AssetsManifestPluginOptions = {}): Plugin {
	const fileName = options.fileName ?? 'assets-manifest.json'
	let rawManifestName = '.vite/manifest.json'
	let keepRawManifest = false
	let outDir = ''
	let root = ''

	return {
		name: 'nextcloud-assets-manifest',
		apply: 'build',

		config(config) {
			const manifest = config.build?.manifest
			if (manifest) {
				keepRawManifest = true
				if (typeof manifest === 'string') {
					rawManifestName = manifest
				}
				return
			}
			return { build: { manifest: true } }
		},

		configResolved(config) {
			root = config.root
			outDir = resolve(config.root, config.build.outDir)
		},

		async writeBundle(_, bundle) {
			const assetsManifestPath = resolve(outDir, fileName)
			const rawManifest = bundle[rawManifestName]
			if (rawManifest?.type !== 'asset') {
				this.warn(`Vite manifest "${rawManifestName}" not found in the bundle, no assets manifest is emitted`)
				// a manifest of a previous build would reference chunks that no longer exist
				await rm(assetsManifestPath, { force: true })
				await rm(`${assetsManifestPath}.license`, { force: true })
				return
			}

			const manifest: Manifest = JSON.parse(String(rawManifest.source))
			const assetsManifest: Record<string, AssetsManifestRecord> = {}
			for (const [key, record] of Object.entries(manifest)) {
				if (!/\.m?js$/.test(record.file)) {
					continue
				}
				assetsManifest[key] = Object.fromEntries(CONTRACT_FIELDS
					.filter((field) => record[field] !== undefined)
					.map((field) => [field, record[field]])) as AssetsManifestRecord
			}
			await mkdir(dirname(assetsManifestPath), { recursive: true })
			await writeFile(assetsManifestPath, JSON.stringify(assetsManifest, null, '\t') + '\n')
			if (options.licenseFile) {
				await writeFile(`${assetsManifestPath}.license`, await licenseText(root))
			}

			if (!keepRawManifest) {
				const rawManifestPath = resolve(outDir, rawManifestName)
				await rm(rawManifestPath)
				// remove the `.vite` directory if it is now empty
				await rmdir(dirname(rawManifestPath)).catch(() => {})
			}
		},
	}
}

/**
 * REUSE license information of the assets manifest.
 * It only lists generated file names, so it is licensed as CC0-1.0 with the package authors as copyright holders.
 *
 * @param root The project root containing the `package.json`
 */
async function licenseText(root: string): Promise<string> {
	let pkg: { name?: string, author?: string | { name: string, email?: string } } = {}
	try {
		pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf-8'))
	} catch {
		// no package.json
	}
	const author = typeof pkg.author === 'object'
		? pkg.author.name + (pkg.author.email ? ` <${pkg.author.email}>` : '')
		: pkg.author ?? `${pkg.name ?? 'Nextcloud app'} developers`
	return `SPDX-License-Identifier: CC0-1.0\nSPDX-FileCopyrightText: ${author}\n`
}
