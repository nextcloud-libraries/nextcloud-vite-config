/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { ResolvedConfig } from 'vite'
import type { AppOptions } from '../lib/appConfig.ts'

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'vite'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { createAppConfig } from '../lib/appConfig.ts'
import { AssetsManifestPlugin } from '../lib/plugins/AssetsManifest.ts'

type AssetsManifest = Record<string, { file: string, isEntry?: boolean, imports?: string[], css?: string[] }>

const fixture = resolve(import.meta.dirname, '../__fixtures__/assets-manifest')
const roots: string[] = []

/**
 * Build the fixture app in a temporary directory, as the app config emits into the project root
 *
 * @param entries Entry points of the app
 * @param options Options for the app config
 * @return The temporary project root
 */
async function buildApp(entries: string[], options: AppOptions = {}): Promise<string> {
	const root = mkdtempSync(join(tmpdir(), 'assets-manifest-'))
	roots.push(root)
	cpSync(fixture, root, { recursive: true })
	writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'test-assets-manifest', license: 'CC0-1.0' }))

	const config = await createAppConfig(
		Object.fromEntries(entries.map((entry) => [entry, resolve(root, `${entry}.js`)])),
		{ appName: 'test-assets-manifest', assetsManifest: true, emptyOutputDirectory: false, ...options },
	)({ command: 'build', mode: 'production' })
	await build({ ...config, root, configFile: false, logLevel: 'silent' })
	return root
}

/**
 * Read the assets manifest of a build output directory
 *
 * @param outDir The build output directory
 */
function readManifest(outDir: string): AssetsManifest {
	return JSON.parse(readFileSync(resolve(outDir, 'js/assets-manifest.json'), 'utf-8'))
}

/**
 * Collect the stylesheets of a record and all records it statically imports (transitively)
 *
 * @param manifest The assets manifest
 * @param key The key of the record
 * @param visited Already visited records
 */
function cssClosure(manifest: AssetsManifest, key: string, visited = new Set<string>()): string[] {
	if (visited.has(key)) {
		return []
	}
	visited.add(key)
	return [
		...(manifest[key].css ?? []),
		...(manifest[key].imports ?? []).flatMap((importKey) => cssClosure(manifest, importKey, visited)),
	]
}

afterAll(() => {
	for (const root of roots) {
		rmSync(root, { recursive: true, force: true })
	}
})

describe('assets manifest', () => {
	let outDir: string
	let manifest: AssetsManifest

	beforeAll(async () => {
		outDir = await buildApp(['main', 'settings'])
		manifest = readManifest(outDir)
	})

	test('lists the entry points by source path', () => {
		expect(manifest['main.js']).toMatchObject({ file: 'js/test-assets-manifest-main.mjs', isEntry: true })
		expect(manifest['settings.js']).toMatchObject({ file: 'js/test-assets-manifest-settings.mjs', isEntry: true })
	})

	test('only contains JavaScript records with the contract fields', () => {
		for (const record of Object.values(manifest)) {
			expect(record.file).toMatch(/\.m?js$/)
			expect(['file', 'isEntry', 'imports', 'css']).toEqual(expect.arrayContaining(Object.keys(record)))
		}
	})

	test('paths are relative to the output directory and exist', () => {
		for (const record of Object.values(manifest)) {
			for (const file of [record.file, ...(record.css ?? [])]) {
				expect(existsSync(resolve(outDir, file)), file).toBe(true)
			}
		}
	})

	test('imports reference records of the manifest', () => {
		for (const record of Object.values(manifest)) {
			for (const importKey of record.imports ?? []) {
				expect(manifest).toHaveProperty([importKey])
			}
		}
	})

	test('dynamic imports are not part of the static imports', () => {
		expect(manifest['lazy.js']).toBeDefined()
		expect(manifest['main.js'].imports ?? []).not.toContain('lazy.js')
	})

	test('the stylesheets of the import closure are listed', () => {
		const mainCss = cssClosure(manifest, 'main.js')
			.map((file) => readFileSync(resolve(outDir, file), 'utf-8'))
			.join('\n')
		expect(mainCss).toContain('#010203')
		expect(mainCss).toContain('#040506')

		const settingsCss = cssClosure(manifest, 'settings.js')
			.map((file) => readFileSync(resolve(outDir, file), 'utf-8'))
			.join('\n')
		expect(settingsCss).not.toContain('#010203')
		expect(settingsCss).toContain('#040506')
	})

	test('has REUSE license information', () => {
		const license = readFileSync(resolve(outDir, 'js/assets-manifest.json.license'), 'utf-8')
		// REUSE-IgnoreStart
		expect(license).toContain('SPDX-License-Identifier: CC0-1.0')
		expect(license).toContain('SPDX-FileCopyrightText: test-assets-manifest developers')
		// REUSE-IgnoreEnd
	})

	test('the raw Vite manifest is removed', () => {
		expect(existsSync(resolve(outDir, '.vite'))).toBe(false)
	})

	test('the raw Vite manifest is kept when the build is configured to emit it', async () => {
		const outDir = await buildApp(['main'], { config: { build: { manifest: true } } })
		expect(readManifest(outDir)['main.js']).toMatchObject({ file: 'js/test-assets-manifest-main.mjs', isEntry: true })
		expect(existsSync(resolve(outDir, '.vite/manifest.json'))).toBe(true)
	})
})

test('warns and removes a stale assets manifest if the bundle has no Vite manifest', async () => {
	const root = mkdtempSync(join(tmpdir(), 'assets-manifest-'))
	roots.push(root)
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
