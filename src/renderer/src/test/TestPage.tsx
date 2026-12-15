import { TestConsole, type TestConnection } from './TestConsole'

const connectDesktop: TestConnection = (onState, onConnection) => {
  let version = 0
  const unsubscribe = window.neb.onTestState((state) => {
    version++
    onState(state)
  })

  // An IPC snapshot can arrive after a newer event, including while pairing.
  void window.neb.getTestState().then((state) => {
    if (!version) onState(state)
  }).catch((error: unknown) => {
    if (!version) onConnection(error instanceof Error ? error.message : String(error))
  })

  return {
    async send(command) {
      const before = version
      const next = await window.neb.testCommand(command)
      if (before === version) onState(next)
    },
    close() {
      version++
      unsubscribe()
    }
  }
}

export function TestPage(): React.JSX.Element {
  return <TestConsole connect={connectDesktop} />
}
