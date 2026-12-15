/*!
 * SPDX-License-Identifier: CC0-1.0
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 */

import { createAppConfig } from '@nextcloud/vite-config'

// The build is already configured to emit the Vite manifest, so it must be kept
export default createAppConfig({
	main: 'src/main.js',
}, {
	assetsManifest: true,
	emptyOutputDirectory: false,
	config: {
		build: {
			outDir: 'dist',
			manifest: true,
		},
	},
})
