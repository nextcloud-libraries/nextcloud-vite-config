/*!
 * SPDX-License-Identifier: CC0-1.0
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from 'vitest'

test('nested package.json without license falls back to the parent package license', () => {
	const content = readFileSync(resolve(import.meta.dirname, './js/test-reuse-nested-license-app.mjs.license'), 'utf8')
	// The nested esm/package.json has no license, the parent package.json is MIT
	expect(content).toContain('- nested-license-pkg\n\t- version: 1.0.0\n\t- license: MIT\n')
	expect(content).not.toContain('undefined')
})
