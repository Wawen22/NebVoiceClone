import { createRoot } from 'react-dom/client'
import { TestConsole } from './TestConsole'
import { connectCompanion } from './transport'
import { connectRemoteCompanion } from './remoteTransport'
import './companion.css'

const connect = location.protocol === 'https:' ? connectRemoteCompanion : connectCompanion
createRoot(document.getElementById('root')!).render(<TestConsole connect={connect} companion />)
