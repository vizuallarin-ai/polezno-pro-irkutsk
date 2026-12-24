import type { CSSProperties } from 'react'

export type CropPoint = { x: number; y: number; zoom: number }
export type EditorialCrop = { v: 1; desktop: CropPoint; mobile?: CropPoint }
export const DEFAULT_POINT: CropPoint = { x: 50, y: 50, zoom: 1 }
function plain(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function point(value: unknown): value is CropPoint {
  if (!plain(value) || Object.keys(value).some(k => !['x','y','zoom'].includes(k))) return false
  return (['x','y','zoom'] as const).every(k => typeof value[k] === 'number' && Number.isFinite(value[k]) && value[k] >= (k === 'zoom' ? 1 : 0) && value[k] <= (k === 'zoom' ? 2.5 : 100))
}
export function readEditorialCrop(value: unknown): EditorialCrop | undefined {
  if (!plain(value) || value.v !== 1 || Object.keys(value).some(k => !['v','desktop','mobile'].includes(k)) || !point(value.desktop) || (value.mobile !== undefined && !point(value.mobile))) return
  return { v: 1, desktop: value.desktop, ...(value.mobile ? { mobile: value.mobile } : {}) }
}
export function validateEditorialCrop(value: unknown) {
  return value == null || !!readEditorialCrop(value) || 'Некорректные настройки кадрирования. Сбросьте кадр и задайте его заново.'
}
export function mediaEditorialCrop(media: unknown) {
  return plain(media) && media.visibility !== 'private' ? readEditorialCrop(media.editorialCrop) : undefined
}
export function position(p: CropPoint) { return p.x + '% ' + p.y + '%' }
export function editorialCropProps(crop?: EditorialCrop) {
  if (!crop) return {}
  const d=crop.desktop, m=crop.mobile ?? d
  return { 'data-editorial-crop': 'true', style: {
    '--crop-pos-d': position(d), '--crop-pos-m':position(m), '--crop-zoom-d':d.zoom, '--crop-zoom-m':m.zoom,
  } as CSSProperties }
}
