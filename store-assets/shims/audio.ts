// Store-asset capture only: no audio in the browser capture.
export function createAudioPlayer() { return { play() {}, pause() {}, remove() {}, seekTo: async () => {}, replace() {} }; }
export async function setAudioModeAsync() {}
export function useAudioPlayer() { return createAudioPlayer(); }
