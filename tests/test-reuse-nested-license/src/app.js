/*!
 * SPDX-License-Identifier: CC0-1.0
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 */

import { getValue } from 'nested-license-pkg'

const el = document.createElement('div')
el.innerText = `Value: ${getValue()}`
document.querySelector('main').append(el)
