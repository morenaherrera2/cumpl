import { describe, expect, it } from 'vitest'
import { createCsv } from './export'

describe('CSV export', () => {
  it('includes UTF-8 BOM, semicolon separator and escaped quotes', () => {
    const csv = createCsv([['Nombre', 'Puntos'], ['Ana "A"', 1200]])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('"Nombre";"Puntos"')
    expect(csv).toContain('"Ana ""A""";"1200"')
  })
})
