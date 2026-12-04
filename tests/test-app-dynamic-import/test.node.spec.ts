/*!
 * SPDX-License-Identifier: CC0-1.0
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 */

import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from 'vitest'

/**
 * An app with a single entry point still loads its dynamic imports, like the views of a router, on demand.
 */
test('dynamic imports of a single entry point become their own chunk', () => {
	const js = resolve(import.meta.dirname, 'js')
	const chunks = readdirSync(js).filter((file) => file.endsWith('.chunk.mjs'))

	expect(chunks.filter((chunk) => readFileSync(resolve(js, chunk), 'utf-8').includes('loaded on demand'))).toHaveLength(1)
	expect(readFileSync(resolve(js, 'test-app-dynamic-import-main.mjs'), 'utf-8')).not.toContain('loaded on demand')
})
