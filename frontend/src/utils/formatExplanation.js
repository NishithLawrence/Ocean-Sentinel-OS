// Round displayed decimal values only. API probabilities and risk calculations stay unchanged.
export function formatExplanation(value) {
  if (typeof value !== 'string') return value
  return value.replace(/(?<![\w.])\d+\.\d{3,}(?![\w.])/g, (decimal) =>
    Number(decimal).toFixed(2).replace(/\.?0+$/, ''),
  )
}
