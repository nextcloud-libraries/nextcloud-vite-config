/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: CC0-1.0
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from 'vitest'

test('CSS entry points are created when the entry imports an external module', () => {
	const js = readFileSync(resolve(import.meta.dirname, './js/test-css-entry-points-external-main.mjs')).toString('utf-8')
	expect(js).toMatch(/from\s*["']external-module["']/)

	expect(readFileSync(resolve(import.meta.dirname, './css/test-css-entry-points-external-main.css')).toString('utf-8'))
		.toMatch(/@import '\.\/[^.]+\.chunk\.css'/)
})
