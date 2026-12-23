let context: AudioContext | null = null

/** 瀏覽器只允許在使用者按下按鈕時啟用聲音，所以開始倒數時要先呼叫。 */
export function prepareSound() {
  context ??= new AudioContext()
  void context.resume()
}

export function playBeep() {
  if (!context) return
  const now = context.currentTime
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.frequency.value = 660
  gain.gain.setValueAtTime(0.2, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6)
  oscillator.connect(gain).connect(context.destination)
  oscillator.start(now)
  oscillator.stop(now + 0.6)
}
