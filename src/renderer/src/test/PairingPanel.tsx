import { useState } from 'react'
import { QrCode, Unplug } from 'lucide-react'
import type { PairingInfo, TestCommand } from '../../../shared/nebTest'
import type { SendCommand } from './TestConsole'

export function PairingPanel({ info, send, pending }: {
  info: PairingInfo
  send: SendCommand
  pending?: TestCommand['action']
}): React.JSX.Element {
  const [selected, setSelected] = useState('')
  const [allowed, setAllowed] = useState('')
  const [internet, setInternet] = useState(false)
  const online = info.mode === 'internet' || (!info.qr && !info.address && internet)
  const address = info.addresses.includes(selected) ? selected : info.addresses[0]
  return <aside className="nt-pair">
    {info.error && <p role="status" className="nt-alert">{info.error}</p>}
    {info.connected
      ? <>
          <strong className="nt-accent">Telefono collegato{online ? ' via Internet' : ''}</strong>
          <p>Puoi ridurre NEB a icona. Lascia aperti NEB e la scheda sul PC per gestire l’esercizio dal telefono.</p>
        </>
      : <>
          <p>{online ? 'Inquadra il QR dal telefono. Non serve condividere il Wi-Fi del PC.' : 'Collega il telefono alla stessa rete Wi-Fi del PC e inquadra il codice QR con la fotocamera.'}</p>
          {info.qr
            ? <>
                <img className="nt-qr" src={info.qr} alt="Codice QR per collegare NEB Companion" />
                {info.expiresAt && <span>Valido fino alle {new Date(info.expiresAt).toLocaleTimeString('it-IT')}</span>}
                {info.url && <span className="nt-meta">{new URL(info.url).origin}</span>}
                {info.address && info.address !== '127.0.0.1' && <>
                  <p role="status">{info.reached ? 'Pagina raggiunta. Apri il QR nel browser completo del telefono per completare il collegamento.' : 'In attesa della prima apertura. Se la pagina non si carica, controlla il Wi-Fi e il firewall.'}</p>
                  <details>
                    <summary>Problemi di connessione?</summary>
                    <p>Usa la stessa rete Wi-Fi, evita la rete ospiti e apri il QR in Safari o Chrome. Verifica che il browser usi http://.</p>
                    <button disabled={!!pending} onClick={async () => {
                      if (await send({ action: 'allowPhone' })) setAllowed(info.address ?? '')
                    }}>Configura firewall Windows</button>
                    {allowed === info.address && <p role="status">Regola configurata. Scansiona di nuovo il QR.</p>}
                  </details>
                </>}
                {info.url && <details><summary>Mostra link di accesso</summary><code>{info.url}</code></details>}
              </>
            : <>
                <label>Collegamento
                  <select value={internet ? 'internet' : 'lan'} onChange={event => setInternet(event.target.value === 'internet')}>
                    <option value="lan">Rete locale</option>
                    <option value="internet">Internet</option>
                  </select>
                </label>
                {!internet && address && <label>Indirizzo del PC
                  <select value={address} onChange={(event) => setSelected(event.target.value)}>
                    {info.addresses.map((ip) => <option key={ip} value={ip}>{ip}{ip === '127.0.0.1' ? ' · solo su questo PC' : ''}</option>)}
                  </select>
                </label>}
                {!internet && !address && <p className="nt-alert">Nessun indirizzo di rete disponibile. Verifica la connessione del PC.</p>}
                <button className="nt-primary" disabled={!!pending || (!internet && !address)} onClick={() => void send(internet ? { action: 'pair', mode: 'internet' } : { action: 'pair', address })}>
                  <QrCode />{pending === 'pair' ? 'Generazione…' : 'Genera codice QR'}
                </button>
              </>}
          <p className="nt-meta">{online ? 'I messaggi sono cifrati prima di lasciare i dispositivi. Condividi il QR solo con il tuo telefono.' : 'Il collegamento non è cifrato. Usa una rete privata affidabile. Chi ha il codice può leggere la pagina acquisita e controllare la sessione.'}</p>
        </>}
    {(info.address || info.connected || info.qr) && <button disabled={pending === 'unpair'} onClick={() => void send({ action: 'unpair' })}>
      <Unplug />{info.connected ? 'Scollega telefono' : 'Annulla collegamento'}
    </button>}
  </aside>
}
