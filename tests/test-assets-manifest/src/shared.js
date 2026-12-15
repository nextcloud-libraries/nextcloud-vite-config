/*!
 * SPDX-License-Identifier: CC0-1.0
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 */

import './shared.css'

export function shared(name) {
	document.querySelector('#content')?.append(name)
}
