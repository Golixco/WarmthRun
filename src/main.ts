import Phaser from 'phaser';
import './styles/main.css';
import { gameConfig } from './game/config/gameConfig';

const game = new Phaser.Game(gameConfig);

// In NONE mode Phaser needs the CSS display bounds to map taps back to game pixels.
// A rotation can change the canvas transform without changing its layout dimensions.
game.events.once(Phaser.Core.Events.READY, () => {
  const syncBounds = () => game.scale.refresh();
  const observer = new ResizeObserver(syncBounds);
  observer.observe(game.canvas);
  window.addEventListener('resize', syncBounds);
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    observer.disconnect();
    window.removeEventListener('resize', syncBounds);
  });
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    game.destroy(true);
  });
}

export default game;
