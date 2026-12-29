import { expect, test } from 'vitest'

const appRoot = new URL('./', import.meta.url)

test('imported assets resolve relative to the app directory', async () => {
	const { iconUrl } = await import('./js/test-relative-base-main.mjs')

	const image = new Image()
	image.src = iconUrl
	await image.decode()

	expect(image.src).toBe(new URL('img/icon.svg', appRoot).href)
	expect(image.naturalWidth).toBe(16)
})

test('dynamically imported modules and their CSS load correctly', async () => {
	const { loadLazy } = await import('./js/test-relative-base-main.mjs')

	const element = document.createElement('div')
	element.className = 'relative-base-lazy'
	document.body.append(element)

	try {
		const { message } = await loadLazy()

		expect(message).toBe('Lazy module loaded')
		expect(getComputedStyle(element).color).toBe('rgb(12, 34, 56)')
	} finally {
		element.remove()
	}
})

test('CSS assets resolve relative to the stylesheet', async () => {
	const stylesheet = document.createElement('link')
	stylesheet.rel = 'stylesheet'
	stylesheet.href = new URL(
		'css/test-relative-base-main.css',
		appRoot,
	).href

	const loaded = new Promise<void>((resolve, reject) => {
		stylesheet.onload = () => resolve()
		stylesheet.onerror = () => reject(new Error('Stylesheet failed to load'))
	})

	const element = document.createElement('div')
	element.className = 'relative-base-test'

	document.head.append(stylesheet)
	document.body.append(element)

	try {
		await loaded

		expect(getComputedStyle(element).backgroundImage)
			.toContain(new URL('img/icon.svg', appRoot).href)
	} finally {
		element.remove()
		stylesheet.remove()
	}
})
