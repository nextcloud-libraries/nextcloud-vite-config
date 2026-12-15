/*!
 * SPDX-License-Identifier: CC0-1.0
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 */

import type { ResolvedConfig } from 'vite'

import { AssetsManifestPlugin } from '@nextcloud/vite-config'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, test, vi } from 'vitest'

let root: string | undefined

afterEach(() => {
	if (root) {
		rmSync(root, { recursive: true, force: true })
	}
})

test('warns and removes a stale assets manifest if the bundle has no Vite manifest', async () => {
	root = mkdtempSync(join(tmpdir(), 'assets-manifest-'))
	mkdirSync(join(root, 'js'))
	writeFileSync(join(root, 'js/assets-manifest.json'), '{}')
	writeFileSync(join(root, 'js/assets-manifest.json.license'), '')

	const plugin = AssetsManifestPlugin({ fileName: 'js/assets-manifest.json', licenseFile: true })
	const configResolved = plugin.configResolved as (config: ResolvedConfig) => void
	configResolved({ root, build: { outDir: '' } } as ResolvedConfig)

	const warn = vi.fn()
	const writeBundle = plugin.writeBundle as (this: unknown, options: unknown, bundle: unknown) => Promise<void>
	await writeBundle.call({ warn }, {}, {})

	expect(warn).toHaveBeenCalledOnce()
	expect(existsSync(join(root, 'js/assets-manifest.json'))).toBe(false)
	expect(existsSync(join(root, 'js/assets-manifest.json.license'))).toBe(false)
})
