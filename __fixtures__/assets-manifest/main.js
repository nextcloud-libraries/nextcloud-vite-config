/*!
 * SPDX-License-Identifier: CC0-1.0
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 */

import { shared } from './shared.js'

import './main.css'

shared('main')
document.querySelector('#content')?.addEventListener('click', () => import('./lazy.js'))
