import { createRoot } from 'react-dom/client'
import { TestConsole } from './TestConsole'
import { connectCompanion } from './transport'
import './companion.css'

createRoot(document.getElementById('root')!).render(<TestConsole connect={connectCompanion} companion />)
