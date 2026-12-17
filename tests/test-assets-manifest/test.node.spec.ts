/*!
 * SPDX-License-Identifier: CC0-1.0
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 */

import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'

type AssetsManifest = Record<string, { file: string, isEntry?: boolean, imports?: string[], css?: string[] }>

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

const outDir = import.meta.dirname
const manifest = readManifest(outDir)

describe('assets manifest', () => {
	test('lists the entry points by source path', () => {
		expect(manifest['src/main.js']).toMatchObject({ file: 'js/test-assets-manifest-main.mjs', isEntry: true })
		expect(manifest['src/settings.js']).toMatchObject({ file: 'js/test-assets-manifest-settings.mjs', isEntry: true })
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
		expect(manifest['src/lazy.js']).toBeDefined()
		expect(manifest['src/main.js'].imports).not.toContain('src/lazy.js')
	})

	test('the stylesheets of the import closure are listed', () => {
		const mainCss = cssClosure(manifest, 'src/main.js')
			.map((file) => readFileSync(resolve(outDir, file), 'utf-8'))
			.join('\n')
		expect(mainCss).toContain('#010203')
		expect(mainCss).toContain('#040506')

		const settingsCss = cssClosure(manifest, 'src/settings.js')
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

	test('the raw Vite manifest is kept when the build is configured to emit it', () => {
		const distDir = resolve(outDir, 'dist')
		expect(readManifest(distDir)['src/main.js']).toMatchObject({ file: 'js/test-assets-manifest-main.mjs', isEntry: true })
		expect(existsSync(resolve(distDir, '.vite/manifest.json'))).toBe(true)
	})
})
