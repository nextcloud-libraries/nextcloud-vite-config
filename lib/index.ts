/**
 * SPDX-FileCopyrightText: 2023 Ferdinand Thiessen <opensource@fthiessen.de>
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

export type { BaseOptions } from './baseConfig.js'
export type { AppOptions } from './appConfig.ts'
export type { LibraryOptions } from './libConfig.js'
export type { AssetsManifestPluginOptions, AssetsManifestRecord } from './plugins/AssetsManifest.js'

export { createBaseConfig } from './baseConfig.js'
export { createAppConfig } from './appConfig.js'
export { createLibConfig } from './libConfig.js'
export { AssetsManifestPlugin } from './plugins/AssetsManifest.js'
