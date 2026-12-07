/*!
 * SPDX-License-Identifier: CC0-1.0
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 */

import type { ConfigEnv } from 'vite'

import { createAppConfig } from '@nextcloud/vite-config'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, expect, test } from 'vitest'

const originalNodeEnv = process.env.NODE_ENV

afterEach(() => {
	process.env.NODE_ENV = originalNodeEnv
})

/**
 * Resolve the app config and return `NODE_ENV` afterwards.
 *
 * @param env - The Vite config environment
 * @param nodeEnv - `NODE_ENV` before the config is resolved
 */
async function nodeEnvAfterConfig(env: ConfigEnv, nodeEnv: string | undefined) {
	if (nodeEnv === undefined) {
		delete process.env.NODE_ENV
	} else {
		process.env.NODE_ENV = nodeEnv
	}
	await createAppConfig({ main: 'src/main.js' })(env)
	return process.env.NODE_ENV
}

test('a development build bundles the development code', () => {
	const code = readFileSync(resolve(import.meta.dirname, './js/test-node-env-main.mjs'), 'utf-8')

	expect(code).toContain('NODE_ENV=development')
	expect(code).toContain('DEV=true')
})

test.each([
	// NODE_ENV as set by Vite before loading the config
	['build', 'development', 'production', 'development'],
	['build', 'test', 'production', 'development'],
	['build', 'production', 'production', 'production'],
	['build', 'staging', 'production', 'production'],
	['serve', 'development', 'development', 'development'],
	['serve', 'test', 'development', 'development'],
	['serve', 'production', 'development', 'development'],
	// NODE_ENV not set at all
	['build', 'development', undefined, 'development'],
	['build', 'test', undefined, 'development'],
	['build', 'production', undefined, undefined],
	['build', 'staging', undefined, undefined],
] as const)('%s in mode %s with NODE_ENV=%s sets NODE_ENV=%s', async (command, mode, nodeEnv, expected) => {
	expect(await nodeEnvAfterConfig({ command, mode }, nodeEnv)).toBe(expected)
})

test('preview in mode development sets NODE_ENV=development', async () => {
	expect(await nodeEnvAfterConfig({ command: 'serve', mode: 'development', isPreview: true }, 'production')).toBe('development')
})

test.each([
	['build', 'development', 'test'],
	['build', 'test', 'staging'],
	['serve', 'development', 'production'],
	['serve', 'production', 'test'],
] as const)('%s in mode %s keeps an explicit NODE_ENV=%s', async (command, mode, nodeEnv) => {
	expect(await nodeEnvAfterConfig({ command, mode }, nodeEnv)).toBe(nodeEnv)
})
