/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { ConfigEnv } from 'vite'

/**
 * Set `NODE_ENV` to `development` for the `development` and `test` modes,
 * unless the user set `NODE_ENV` themselves.
 *
 * Vite sets `NODE_ENV` to its default for the command before it loads the config,
 * so a value equal to that default is treated as not set by the user.
 *
 * @param env - The Vite config environment
 */
export function setNodeEnvFromMode(env: ConfigEnv): void {
	const viteDefault = env.command === 'build' || env.isPreview ? 'production' : 'development'
	const nodeEnv = process.env.NODE_ENV
	if (nodeEnv !== undefined && nodeEnv !== viteDefault) {
		return
	}

	if (env.mode === 'development' || env.mode === 'test') {
		process.env.NODE_ENV = 'development'
	}
}
