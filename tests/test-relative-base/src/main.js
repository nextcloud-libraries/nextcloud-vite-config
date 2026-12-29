import icon from './icon.svg'
import './main.css'

export const iconUrl = icon

export function loadLazy() {
	return import('./lazy.js')
}
