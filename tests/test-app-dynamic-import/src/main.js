/*!
 * SPDX-License-Identifier: CC0-1.0
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 */

document.body.addEventListener('click', async () => {
	const { page } = await import('./page.js')
	page()
})
