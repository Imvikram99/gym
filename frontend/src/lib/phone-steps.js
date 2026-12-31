// Wrap the Capacitor proxy so Promise resolution never invokes Pedometer.then().
let bridge
export async function phoneSteps() {
  const { registerPlugin, Capacitor } = await import('@capacitor/core')
  if (!Capacitor.isPluginAvailable('Pedometer')) return { plugin: null }
  bridge ??= { plugin: registerPlugin('Pedometer') }
  return bridge
}

export async function startPhoneSteps() {
  const { plugin: steps } = await phoneSteps()
  return steps?.autoStart()
}
