import { Howl } from 'howler'
import type { Music } from '../../../types/music'
import { controllable, nowPlaying, stateControl } from '../stores/musics'

const currentSounds: { [hash: string]: Howl } = {}
let playingSound: Howl

function loadSounds(musics: Music[]): void {
  console.log(musics)
  Object.keys(currentSounds).forEach(hash => {
    if (!musics.find(music => music.hash === hash) && playingSound !== currentSounds[hash]) {
      currentSounds[hash].unload()
      delete currentSounds[hash]
    }
  })
  musics.forEach(music => {
    if (Object.keys(currentSounds).includes(music.hash)) {
      return
    }
    // html5 mode streams the file instead of decoding it entirely before playback
    currentSounds[music.hash] = new Howl({
      src: [`music://local/${encodeURIComponent(music.path)}`],
      format: ['mp3'],
      html5: true
    })
  })
}

function waitSoundFor(hash: string, callback: (howl: Howl) => void): void {
  if (!currentSounds[hash]) {
    setTimeout(() => {
      waitSoundFor(hash, callback)
    }, 10)
  } else {
    callback(currentSounds[hash])
  }
}

function playSound(music: Music): void {
  waitSoundFor(music.hash, sound => {
    playingSound = sound
    // remove listeners registered by previous plays to avoid firing them multiple times
    playingSound.off('play')
    playingSound.off('end')
    playingSound.on('play', () => {
      nowPlaying.set(true)
      // must change here to prevent duplicated control
      controllable.set(true)
      window.api.sendMusicInfo(music)
    })
    playingSound.on('end', () => {
      stateControl.set('next')
    })
    playingSound.play()
  })
}

function stopSound(): void {
  playingSound?.stop()
  playingSound?.seek(0)
}

function pauseSound(): void {
  playingSound?.pause()
}

function resumeSound(): void {
  playingSound?.play()
}

function isCurrentSound(music: Music): boolean {
  return !!playingSound && playingSound === currentSounds[music.hash]
}

function getSeek(): number {
  return playingSound?.state() === 'loaded' ? (playingSound.seek() as number) : 0
}

function getDuration(): number {
  return playingSound?.state() === 'loaded' ? playingSound.duration() : 0
}

function seekSound(seconds: number): void {
  playingSound?.seek(seconds)
}

function changeVolume(volume: number): void {
  Howler.volume(volume)
}
export {
  changeVolume,
  getDuration,
  getSeek,
  isCurrentSound,
  loadSounds,
  pauseSound,
  playSound,
  resumeSound,
  seekSound,
  stopSound
}
