/*!
 * SPDX-License-Identifier: CC0-1.0
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 */

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { expect, test } from 'vitest'

/**
 * Collect the contents of an entry point and all chunks it statically imports (transitively).
 */
function staticImportClosure(entryFile: string): string {
	const visited = new Set<string>()
	const contents: string[] = []
	const visit = (file: string) => {
		const absolute = resolve(dirname(entryFile), file)
		if (visited.has(absolute)) {
			return
		}
		visited.add(absolute)
		const content = readFileSync(absolute, 'utf-8')
		contents.push(content)
		// static imports only: `import ... from './x'` / `import './x'` / `export ... from './x'`, not `import('./x')`
		const importRegexes = [
			/from\s*['"](\.[^'"]+)['"]/g,
			/import\s*['"](\.[^'"]+)['"]/g,
		]
		for (const importRegex of importRegexes) {
			for (const match of content.matchAll(importRegex)) {
				visit(match[1])
			}
		}
	}
	visit(entryFile)
	return contents.join('\n')
}

const jsDir = resolve(import.meta.dirname, './js')

test('module used by all entry points is in a chunk loaded by every entry point', () => {
	for (const entry of ['main', 'settings', 'admin']) {
		const closure = staticImportClosure(resolve(jsDir, `./test-code-splitting-${entry}.mjs`))
		expect(closure).toContain('shared-by-all-entries-marker')
	}
})

test('module used by only some entry points is not loaded by the other entry points', () => {
	const mainClosure = staticImportClosure(resolve(jsDir, './test-code-splitting-main.mjs'))
	expect(mainClosure).not.toContain('shared-by-subset-only-marker')

	for (const entry of ['settings', 'admin']) {
		const closure = staticImportClosure(resolve(jsDir, `./test-code-splitting-${entry}.mjs`))
		expect(closure).toContain('shared-by-subset-only-marker')
	}
})
