/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { Manifest, ManifestChunk, Plugin } from 'vite'

import { mkdir, rm, rmdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

export interface AssetsManifestPluginOptions {
	/**
	 * Path of the assets manifest, relative to the build output directory
	 *
	 * @default 'assets-manifest.json'
	 */
	fileName?: string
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
			outDir = resolve(config.root, config.build.outDir)
		},

		async writeBundle(_, bundle) {
			const rawManifest = bundle[rawManifestName]
			if (rawManifest?.type !== 'asset') {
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
			const assetsManifestPath = resolve(outDir, fileName)
			await mkdir(dirname(assetsManifestPath), { recursive: true })
			await writeFile(assetsManifestPath, JSON.stringify(assetsManifest, null, '\t') + '\n')

			if (!keepRawManifest) {
				const rawManifestPath = resolve(outDir, rawManifestName)
				await rm(rawManifestPath)
				// remove the `.vite` directory if it is now empty
				await rmdir(dirname(rawManifestPath)).catch(() => {})
			}
		},
	}
}
