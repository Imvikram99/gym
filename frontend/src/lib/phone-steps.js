let native
export async function phoneSteps() {
  const { registerPlugin, Capacitor } = await import('@capacitor/core')
  if (!Capacitor.isPluginAvailable('Pedometer')) return null
  native ??= registerPlugin('Pedometer')
  return native
}

export async function startPhoneSteps() {
  const steps = await phoneSteps()
  return steps?.autoStart()
}
