<script lang="ts">
  import { onDestroy, onMount } from 'svelte'

  import { getDuration, getSeek, seekSound } from '../lib/player'

  let position = 0
  let duration = 0
  let dragging = false
  let timer: ReturnType<typeof setInterval>

  $: ratio = duration > 0 ? (position / duration) * 100 : 0
  $: seekBackground = `linear-gradient(to right, #86a5b1 ${ratio}%, rgba(0, 0, 0, 0) ${ratio}%)`

  function update(): void {
    duration = getDuration()
    // don't overwrite the position while the user is dragging the bar
    if (!dragging) {
      position = getSeek()
    }
  }

  function startDrag(): void {
    dragging = true
  }

  function seek(): void {
    seekSound(position)
    dragging = false
  }

  onMount(() => {
    timer = setInterval(update, 200)
  })

  onDestroy(() => {
    clearInterval(timer)
  })
</script>

<div id="seekbar">
  <input
    type="range"
    bind:value={position}
    min="0"
    max={duration}
    step="0.1"
    disabled={duration === 0}
    style="background: {seekBackground};"
    on:input={startDrag}
    on:change={seek}
  />
</div>

<style lang="scss">
  #seekbar {
    display: flex;
    width: 100%;

    input {
      flex: 1;
      height: 24px;
      margin: 0;
      appearance: none;
      background: none;
      border: 1px solid;
      border-inline: none;
      border-color: #86a5b1;

      &::-webkit-slider-thumb {
        opacity: 0;
      }
    }
  }
</style>
