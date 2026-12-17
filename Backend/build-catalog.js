import { writeFileSync } from 'node:fs'
import { loadCatalog } from './catalog.js'

// Parse the large CSV files once during deployment instead of on every cold start.
writeFileSync(new URL('./catalog.generated.json', import.meta.url), JSON.stringify(loadCatalog()))
