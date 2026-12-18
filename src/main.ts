import Phaser from 'phaser';
import './styles/main.css';
import { gameConfig } from './game/config/gameConfig';

const game = new Phaser.Game(gameConfig);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    game.destroy(true);
  });
}

export default game;
