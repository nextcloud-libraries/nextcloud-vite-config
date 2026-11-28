/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: CC0-1.0
 */

import { createAppConfig } from '@nextcloud/vite-config'

export default createAppConfig({
	main: 'src/main.js',
}, {
	config: {
		build: {
			rollupOptions: {
				// e.g. provided by an import map
				external: ['external-module'],
			},
		},
	},
})
