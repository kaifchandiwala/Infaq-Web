/** Downloads rows as a CSV that Excel opens correctly, Hindi included. */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const raw = String(cell)
          // A cell that starts like a formula would run in Excel.
          const safe = typeof cell === 'string' && /^[\s]*[=+@-]/.test(raw) ? "'" + raw : raw
          return '"' + safe.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
