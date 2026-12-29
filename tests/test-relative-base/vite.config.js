import { createAppConfig } from '@nextcloud/vite-config'

export default createAppConfig({
	main: 'src/main.js',
}, {
	config: {
		build: {
			// Ensure the test exercises URL resolution, not data URLs.
			assetsInlineLimit: 0,
		},
	},
})
