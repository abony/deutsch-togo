export function speakGerman(text: string): void {
  if (typeof window.speechSynthesis === 'undefined') return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'de-DE'
  utterance.rate = 0.9
  window.speechSynthesis.speak(utterance)
}
